/* Abgleich mit dem eigenen Server. Die App läuft auch ohne Netz; nichts geht dabei verloren.
   Adresse und Gerätecode werden nur auf dem Gerät gespeichert, nie im Programm. */
(() => {
"use strict";
const SCHLUESSEL = "mathearcade-abgleich", ARCADE = "mathearcade-v1", LERN = "zehnerzauber-v1";

/* ---------- Zusammenführen zweier Stände (reine Funktionen) ---------- */
const nachId = (a = [], b = [], wahl = x => x) => {
  const m = new Map();
  for (const x of [...a, ...b]) m.set(x.id, m.has(x.id) ? wahl(m.get(x.id), x) : x);
  return [...m.values()].sort((x, y) => String(x.zeit || x.id).localeCompare(String(y.zeit || y.id)));
};
const groesser = (a = {}, b = {}) => {
  const r = {...a};
  for (const [k, v] of Object.entries(b)) r[k] = typeof v === "number" ? Math.max(v, r[k] || 0) : v && typeof v === "object" ? groesser(r[k], v) : r[k] ?? v;
  return r;
};

function lernstand(a, b) {
  if (!a) return b; if (!b) return a;
  const ra = a.ruecksetzung || 0, rb = b.ruecksetzung || 0;
  if (ra !== rb) return ra > rb ? a : b;                        // nach "Lernstand löschen" gilt der neue Anfang
  const leer = s => !s.runden && !s.richtig && !s.fehler && !s.monster;
  if (leer(a) !== leer(b)) return leer(a) ? b : a;              // ein neues Gerät überschreibt nichts
  const [neu, alt] = (a.geaendert || 0) >= (b.geaendert || 0) ? [a, b] : [b, a];
  const r = {...alt, ...neu};
  for (const k of ["punkte", "runden", "sticker", "monster", "endsiege", "tagespokale", "richtig", "fehler"]) r[k] = Math.max(a[k] || 0, b[k] || 0);
  r.sterne = groesser(a.sterne, b.sterne);
  r.gekauft = [...new Set([...(a.gekauft || []), ...(b.gekauft || [])])];
  r.schule = !!(a.schule || b.schule);
  return r;
}

/* lokal: der Stand dieses Geräts; fern: der Stand vom Server */
function arcade(lokal, fern) {
  if (!fern) return lokal; if (!lokal) return fern;
  const [neu, alt] = (lokal.einstellungenZeit || 0) >= (fern.einstellungenZeit || 0) ? [lokal, fern] : [fern, lokal];
  const r = {...fern, ...lokal};                                // laufende Sitzung und Freischaltung bleiben beim Gerät
  r.einstellungen = neu.einstellungen; r.einstellungenZeit = neu.einstellungenZeit || 0;
  r.pin = neu.einstellungenZeit ? neu.pin : neu.pin || alt.pin;
  r.ersteWoche = [lokal.ersteWoche, fern.ersteWoche].filter(Boolean).sort()[0] || null;
  r.buchungen = nachId(lokal.buchungen, fern.buchungen).map(x => ({...x}));
  r.gebucht = {...fern.gebucht, ...lokal.gebucht};
  r.erledigt = {...fern.erledigt, ...lokal.erledigt};
  r.offeneAbschluesse = nachId(lokal.offeneAbschluesse, fern.offeneAbschluesse).filter(x => !r.erledigt[x.id]);
  r.abrechnungen = nachId(lokal.abrechnungen, fern.abrechnungen, (x, y) => {
    const fertig = x.status === "bezahlt" ? x : y.status === "bezahlt" ? y : x;
    return {...fertig, gesehen:x.gesehen || y.gesehen};
  }).map(x => ({...x})).sort((x, y) => x.id.localeCompare(y.id));
  r.rekorde = groesser(lokal.rekorde, fern.rekorde);
  r.statistik = groesser(lokal.statistik, fern.statistik);
  // Wochenlimit gilt auch, wenn zwei Geräte ohne Netz gesammelt haben
  const max = r.einstellungen.maxZusatzCent, kurs = r.einstellungen.muenzenJeCent, summe = {};
  for (const x of r.buchungen) {
    const bisher = summe[x.woche] || 0, cent = Math.max(0, Math.min(x.cent, max - bisher));
    if (cent < x.cent) { x.muenzen = cent * kurs; x.cent = cent; x.voll = true; }
    summe[x.woche] = bisher + cent;
  }
  // Noch offene Abrechnungen enthalten nachgereichte Buchungen
  for (const a of r.abrechnungen) {
    if (a.status !== "offen") continue;
    const b = r.buchungen.filter(x => x.woche === a.id);
    a.cent = b.reduce((s, x) => s + x.cent, 0); a.muenzen = b.reduce((s, x) => s + x.muenzen, 0);
    a.aufgaben = b.filter(x => x.art === "aufgabe").length; a.gesamtCent = a.regulaerCent + a.cent;
  }
  return r;
}

/* Was an den Server geht (ohne das, was nur dieses Gerät betrifft) */
const nurGemeinsam = a => a && {...a, sitzung:null, ticket:null};
const gleich = (x, y) => JSON.stringify(sortiert(x)) === JSON.stringify(sortiert(y));
const sortiert = v => Array.isArray(v) ? v.map(sortiert) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortiert(v[k])])) : v;

/* ---------- Verbindung ---------- */
const lies = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const schreibe = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const konfig = () => lies(SCHLUESSEL) || {};
let laeuft = null, warte = null, nachLernstand = () => {};

async function ruf(k, methode, koerper) {
  const a = await fetch(k.adresse + "/api/stand", {method:methode, cache:"no-store",
    headers:{Authorization:"Bearer " + k.code, ...(koerper ? {"Content-Type":"application/json"} : {})},
    body:koerper && JSON.stringify(koerper), signal:AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined});
  if (a.status === 401) throw new Error("Der Gerätecode stimmt nicht.");
  if (a.status === 429) throw new Error("Zu viele Versuche. Bitte später noch einmal.");
  if (!a.ok && a.status !== 409) throw new Error("Server antwortet mit " + a.status);
  return {status:a.status, ...(await a.json())};
}

async function einmal() {
  const k = konfig();
  if (!k.adresse || !k.code) return false;
  for (let versuch = 0; versuch < 4; versuch++) {
    const fern = await ruf(k, "GET");
    // erst nach der Antwort lesen: inzwischen Gespieltes geht so nicht verloren
    const lokalA = lies(ARCADE), lokalL = lies(LERN), f = fern.daten || {};
    const a = arcade(lokalA, f.arcade), l = lernstand(lokalL, f.lernstand);
    if (a) schreibe(ARCADE, a);
    if (l && !gleich(l, lokalL)) { schreibe(LERN, l); nachLernstand(l); }
    const neu = {arcade:nurGemeinsam(a), lernstand:l};
    if (fern.version && gleich(neu, f)) break;
    const antwort = await ruf(k, "PUT", {basis:fern.version || 0, daten:neu});
    if (antwort.status !== 409) break;
    if (versuch === 3) throw new Error("Der Server war gerade beschäftigt.");
  }
  schreibe(SCHLUESSEL, {...konfig(), zuletzt:Date.now(), fehler:""});
  return true;
}
/* Nie zwei Abgleiche gleichzeitig; Fehler (z. B. ohne Netz) stören das Spiel nicht */
function jetzt() {
  if (!laeuft) laeuft = einmal().catch(e => { schreibe(SCHLUESSEL, {...konfig(), fehler:e.name === "Error" ? e.message : "Keine Verbindung."}); return false; }).finally(() => { laeuft = null; });
  return laeuft;
}
function geaendert() { if (!konfig().code) return; clearTimeout(warte); warte = setTimeout(jetzt, 4000); }

function verbinde(adresse, code) {
  adresse = String(adresse).trim().replace(/\/+$/, "");
  if (adresse && !/^https?:\/\//.test(adresse)) adresse = "https://" + adresse;
  schreibe(SCHLUESSEL, {adresse, code:String(code).trim()});
  return jetzt();
}
function start(beiLernstand) {
  nachLernstand = beiLernstand || nachLernstand;
  if (!globalThis.document) return;
  addEventListener("online", jetzt);
  document.addEventListener("visibilitychange", () => jetzt());
  return jetzt();
}

globalThis.Abgleich = {arcade, lernstand, gleich, konfig, verbinde, jetzt, geaendert, start, trenne:() => schreibe(SCHLUESSEL, {})};
})();
