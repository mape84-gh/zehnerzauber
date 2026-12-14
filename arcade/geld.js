/* Zentrale Geld- und Belohnungslogik, ohne Bildschirm (tests/geld.test.mjs).
   Geld wird ausschließlich in ganzen Cent gerechnet, Goldmünzen in ganzen Stücken. */
(() => {
"use strict";

const STANDARD = {
  name:"Mathe-Arcade",
  geld:false,                   // Taschengeld-Funktion, im Elternbereich einschaltbar
  taschengeldCent:400, maxZusatzCent:200,
  muenzenJeCent:10,
  jeAufgabe:20, spielBonus:10, paketBonus:20, paketGroesse:10,
  zeitMaulwurf:45, zeitStrasse:90, lernMinuten:12, geldStufe:1,
  spiele:{monster:true, rennen:true, hockey:true, maulwurf:true, strasse:true},
  welten:[1,2,3,4,5,6,7,8],
  zahlenraum:"normal",          // leicht | normal
  musik:true,
};

const neu = () => ({version:1, einstellungen:JSON.parse(JSON.stringify(STANDARD)), pin:null,
  buchungen:[], gebucht:{}, abrechnungen:[], ersteWoche:null,
  sitzung:null, offeneAbschluesse:[],
  ticket:null, zuletztSpiel:null, rekorde:{}, geschichte:{},
  statistik:{aufgaben:0, richtig:0, korrigiert:0, jeWelt:{}, lernSek:0, spiele:0, geldRichtig:0, wechselgeld:0, rekordNeu:0, geldStufen:{}},
});

const fuelle = s => {
  const n = neu();
  const e = Object.assign({}, n.einstellungen, s.einstellungen || {});
  e.spiele = Object.assign({}, n.einstellungen.spiele, e.spiele || {});
  return Object.assign(n, s, {einstellungen:e, statistik:Object.assign(n.statistik, s.statistik || {})});
};

/* ---------- Zeit (Europe/Berlin) ---------- */
const BERLIN = new Intl.DateTimeFormat("en-CA", {timeZone:"Europe/Berlin", year:"numeric", month:"2-digit", day:"2-digit"});
const tag = wann => BERLIN.format(new Date(wann));                       // JJJJ-MM-TT
const plusTage = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const montag = wann => { const t = tag(wann), wt = new Date(t + "T12:00:00Z").getUTCDay(); return plusTage(t, -((wt + 6) % 7)); };

/* ---------- Einstellungen ---------- */
/* Jede Gutschrift muss sich ohne Rest in Cent umrechnen lassen. */
function pruefeEinstellungen(e) {
  const ganz = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  if (!ganz(e.muenzenJeCent, 1, 1000)) return "Goldmünzen je Cent: ganze Zahl von 1 bis 1000.";
  for (const [k, was] of [["jeAufgabe", "Münzen je Aufgabe"], ["spielBonus", "Minispiel-Bonus"], ["paketBonus", "Aufgabenbonus"]]) {
    if (!ganz(e[k], 0, 100000)) return was + ": ganze Zahl ab 0.";
    if (e[k] % e.muenzenJeCent) return `${was} muss durch ${e.muenzenJeCent} teilbar sein, damit ganze Cent entstehen.`;
  }
  if (!ganz(e.taschengeldCent, 0, 100000)) return "Taschengeld: 0 bis 1000 Euro.";
  if (!ganz(e.maxZusatzCent, 0, 100000)) return "Höchstbetrag: 0 bis 1000 Euro.";
  if (!ganz(e.zeitMaulwurf, 20, 180) || !ganz(e.zeitStrasse, 20, 180)) return "Spielzeiten: 20 bis 180 Sekunden.";
  if (!ganz(e.lernMinuten, 1, 60)) return "Lernzeit: 1 bis 60 Minuten.";
  if (!ganz(e.geldStufe, 1, 10)) return "Stufe der Geldaufgaben: 1 bis 10.";
  if (!ganz(e.paketGroesse, 1, 100)) return "Aufgaben je Bonus: 1 bis 100.";
  if (!e.welten.length) return "Mindestens ein Aufgabentyp muss an bleiben.";
  if (!Object.values(e.spiele).some(Boolean)) return "Mindestens ein Minispiel muss an bleiben.";
  if (!String(e.name).trim()) return "Die App braucht einen Namen.";
  return "";
}

/* ---------- Summen ---------- */
const summe = (liste, feld) => liste.reduce((a, x) => a + x[feld], 0);
const derWoche = (s, w) => s.buchungen.filter(b => b.woche === w);
const wochenCent = (s, w) => summe(derWoche(s, w), "cent");
const wochenMuenzen = (s, w) => summe(derWoche(s, w), "muenzen");

/* Läuft die Uhr rückwärts, landet nichts in einer schon abgerechneten Woche. */
function offeneWoche(s, jetzt) {
  let w = montag(jetzt);
  while (s.abrechnungen.some(a => a.id === w)) w = plusTage(w, 7);
  return w;
}

/* ---------- Wochenabrechnung: holt alle versäumten Wochen nach, nie doppelt ---------- */
function abrechnen(s, jetzt) {
  const aktuell = montag(jetzt), neue = [];
  if (!s.einstellungen.geld) return neue;
  if (!s.ersteWoche) s.ersteWoche = aktuell;
  for (let w = s.ersteWoche, i = 0; w < aktuell && i < 520; w = plusTage(w, 7), i++) {
    if (s.abrechnungen.some(a => a.id === w)) continue;
    const cent = wochenCent(s, w), regulaer = s.einstellungen.taschengeldCent;
    const a = {id:w, von:w, bis:plusTage(w, 6), muenzen:wochenMuenzen(s, w), cent, regulaerCent:regulaer, gesamtCent:regulaer + cent,
      aufgaben:derWoche(s, w).filter(b => b.art === "aufgabe").length, status:"offen", bezahltAm:null, gesehen:false};
    s.abrechnungen.push(a); neue.push(a);
  }
  return neue;
}

/* ---------- Gutschrift: eindeutige Kennung, Wochenlimit ---------- */
function gutschrift(s, id, art, wunsch, jetzt) {
  abrechnen(s, jetzt);
  if (s.gebucht[id]) return null;                                      // nie doppelt
  if (!s.einstellungen.geld) { s.gebucht[id] = 1; return null; }       // Geld-Funktion aus: nichts sammeln
  const woche = offeneWoche(s, jetzt), k = s.einstellungen.muenzenJeCent;
  const frei = Math.max(0, s.einstellungen.maxZusatzCent - wochenCent(s, woche));
  const cent = Math.min(Math.floor(wunsch / k), frei);
  const b = {id, art, woche, zeit:new Date(jetzt).toISOString(), cent, muenzen:cent * k, sitzung:s.sitzung ? s.sitzung.id : null,
    voll:cent * k < wunsch};
  s.gebucht[id] = 1; s.buchungen.push(b);
  return b;
}

/* ---------- Lernsitzung ---------- */
function beginne(s, jetzt) {
  if (s.sitzung && jetzt - s.sitzung.zuletzt > 30 * 60000) beende(s, jetzt); // nach 30 Minuten Pause abgeschlossen
  if (!s.sitzung) s.sitzung = {id:"s" + jetzt.toString(36) + Math.random().toString(36).slice(2, 6), start:jetzt, zuletzt:jetzt, aufgaben:0, sek:0};
  return s.sitzung;
}
function beruehre(s, jetzt) {
  const si = beginne(s, jetzt), sek = Math.min(60, Math.max(0, Math.round((jetzt - si.zuletzt) / 1000)));
  si.sek += sek; s.statistik.lernSek += sek; si.zuletzt = jetzt;
  return si;
}
function aufgabe(s, id, {welt, fehler}, jetzt) {
  if (s.gebucht[id]) return {buchung:null, paket:null};
  const si = beruehre(s, jetzt), st = s.statistik;
  const buchung = gutschrift(s, id, "aufgabe", s.einstellungen.jeAufgabe, jetzt);
  si.aufgaben++; st.aufgaben++; fehler ? st.korrigiert++ : st.richtig++;
  const w = st.jeWelt[welt] || (st.jeWelt[welt] = {n:0, falsch:0}); w.n++; if (fehler) w.falsch++;
  let paket = null;
  if (si.aufgaben % s.einstellungen.paketGroesse === 0) paket = gutschrift(s, `paket:${si.id}:${si.aufgaben}`, "paket", s.einstellungen.paketBonus, jetzt);
  return {buchung, paket};
}
const sitzungsBuchungen = (s, id) => s.buchungen.filter(b => b.sitzung === id);
/* Schließt die Sitzung ab. Das Geld ist schon gebucht, hier entsteht nur die Zählaufgabe. */
function beende(s, jetzt) {
  const si = s.sitzung; s.sitzung = null;
  if (!si) return null;
  const b = sitzungsBuchungen(s, si.id);
  if (!b.length && !(si.aufgaben && s.einstellungen.geld)) return null;
  const teil = art => summe(b.filter(x => x.art === art), "muenzen");
  const woche = b.length ? b[b.length - 1].woche : montag(jetzt), cent = summe(b.filter(x => x.woche === woche), "cent");
  const a = {id:si.id, aufgaben:si.aufgaben, mathe:teil("aufgabe"), spiel:teil("spiel"), paket:teil("paket"),
    muenzen:summe(b, "muenzen"), cent, woche, vorherCent:wochenCent(s, woche) - cent};
  s.offeneAbschluesse.push(a);
  return a;
}

/* ---------- Münzen und Scheine ---------- */
const STUECKE = [5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1];
const mische = (l, r = Math.random) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
function wenigste(cent, groesstes = 5000) {
  const l = [];
  for (const w of STUECKE) if (w <= groesstes) while (cent >= w) { l.push(w); cent -= w; }
  return l;
}
/* Zufällige Zusammensetzung, immer mit exakt der richtigen Summe. Höhere Stufe = mehr Stücke. */
function stueckle(cent, stufe = 1, r = Math.random, groesstes = 200) {
  const l = wenigste(cent, groesstes), hoechstens = Math.max(l.length, Math.min(14, 4 + stufe));
  for (let n = Math.floor(r() * (stufe + 2)); n > 0; n--) {
    const teilbar = l.map((w, i) => [w, i]).filter(([w]) => w > 1);
    if (!teilbar.length) break;
    const [w, i] = teilbar[Math.floor(r() * teilbar.length)], kleiner = wenigste(w, STUECKE[STUECKE.indexOf(w) + 1]);
    if (l.length - 1 + kleiner.length > hoechstens) continue;
    l.splice(i, 1, ...kleiner);
  }
  return mische(l, r);
}

const text = cent => cent < 100 ? `${cent} Cent` : `${Math.floor(cent / 100)},${String(cent % 100).padStart(2, "0")} €`;
/* Eingabe des Kindes -> Cent. einheit "ct": ganze Zahl, "eur": mit oder ohne Komma */
function lies(eingabe, einheit) {
  const m = /^(\d+)(?:,(\d{0,2}))?$/.exec(eingabe);
  if (!m) return null;
  if (einheit === "ct" && m[2] === undefined) return Number(m[1]);
  if (einheit === "stk") return m[2] === undefined ? Number(m[1]) : null;
  return Number(m[1]) * 100 + Number((m[2] || "").padEnd(2, "0"));
}

/* ---------- Übungsaufgaben Geld, Stufen 1 bis 10 ---------- */
const DINGE = [["🍎","Apfel",40],["🥨","Brezel",70],["🧃","Saft",90],["✏️","Stift",60],["🍦","Eis",130],["📒","Heft",110],["⚽️","Ball",350],["🧸","Teddy",450],["🎨","Farben",280],["🪁","Drachen",390]];
function uebung(stufe, r = Math.random) {
  const z = (a, b) => a + Math.floor(r() * (b - a + 1)), aus = l => l[z(0, l.length - 1)];
  const einheit = c => c < 100 ? "ct" : "eur";
  const sum = l => l.reduce((a, b) => a + b, 0);
  const zeige = (stuecke, frage) => ({stufe, art:"zahl", stuecke, frage, soll:sum(stuecke), einheit:einheit(sum(stuecke))});
  if (stufe === 1) { const soll = aus([1,2,5,10,20,50,100,200]); return {stufe, art:"waehle", soll, auswahl:mische([soll, ...mische([1,2,5,10,20,50,100,200].filter(x => x !== soll), r).slice(0, 3)], r), frage:`Tippe auf die Münze mit ${soll < 100 ? soll + " Cent" : soll / 100 + " Euro"}.`}; }
  if (stufe === 2) { const w = aus([1,2,5,10,20]); return zeige(Array(z(2, 5)).fill(w), "Wie viel Geld ist das zusammen?"); }
  if (stufe === 3) return zeige(Array.from({length:z(3, 5)}, () => aus([1,2,5,10,20])), "Wie viel Geld ist das zusammen?");
  if (stufe === 4) return zeige(mische([aus([100,200]), ...Array.from({length:z(2, 4)}, () => aus([5,10,20,50]))], r), "Wie viel Geld ist das zusammen?");
  if (stufe === 5) return zeige(mische([aus([500,1000]), aus([100,200]), ...Array.from({length:z(1, 3)}, () => aus([10,20,50]))], r), "Wie viel Geld ist das zusammen?");
  if (stufe === 6) {
    const c = z(1, 9) * 100 + z(0, 19) * 5;
    return r() < .5 ? {stufe, art:"zahl", frage:`${text(c)} sind wie viele Cent?`, soll:c, einheit:"stk", zusatz:"Cent"}
                    : {stufe, art:"zahl", frage:`${c} Cent sind wie viel Euro?`, soll:c, einheit:"eur"};
  }
  if (stufe === 7) { const a = z(10, 90), b = z(10, 90); return {stufe, art:"zahl", frage:`${text(a)} + ${text(b)} = ?`, soll:a + b, einheit:einheit(a + b)}; }
  if (stufe === 8) { const a = z(40, 99), b = z(5, a - 5); return {stufe, art:"zahl", frage:`${text(a)} − ${text(b)} = ?`, soll:a - b, einheit:"ct"}; }
  if (stufe === 9) { const d = aus(DINGE), gegeben = d[2] < 100 ? 100 : d[2] < 200 ? 200 : 500;
    return {stufe, art:"zahl", ding:d, stuecke:[gegeben], frage:`${d[0]} ${d[1]} kostet ${text(d[2])}. Du bezahlst mit ${text(gegeben)}. Wie viel bekommst du zurück?`, soll:gegeben - d[2], einheit:einheit(gegeben - d[2])}; }
  return {stufe:10, art:"laden", budget:aus([300, 500, 600]), dinge:mische([...DINGE], r).slice(0, 6), frage:"Kaufe zwei oder mehr Sachen. Bleib unter deinem Geld."};
}

/* Ein-/Ausschalten: nach einer Pause wird nichts rückwirkend abgerechnet */
function schalteGeld(s, an, jetzt) {
  if (an && !s.einstellungen.geld) s.ersteWoche = montag(jetzt);
  if (!an && s.einstellungen.geld) { abrechnen(s, jetzt); s.ticket = null; }
  s.einstellungen.geld = an;
}

const Geld = {STANDARD, schalteGeld, neu, fuelle, tag, montag, plusTage, pruefeEinstellungen, wochenCent, wochenMuenzen, offeneWoche,
  abrechnen, gutschrift, beginne, beruehre, aufgabe, beende, STUECKE, wenigste, stueckle, mische, text, lies, uebung, DINGE};
globalThis.Geld = Geld;
})();
