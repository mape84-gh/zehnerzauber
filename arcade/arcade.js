/* Mathe Arcade: Belohnung, Minispiele, Schatzkammer, Sparschwein, Zahltag, Geldübungen, Elternbereich.
   Speichert getrennt vom Lernstand unter eigenem Schlüssel. */
(() => {
"use strict";
const SCHLUESSEL = "mathearcade-v1";
const G = globalThis.Geld;
let K;                                   // Funktionen der bestehenden App
let notfall = null;                      // falls der Browser nicht speichern darf

/* ---------- Speicher: immer lesen, ändern, schreiben (auch bei zwei offenen Fenstern sicher) ---------- */
function lies() {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    if (!roh) return notfall || G.neu();
    try { return G.fuelle(JSON.parse(roh)); }
    catch (e) { localStorage.setItem(SCHLUESSEL + "-defekt", roh); return G.neu(); }
  } catch (e) { return notfall || G.neu(); }
}
function schreibe(s) { notfall = s; try { localStorage.setItem(SCHLUESSEL, JSON.stringify(s)); } catch (e) {} globalThis.Abgleich?.geaendert(); }
function aendere(fn) { const s = lies(); const r = fn(s); schreibe(s); return r; }
const jetzt = () => globalThis.ZZ_JETZT || Date.now();        // ZZ_JETZT: nur für Tests
const E = () => lies().einstellungen;
const mitGeld = () => E().geld;

// ab: Ziel erreicht (dann gibt es den Bonus); zeit: Einstellung mit der Spieldauer, sonst ohne Zeitlimit
const SPIELE = {
  monster:{name:"Monsterjagd", bild:"🐲", regel:"Besiege das Monster", einheit:" Punkte"},
  rennen:{name:"Turbo-Rennen", bild:"🏎️", regel:"Sei vor dem Robo im Ziel", einheit:" Punkte"},
  hockey:{name:"Air Hockey", bild:"🏒", regel:"Schieß zuerst 5 Tore", einheit:" Tore"},
  maulwurf:{name:"Maulwurfjagd", bild:"🐹", regel:"Fang 40 Maulwürfe", einheit:" Maulwürfe", zeit:"zeitMaulwurf"},
  strasse:{name:"Straßenchaos", bild:"🐸", regel:"Schaffe 12 Straßen", einheit:" Straßen", zeit:"zeitStrasse"},
};
/* Sätze, die Ella hier spricht (tools/texte.mjs erzeugt dafür die Aufnahmen) */
const S = {
  super:"Super gemacht! Jetzt zählen wir dein Geld.",
  zaehl:"Wie viel Geld hast du heute verdient? Zähle in Ruhe.",
  gesamt:"Wie viel ist jetzt in deinem Sparschwein?",
  hilfe:"Fast! Fang mit den großen Münzen an und zähle weiter.",
  weg:"Schau dir den Rechenweg an. Du schaffst das.",
  richtig:"Genau richtig! Das hast du toll gezählt.",
  zahltag:"Heute ist Zahltag! Wie viel Taschengeld bekommst du insgesamt?",
  lege:"Jetzt lege das Geld selbst zusammen.",
  passt:"Perfekt! Das stimmt genau.",
  nochnicht:"Noch nicht ganz. Schau, wie viel noch fehlt oder zu viel ist.",
  grenze:"Das Höchste für diese Woche ist erreicht. Du kannst trotzdem weiter spielen und rechnen.",
};

/* ---------- Geld zeichnen (vereinfachtes Spielgeld, selbst gezeichnet) ---------- */
const MM = {1:16.25, 2:18.75, 5:21.25, 10:19.75, 20:22.25, 50:24.25, 100:23.25, 200:25.75};
const SCHEIN = {500:["#b9bec6", "#5b626e", 120], 1000:["#f0a39b", "#9d2f27", 127], 2000:["#9fc6ee", "#1f5d99", 133], 5000:["#f6bd7c", "#99540c", 140]};
function geldstueck(w, f = 2.5) {
  const name = w < 100 ? `${w} Cent` : `${w / 100} Euro`;
  if (SCHEIN[w]) {
    const [hell, dunkel, br] = SCHEIN[w], b = br * f * .42;
    return `<svg width="${b}" height="${b * .52}" viewBox="0 0 120 62" role="img" aria-label="${name}-Schein"><rect x="1" y="1" width="118" height="60" rx="5" fill="${hell}" stroke="${dunkel}" stroke-width="2"/>
      <rect x="7" y="7" width="106" height="48" rx="3" fill="none" stroke="${dunkel}" stroke-width=".8" stroke-dasharray="3 2"/><circle cx="92" cy="31" r="17" fill="#fff6" stroke="${dunkel}"/>
      <text x="40" y="43" text-anchor="middle" font-size="34" font-weight="900" fill="${dunkel}">${w / 100}</text><text x="92" y="36" text-anchor="middle" font-size="15" font-weight="900" fill="${dunkel}">EURO</text></svg>`;
  }
  const d = MM[w] * f, kupfer = w <= 5, zwei = w >= 100;
  const aussen = kupfer ? "#c9793f" : zwei ? (w === 100 ? "#e2bd4f" : "#c3c7cd") : "#e7c44e", innen = kupfer ? "#d98d52" : zwei ? (w === 100 ? "#d9dce1" : "#e5c25a") : "#f2d568";
  const rand = kupfer ? "#8a4a1f" : "#8c7322", zahl = w < 100 ? w : w / 100;
  return `<svg width="${d}" height="${d}" viewBox="0 0 100 100" role="img" aria-label="${name}"><circle cx="50" cy="50" r="48" fill="${aussen}" stroke="${rand}" stroke-width="3"/>
    <circle cx="50" cy="50" r="${zwei ? 35 : 40}" fill="${innen}" stroke="${rand}" stroke-width="1.5" ${zwei ? "" : 'stroke-dasharray="4 3"'}/>
    <text x="50" y="${58}" text-anchor="middle" font-size="${zahl > 9 ? 40 : 48}" font-weight="900" fill="#3a2a10">${zahl}</text><text x="50" y="76" text-anchor="middle" font-size="15" font-weight="900" fill="#3a2a10">${w < 100 ? "CENT" : "EURO"}</text></svg>`;
}
const reihe = l => `<div class="geldreihe">${l.map(w => `<span>${geldstueck(w)}</span>`).join("")}</div>`;

/* ---------- Hilfen ---------- */
const $ = s => K.app.querySelector(s);
const $$ = s => [...K.app.querySelectorAll(s)];
const t = G.text;
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"}[c]));
const kopf = (titel, ziel = "start") => `<div class="leiste"><button data-geh="${ziel}" aria-label="Zurück">⬅︎</button><h2>${titel}</h2>${mitGeld() ? `<span class="zaehler">🪙 ${G.wochenMuenzen(lies(), G.montag(jetzt()))}</span>` : "<span></span>"}</div>`;
const lehrer = satz => `<div class="lehrer">${K.eule()}<div class="blase" aria-live="polite">${satz || ""}</div></div>`;
const naechsterZahltag = () => { const d = G.plusTage(G.montag(jetzt()), 7).split("-"); return `Montag, ${d[2]}.${d[1]}.`; };
const datum = iso => iso ? iso.slice(0, 10).split("-").reverse().join(".") : "–";

/* Zahleneingabe mit Komma. fertig(cent) */
function eingabe(ziel, einheit, fertig, etikett) {
  let wert = "";
  const marke = etikett || (einheit === "ct" ? "Cent" : einheit === "eur" ? "€" : "");
  ziel.innerHTML = `<div class="betrag"><output>?</output> ${marke}</div><div class="tasten geldtasten">${[1,2,3,4,5,6,7,8,9].map(n => `<button data-g="${n}">${n}</button>`).join("")}
    <button data-g="," ${einheit === "stk" ? "disabled" : ""}>,</button><button data-g="0">0</button><button data-g="weg">⌫</button><button class="ok" data-g="ok">Fertig ✓</button></div>`;
  const aus = ziel.querySelector("output");
  const druecke = z => {
    if (z === "ok") { const c = G.lies(wert, einheit); if (c === null) return; return fertig(c, () => { wert = ""; aus.textContent = "?"; }); }
    if (z === "weg") wert = wert.slice(0, -1);
    else if (z === ",") { if (einheit !== "stk" && wert && !wert.includes(",")) wert += ","; }
    else if (wert.replace(",", "").length < 5 && !/,\d\d$/.test(wert)) wert += z;
    aus.textContent = wert || "?"; K.TON.plopp();
  };
  ziel.querySelectorAll("[data-g]").forEach(k => k.onclick = () => druecke(k.dataset.g));
  K.tasten(e => { if (/^[0-9,]$/.test(e.key)) druecke(e.key); else if (e.key === "Backspace") druecke("weg"); else if (e.key === "Enter") { e.preventDefault(); druecke("ok"); } });
}

/* Schrittweise zusammenzählen: erst die großen Stücke */
function zaehlweg(stuecke) {
  let s = 0;
  return [...stuecke].sort((a, b) => b - a).map(w => { s += w; return `<li>${t(w)} → zusammen <b>${t(s)}</b></li>`; }).join("");
}
function rechenwegPlus(a, b) {
  const z = b - b % 10, e = b % 10;
  if (!z || !e) return `<li>${t(a)} + ${t(b)} = <b>${t(a + b)}</b></li>`;
  return `<li>${a} + ${z} = ${a + z}</li><li>${a + z} + ${e} = <b>${a + b}</b> Cent${a + b >= 100 ? " = " + t(a + b) : ""}</li>`;
}

/* Eine Geldfrage mit gestufter Hilfe. Fehler kosten nie etwas. */
function frage({soll, einheit, etikett, hilfe, ziel, richtig}) {
  let fehler = 0;
  eingabe(ziel, einheit, (c, leeren) => {
    if (c === soll) { K.tasten(null); K.TON.gut(); K.konfetti(80); return richtig(fehler); }
    fehler++; leeren(); K.TON.nein();
    const h = $("#hilfe");
    if (fehler === 1) K.sag(S.hilfe);
    else if (fehler === 2) { h.innerHTML = `<ol>${hilfe}</ol>`; K.sag(S.weg); }
    else h.innerHTML = `<ol>${hilfe}</ol><p><b>Die Antwort ist ${einheit === "stk" ? soll : t(soll)}. Tippe sie ein.</b></p>`;
  }, etikett);
}

/* ---------- Gutschriften aus dem Matheteil ---------- */
function aufgabe(id, info) {
  const r = aendere(s => G.aufgabe(s, id, info, jetzt()));
  if (!r.buchung) return "";
  if (r.paket && r.paket.cent) { K.lob(`+${r.paket.muenzen} 🪙 Aufgabenbonus!`); }
  if (r.buchung.voll && !aendere(s => { const w = r.buchung.woche, neu = s.grenzeGemeldet !== w; s.grenzeGemeldet = w; return neu; })) return "";
  if (r.buchung.voll) return "🪙 Wochenmaximum erreicht. Weiter gibt es Punkte!";
  return `+${r.buchung.muenzen} 🪙`;
}
const neueRunde = () => jetzt().toString(36) + Math.random().toString(36).slice(2, 7);
const ticket = () => aendere(s => { s.ticket = "t" + neueRunde(); });
const rundenFertig = () => { const s = lies(); return {ticket:!!s.ticket, lang:!!s.sitzung && s.sitzung.sek >= s.einstellungen.lernMinuten * 60}; };

/* Knöpfe unter dem Rundenergebnis */
function nachRunde() {
  const r = rundenFertig();
  const pause = r.lang ? "<p style=\"text-align:center;font-weight:800\">⏰ Lernzeit geschafft! Toll gemacht.</p>" : "";
  return `<button class="gross spielknopf" data-geh="spielwahl">🎮 Belohnung: Minispiel wählen</button>
    ${mitGeld() ? `<p></p><button style="width:100%" data-geh="abschluss" class="${r.lang ? "dran" : ""}">${r.lang ? "⏰ Lernzeit geschafft! " : ""}💰 Fertig für heute: Geld zählen</button>` : pause}`;
}

/* ---------- Startseite ---------- */
function startOben() {
  if (!mitGeld()) return "";
  const s = lies(), w = G.montag(jetzt()), c = G.wochenCent(s, w), m = G.wochenMuenzen(s, w), max = s.einstellungen.maxZusatzCent;
  const offen = s.offeneAbschluesse.length;
  return `<div class="karte konto"><button data-geh="sparschwein" class="schweinknopf" aria-label="Mein Sparschwein">🐷</button>
    <div><b>${t(c)}</b> diese Woche<br><small>🪙 ${m} Goldmünzen · Zahltag ${naechsterZahltag()}</small><div class="fortschritt"><i style="width:${max ? Math.min(100, c / max * 100) : 100}%"></i></div>
    ${c >= max && max ? "<small>Wochenmaximum erreicht. Spielen geht immer!</small>" : ""}</div></div>
    ${offen ? `<button class="gross dran" data-geh="schatz">🗝️ Schatzkammer: Geld zählen${offen > 1 ? ` (${offen})` : ""}</button><p></p>` : ""}`;
}
function startUnten() {
  const s = lies(), an = Object.keys(SPIELE).filter(k => s.einstellungen.spiele[k]);
  return `<h2>Minispiele</h2><div class="spielgitter">${an.map(k => `<button data-geh="spielwahl">${SPIELE[k].bild}<small>${SPIELE[k].name}</small></button>`).join("")}</div>
    <div class="menue"><button data-geh="geldlernen">💶 Rechnen mit Geld</button>${s.einstellungen.geld ? '<button data-geh="sparschwein">🐷 Mein Sparschwein</button>' : ""}<button data-geh="rekorde">🥇 Highscores</button>
    <button data-geh="erfolge">🎖️ Erfolge</button><button data-geh="album">🏆 Schätze</button><button data-geh="schule">🦉 Schule</button><button data-geh="laden">🛍️ Mampfi</button>
    <button data-geh="eltern">🔒 Für Eltern</button></div>`;
}

/* ---------- Spielauswahl ---------- */
function spielwahl() {
  const s = lies(), an = Object.keys(SPIELE).filter(k => s.einstellungen.spiele[k]), darf = !!s.ticket;
  const letztes = an.includes(s.zuletztSpiel) ? s.zuletztSpiel : null;
  K.zeige(`${kopf("Minispiele")}
    <p style="text-align:center;font-weight:800">${darf ? "Such dir ein Spiel aus!" : "🔒 Erst eine Matherunde schaffen, dann darfst du spielen."}</p>
    ${darf ? `<div class="menue zwei"><button id="zufall">🎲 Zufallsspiel</button>${letztes ? `<button id="letztes">🔁 ${SPIELE[letztes].name}</button>` : ""}</div>` : ""}
    <div class="karte welten">${an.map(k => `<button class="welt" data-mini="${k}" ${darf ? "" : "disabled"}><span class="nr">${SPIELE[k].bild}</span><span>${SPIELE[k].name}<small>${s.einstellungen.geld ? "Bonus: " : "Ziel: "}${SPIELE[k].regel}</small></span><span class="st">🥇 ${s.rekorde[k] || 0}</span></button>`).join("")}</div>
    ${darf ? "" : '<button class="gross" data-geh="start">🧮 Zur Mathematik</button>'}`);
  const los = k => starte(k, {ticket:lies().ticket});
  $$("[data-mini]").forEach(b => b.onclick = () => los(b.dataset.mini));
  if ($("#zufall")) $("#zufall").onclick = () => los(an[Math.floor(Math.random() * an.length)]);
  if ($("#letztes")) $("#letztes").onclick = () => los(letztes);
}

let takt = null;
function musik(an) {
  clearInterval(takt); takt = null;
  if (!an || !E().musik) return;
  const toene = [[262,330,392],[294,349,440],[330,392,494],[294,370,440]]; let i = 0;
  const lauf = K.lauf();
  takt = setInterval(() => { if (K.lauf() !== lauf) return musik(false); K.klang(toene[i++ % 4], .22, "sine"); }, 900);
}

/* Ende eines Minispiels: Rekord, Bonus (höchstens einmal je Freischaltung) */
function spielEnde(k, punkte, {ticket:ti, test}, geschafft, anzeige) {
  musik(false);
  const sp = SPIELE[k];
  const r = aendere(s => {
    const alt = s.rekorde[k] || 0, rekord = punkte > alt;
    let b = null;
    if (!test) {
      s.statistik.spiele++; s.zuletztSpiel = k;
      if (rekord) { s.rekorde[k] = punkte; if (alt) s.statistik.rekordNeu++; }
      if (ti && s.ticket === ti) { G.beruehre(s, jetzt()); b = G.gutschrift(s, "spiel:" + ti, "spiel", geschafft ? s.einstellungen.spielBonus : 0, jetzt()); s.ticket = null; }
    }
    return {b, rekord:rekord && !test && punkte > 0};
  });
  const zahl = anzeige || punkte + sp.einheit;
  K.zeige(`${kopf(sp.name, test ? "eltern" : "start")}<div class="karte" style="text-align:center"><div style="font-size:3.4rem">${sp.bild}</div><h2>${geschafft ? "🏆 Gewonnen! " : ""}${zahl}</h2>
    ${r.rekord ? "<p><b>🥇 Neuer persönlicher Highscore!</b></p>" : ""}
    <p>${test ? "Testspiel aus dem Elternbereich." : geschafft ? (r.b && r.b.muenzen ? `Bonus: <b>+${r.b.muenzen} 🪙</b>` : "Klasse gespielt!") : `Ziel: ${sp.regel}. Gleich beim nächsten Mal!`}</p></div>
    ${test ? `<button class="gross" id="nochmalSpiel">🔁 Nochmal</button><p></p><button style="width:100%" data-geh="eltern">⬅︎ Zum Elternbereich</button>`
      : `<button class="gross" data-geh="start">🧮 Weiter rechnen</button>
    ${geschafft && k === "monster" ? '<p></p><button class="gross" id="erklaer" style="background:var(--lila)">🗣️ Erklär mal!</button>' : ""}
    ${mitGeld() ? '<p></p><button style="width:100%" data-geh="abschluss">💰 Fertig für heute: Geld zählen</button>' : ""}`}`);
  if ($("#erklaer")) $("#erklaer").onclick = K.erklaeren;
  if (r.rekord) K.konfetti(150); K.TON.pokal();
  if (test) $("#nochmalSpiel").onclick = () => starte(k, {test:true});
}

function starte(k, wie) {
  const sek = SPIELE[k].zeit ? E()[SPIELE[k].zeit] : Infinity;
  if (k === "monster") return K.endspiel(wie.test, {ende:punkte => spielEnde("monster", punkte, wie, true), musik});
  const Sp = globalThis.Spiele;
  K.zeige(`${kopf(SPIELE[k].name, wie.test ? "eltern" : "start")}<div class="uhr"><i></i><b></b></div><canvas id="spielfeld" class="spielfeld"></canvas><p class="spielziel" style="text-align:center;font-weight:800"></p>`);
  const c = $("#spielfeld"), g = c.getContext("2d"), dichte = window.devicePixelRatio || 1;
  c.width = Sp.B * dichte; c.height = Sp.H * dichte; g.scale(dichte, dichte);
  K.einpassen(c, $(".spielziel"));
  const spiel = Sp[k](g, {ton:(n, d) => K.klang(n, d, "square")});
  $(".spielziel").textContent = spiel.ziel;
  const ort = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * Sp.B, (e.clientY - r.top) / r.height * Sp.H]; };
  let laeuft = false, rest = sek, vorher = 0, schluss = false;
  c.onpointerdown = e => { e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch (x) {} if (!laeuft) { laeuft = true; musik(true); return; } spiel.unten?.(...ort(e)); };
  c.onpointermove = e => spiel.bewegt?.(...ort(e));
  c.onpointerup = e => spiel.hoch?.(...ort(e));
  c.onpointercancel = () => spiel.hoch?.(Sp.B / 2, Sp.H / 2);
  K.tasten(e => { if (e.key.startsWith("Arrow") || e.key === " ") e.preventDefault(); if (!laeuft) { laeuft = true; musik(true); return; } spiel.taste?.(e.key); });
  const lauf = K.lauf();
  function schritt(zeit) {
    if (K.lauf() !== lauf) return musik(false);
    const dt = Math.min(.05, (zeit - vorher) / 1000 || 0); vorher = zeit;
    spiel.bild(laeuft ? dt : 0);
    if (laeuft) rest -= dt;
    else { g.fillStyle = "#000a"; g.fillRect(0, 0, Sp.B, Sp.H); g.fillStyle = "#fff"; g.font = "800 34px ui-rounded, system-ui"; g.textAlign = "center"; g.fillText("👆 Tippe zum Start", Sp.B / 2, Sp.H / 2); }
    $(".uhr i").style.width = (sek < Infinity ? Math.max(0, rest / sek * 100) : 0) + "%"; $(".uhr b").textContent = (sek < Infinity ? `⏱️ ${Math.ceil(Math.max(0, rest))} s · ` : "") + spiel.anzeige();
    if (schluss || rest <= 0 || spiel.vorbei?.()) return spielEnde(k, spiel.stand(), wie, !!spiel.gewonnen?.(), spiel.ergebnis?.());
    requestAnimationFrame(schritt);
  }
  globalThis.ZZ_MINI = {spiel, ende:() => { schluss = true; laeuft = true; }};   // nur für Tests
  requestAnimationFrame(schritt);
}

/* ---------- Abschluss einer Sitzung ---------- */
function abschluss() {
  if (!mitGeld()) return K.start();
  const a = aendere(s => G.beende(s, jetzt()));
  if (!a) { if (lies().offeneAbschluesse.length) return schatz(); return K.zeige(`${kopf("Fertig für heute")}<div class="karte"><p style="text-align:center">Du hast noch keine neue Aufgabe gelöst. Rechne erst ein bisschen!</p></div><button class="gross" data-geh="start">🏠 Zur Karte</button>`); }
  K.zeige(`${kopf("Super gemacht!")}${lehrer()}<div class="karte"><table>
    <tr><td>🧮 Mathematikaufgaben gelöst</td><td><b>${a.aufgaben}</b></td></tr>
    <tr><td>Goldmünzen durch Mathematik</td><td>${a.mathe}</td></tr><tr><td>durch Minispiele</td><td>${a.spiel}</td></tr><tr><td>als Aufgabenbonus</td><td>${a.paket}</td></tr>
    <tr><td><b>Insgesamt gesammelt</b></td><td><b>🪙 ${a.muenzen}</b></td></tr></table></div>
    <button class="gross" data-geh="schatz">🗝️ Zur Schatzkammer</button>`);
  K.konfetti(150); K.sag(S.super);
}

/* Münzen liegen durcheinander, lassen sich verschieben und durch Antippen als gezählt markieren */
function haufen(stuecke) {
  const ziel = $("#haufen"), spalten = Math.max(3, Math.min(5, Math.floor(ziel.clientWidth / 96)));
  const hoehe = Math.max(1, Math.ceil(stuecke.length / spalten)) * 92 + 16;
  ziel.style.height = hoehe + "px";
  ziel.innerHTML = stuecke.map((w, i) => `<div class="stueck" style="left:${(i % spalten) / spalten * 100 + Math.random() * 3}%;top:${Math.floor(i / spalten) * 92 + 6 + Math.random() * 12}px">${geldstueck(w, 3)}</div>`).join("");
  ziel.querySelectorAll(".stueck").forEach(el => {
    let start = null, weit = 0;
    el.onpointerdown = e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} start = {x:e.clientX, y:e.clientY, l:el.offsetLeft, t:el.offsetTop, z:el.getBoundingClientRect().width / el.offsetWidth || 1}; weit = 0; el.style.zIndex = 5; };
    el.onpointermove = e => {
      if (!start) return;
      const dx = (e.clientX - start.x) / start.z, dy = (e.clientY - start.y) / start.z; weit = Math.max(weit, Math.hypot(dx, dy));
      if (weit < 8) return;
      el.style.left = Math.max(0, Math.min(ziel.clientWidth - el.offsetWidth, start.l + dx)) + "px"; el.style.top = Math.max(0, Math.min(ziel.clientHeight - el.offsetHeight, start.t + dy)) + "px";
    };
    el.onpointerup = () => { if (start && weit < 8) { el.classList.toggle("gezaehlt"); K.TON.plopp(); } start = null; el.style.zIndex = 1; };
    el.onpointercancel = () => { start = null; };
  });
}

function schatz() {
  if (!mitGeld()) return K.start();
  const s = lies(), a = s.offeneAbschluesse[0];
  if (!a) return K.start();
  const weg = () => aendere(x => { x.erledigt = {...x.erledigt, [a.id]:1}; x.offeneAbschluesse = x.offeneAbschluesse.filter(o => o.id !== a.id); });
  if (!a.cent) { weg(); return K.zeige(`${kopf("Schatzkammer")}<div class="karte" style="text-align:center"><h2>Toll gerechnet!</h2><p>${a.aufgaben} Aufgaben geschafft. Heute gab es kein neues Geld, weil das Wochenmaximum erreicht war.</p></div><button class="gross" data-geh="start">🏠 Zur Karte</button>`); }
  const stuecke = G.stueckle(a.cent, s.einstellungen.geldStufe);
  K.zeige(`${kopf("Schatzkammer")}${lehrer()}<div class="karte schatz"><p class="geldfrage">Wie viel Geld hast du heute verdient?</p><div id="haufen"></div><small>Schieben zum Sortieren, antippen zum Abhaken.</small></div><div id="hilfe"></div><div id="ein"></div>`);
  haufen(stuecke); K.sag(S.zaehl);
  frage({soll:a.cent, einheit:a.cent < 100 ? "ct" : "eur", hilfe:zaehlweg(stuecke), ziel:$("#ein"), richtig:fehler => {
    aendere(x => { x.statistik.geldRichtig++; if (!fehler && x.einstellungen.geldStufe < 10) x.einstellungen.geldStufe++; });
    gesamtFrage(a, weg);
  }});
}

function gesamtFrage(a, weg) {
  const neu = a.vorherCent + a.cent;
  const fertig = () => {
    weg(); K.sag(S.richtig);
    const offen = $$(".geldfrage b").at(-1); if (offen && offen.textContent === "?") offen.textContent = t(neu);
    $("#ein").innerHTML = `<div class="schwein">🐷<span class="muenze1">🪙</span><span class="muenze2">🪙</span><span class="muenze3">🪙</span></div><h2>Im Sparschwein: ${t(neu)}</h2>
      ${lies().offeneAbschluesse.length ? '<button class="gross" data-geh="schatz">🗝️ Weiter zählen</button>' : '<button class="gross" data-geh="start">🏠 Zur Karte</button>'}`;
    K.konfetti(200); K.TON.voll();
  };
  K.zeige(`${kopf("Mein Sparschwein")}${lehrer()}<div class="karte geldfrage"><p>Bisher im Sparschwein: <b>${t(a.vorherCent)}</b><br>Heute verdient: <b>${t(a.cent)}</b></p><p>Neues Guthaben: <b>?</b></p></div><div id="hilfe"></div><div id="ein"></div>`);
  if (!a.vorherCent) { $(".geldfrage").innerHTML = `<p>Heute verdient: <b>${t(a.cent)}</b></p><p>Das ist dein erstes Geld in dieser Woche!</p>`; return fertig(); }
  K.sag(S.gesamt);
  frage({soll:neu, einheit:neu < 100 ? "ct" : "eur", hilfe:rechenwegPlus(a.vorherCent, a.cent), ziel:$("#ein"), richtig:fertig});
}

/* ---------- Sparschwein ---------- */
function sparschwein() {
  if (!mitGeld()) return K.start();
  const s = lies(), w = G.montag(jetzt()), c = G.wochenCent(s, w);
  const offen = s.abrechnungen.filter(a => a.status === "offen");
  K.zeige(`${kopf("Mein Sparschwein")}<div class="karte" style="text-align:center"><div style="font-size:4.5rem">🐷</div><h2>${t(c)}</h2>
    <p>in dieser Woche · 🪙 ${G.wochenMuenzen(s, w)} Goldmünzen<br>Höchstens ${t(s.einstellungen.maxZusatzCent)} pro Woche<br>Nächster Zahltag: <b>${naechsterZahltag()}</b></p>
    ${c ? reihe(G.wenigste(c, 200)) : "<p>Noch leer. Jede Aufgabe füllt es!</p>"}</div>
    ${offen.length ? `<div class="karte"><h2>Wartet auf die Auszahlung</h2>${offen.map(a => `<p>Woche ab ${datum(a.von)}: <b>${t(a.gesamtCent)}</b></p>`).join("")}</div>` : ""}
    ${s.offeneAbschluesse.length ? '<button class="gross" data-geh="schatz">🗝️ Geld zählen</button>' : ""}`);
}

/* ---------- Zahltag ---------- */
function zahltagFaellig() {
  if (!mitGeld()) return null;
  return aendere(s => {
    G.abrechnen(s, jetzt());
    const neu = s.abrechnungen.filter(a => !a.gesehen);
    // Leere ältere Wochen nicht einzeln vorzeigen
    neu.slice(0, -1).filter(a => !a.cent).forEach(a => { a.gesehen = true; });
    return neu.find(a => !a.gesehen) || null;
  });
}
function zahltag() {
  const a = zahltagFaellig();
  if (!a) return K.start();
  const gesehen = () => aendere(s => { const x = s.abrechnungen.find(x => x.id === a.id); if (x) x.gesehen = true; });
  K.zeige(`${kopf("Heute ist Zahltag!")}${lehrer()}<div class="karte geldfrage"><p><small>Woche ${datum(a.von)} bis ${datum(a.bis)}</small></p><p>Dein reguläres Taschengeld: <b>${t(a.regulaerCent)}</b><br>Zusätzlich verdient: <b>${t(a.cent)}</b></p><p>Wie viel bekommst du insgesamt?</p></div>
    <div id="hilfe"></div><div id="ein"></div><p></p><button style="width:100%" id="spaeter">Später (dein Geld bleibt dir sicher)</button>`);
  K.sag(S.zahltag);
  $("#spaeter").onclick = () => K.start();
  const summe = a.gesamtCent;
  if (!summe) { gesehen(); return K.start(); }
  frage({soll:summe, einheit:"eur", hilfe:`<li>${t(a.regulaerCent)} + ${t(a.cent)}</li><li>Zähle erst die Euro, dann die Cent: <b>${t(summe)}</b></li>`, ziel:$("#ein"), richtig:() => legen(a, gesehen)});
}
function legen(a, gesehen) {
  const summe = a.gesamtCent, liegt = [];
  const auswahl = [2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1].filter(w => w <= Math.max(200, summe));
  K.zeige(`${kopf("Heute ist Zahltag!")}${lehrer()}<div class="karte"><p class="geldfrage">Lege <b>${t(summe)}</b> zusammen.</p><div id="tisch" class="tisch"></div><p id="stand" style="text-align:center;font-weight:800"></p></div>
    <div class="karte vorrat">${auswahl.map(w => `<button data-w="${w}">${geldstueck(w, 2)}</button>`).join("")}</div><button class="gross" id="pruefen">Passt das? ✓</button>`);
  K.sag(S.lege);
  const male = () => {
    $("#tisch").innerHTML = liegt.map((w, i) => `<button data-i="${i}">${geldstueck(w, 2)}</button>`).join("") || "<small>Tippe unten auf Münzen und Scheine. Hier antippen legt sie zurück.</small>";
    $("#stand").textContent = "Auf dem Tisch: " + t(liegt.reduce((x, y) => x + y, 0));
    $$("#tisch [data-i]").forEach(b => b.onclick = () => { liegt.splice(Number(b.dataset.i), 1); male(); });
  };
  const dazu = w => { if (liegt.length < 30) { liegt.push(w); K.TON.plopp(); male(); } };
  // Antippen oder auf den Tisch ziehen
  $$("[data-w]").forEach(b => {
    const w = Number(b.dataset.w);
    let von = null, geist = null;
    b.onpointerdown = e => { von = {x:e.clientX, y:e.clientY}; try { b.setPointerCapture(e.pointerId); } catch (x) {} };
    b.onpointermove = e => {
      if (!von || (!geist && Math.hypot(e.clientX - von.x, e.clientY - von.y) < 10)) return;
      if (!geist) { geist = document.createElement("div"); geist.className = "geist"; geist.innerHTML = geldstueck(w, 2); document.body.appendChild(geist); }
      geist.style.left = e.clientX + "px"; geist.style.top = e.clientY + "px";
    };
    b.onpointerup = e => {
      if (!von) return;
      const r = $("#tisch").getBoundingClientRect(), drin = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!geist || drin) dazu(w);
      geist?.remove(); geist = null; von = null;
    };
    b.onpointercancel = () => { geist?.remove(); geist = null; von = null; };
    b.onclick = e => { if (e.detail === 0) dazu(w); };          // Tastatur
  });
  $("#pruefen").onclick = () => {
    const da = liegt.reduce((x, y) => x + y, 0);
    if (da !== summe) { K.TON.nein(); K.sag(S.nochnicht); $("#stand").textContent = da < summe ? `Es fehlen noch ${t(summe - da)}.` : `${t(da - summe)} zu viel.`; return; }
    gesehen(); aendere(s => { s.statistik.geldRichtig++; });
    K.zeige(`${kopf("Geschafft!")}<div class="karte" style="text-align:center">${K.pokal()}<h2>Du bekommst diese Woche ${t(summe)} Taschengeld!</h2>${reihe(liegt)}<p>Deine Eltern zahlen es dir aus.</p></div><button class="gross" data-geh="start">🏠 Zur Karte</button>`);
    K.konfetti(250); K.TON.pokal(); K.sprich(S.passt);
  };
  male();
}

/* ---------- Rechnen mit Geld (ohne Vergütung) ---------- */
const STUFEN = ["Münzen erkennen","Gleiche Münzen","Verschiedene Cent","Euro und Cent","Scheine und Münzen","Euro und Cent umrechnen","Beträge addieren","Beträge abziehen","Wechselgeld","Einkaufen"];
function geldlernen() {
  const s = lies(), k = s.statistik.geldStufen;
  K.zeige(`${kopf("Rechnen mit Geld")}<div class="karte welten">${STUFEN.map((n, i) => `<button class="welt" data-stufe="${i + 1}"><span class="nr">${i + 1}</span><span>${n}</span><span class="st">${k[i + 1] ? "✓ " + k[i + 1] : ""}</span></button>`).join("")}</div>`);
  $$("[data-stufe]").forEach(b => b.onclick = () => uebe(Number(b.dataset.stufe), 1));
}
function uebe(stufe, nr) {
  const q = G.uebung(stufe);
  const rahmen = innen => K.zeige(`${kopf(STUFEN[stufe - 1])}<p style="text-align:center">Aufgabe ${nr}</p>${innen}`);
  const gut = () => {
    aendere(s => { const g = s.statistik.geldStufen; g[stufe] = (g[stufe] || 0) + 1; s.statistik.geldRichtig++; if (stufe === 9) s.statistik.wechselgeld++; G.beruehre(s, jetzt()); });
    const h = document.createElement("div");
    h.innerHTML = `<h2>Richtig! 🎉</h2><button class="gross" id="weiter">Nächste Aufgabe ▶︎</button><p></p><button style="width:100%" data-geh="geldlernen">Andere Stufe</button>`;
    $("#ein").replaceChildren(h); K.TON.gut(); K.konfetti(60);
    $("#weiter").onclick = () => uebe(stufe, nr + 1);
  };
  if (q.art === "waehle") {
    rahmen(`<div class="karte"><p class="geldfrage">${q.frage}</p><div class="vorrat">${q.auswahl.map(w => `<button data-w="${w}">${geldstueck(w, 3)}</button>`).join("")}</div></div><div id="ein"></div>`);
    $$("[data-w]").forEach(b => b.onclick = () => { if (Number(b.dataset.w) === q.soll) { $$("[data-w]").forEach(x => x.disabled = true); gut(); } else { K.TON.nein(); b.classList.add("falsch"); } });
    return;
  }
  if (q.art === "laden") {
    const korb = [];
    rahmen(`<div class="karte geldfrage"><p>Du hast <b>${t(q.budget)}</b>.<br>${q.frage}</p></div><div class="regal">${q.dinge.map((d, i) => `<button data-d="${i}"><span>${d[0]}</span>${d[1]}<br><small>${t(d[2])}</small></button>`).join("")}</div><p id="kasse" style="text-align:center;font-weight:800"></p><div id="hilfe"></div><div id="ein"><button class="gross" id="kaufen" disabled>An die Kasse 🛒</button></div>`);
    const preis = () => korb.reduce((a, i) => a + q.dinge[i][2], 0);
    $$("[data-d]").forEach(b => b.onclick = () => {
      const i = Number(b.dataset.d), j = korb.indexOf(i);
      if (j >= 0) korb.splice(j, 1); else korb.push(i);
      b.classList.toggle("an", j < 0); $("#kaufen").disabled = korb.length < 2 || preis() > q.budget;
      $("#kasse").textContent = preis() > q.budget ? "Das ist zu teuer. Leg etwas zurück." : korb.length ? `${korb.length} Sachen im Korb` : "";
    });
    $("#kaufen").onclick = () => {
      const rest = q.budget - preis(), teile = korb.map(i => t(q.dinge[i][2]));
      $$("[data-d]").forEach(b => b.disabled = true);
      if (!rest) return gut();
      $("#kasse").innerHTML = `Deine Sachen: ${teile.join(" + ")}<br>Wie viel bleibt von ${t(q.budget)} übrig?`;
      frage({soll:rest, einheit:rest < 100 ? "ct" : "eur", hilfe:`<li>Zusammen: ${teile.join(" + ")} = ${t(preis())}</li><li>${t(q.budget)} − ${t(preis())}</li>`, ziel:$("#ein"), richtig:gut});
    };
    return;
  }
  rahmen(`<div class="karte geldfrage"><p>${q.frage}</p>${q.stuecke ? reihe(q.stuecke) : ""}</div><div id="hilfe"></div><div id="ein"></div>`);
  const hilfe = stufe === 6 ? "<li>1 Euro sind 100 Cent.</li>" : stufe === 9 ? `<li>Zähle vom Preis hoch bis ${t(q.stuecke[0])}.</li>` : q.stuecke ? zaehlweg(q.stuecke) : "<li>Rechne erst die Zehner, dann die Einer.</li>";
  frage({soll:q.soll, einheit:q.einheit, etikett:q.zusatz, hilfe, ziel:$("#ein"), richtig:gut});
}

/* ---------- Highscores und Erfolge (ohne Geld) ---------- */
function rekorde() {
  const s = lies();
  K.zeige(`${kopf("Highscores")}<div class="karte"><table>${Object.entries(SPIELE).map(([k, sp]) => `<tr><td>${sp.bild} ${sp.name}</td><td><b>${s.rekorde[k] || 0}</b>${sp.einheit || " Treffer"}</td></tr>`).join("")}</table></div>`);
}
function erfolgsListe(s, sterne) {
  const st = s.statistik;
  return [["🌱","10 Aufgaben gelöst", st.aufgaben >= 10], ["🌿","50 Aufgaben gelöst", st.aufgaben >= 50], ["🌳","100 Aufgaben gelöst", st.aufgaben >= 100],
    ["💪","Nach einem Fehler richtig gelöst", st.korrigiert >= 1], ["🥇","Neuer persönlicher Highscore", st.rekordNeu >= 1],
    ["💶","Geldbetrag richtig gezählt", st.geldRichtig >= 1], ["🔄","Wechselgeld richtig berechnet", st.wechselgeld >= 1],
    ["🧭","Neuen Aufgabentyp gelernt", Object.keys(sterne).length >= 1], ["🗺️","Fünf Aufgabentypen gelernt", Object.keys(sterne).length >= 5]];
}
function erfolge() {
  const l = erfolgsListe(lies(), K.stand().sterne);
  K.zeige(`${kopf("Meine Erfolge")}<div class="karte welten">${l.map(([b, n, da]) => `<div class="erfolg ${da ? "" : "zu_"}"><span>${da ? b : "🔒"}</span>${n}</div>`).join("")}</div>`);
}

/* ---------- Eltern-PIN ---------- */
let offenBisStart = false, zumTest = false;
const hash = p => { let h = 2166136261; for (const z of "ma:" + p) h = Math.imul(h ^ z.charCodeAt(0), 16777619); return (h >>> 0).toString(16); };
function entsperrt(weiter) {
  if (offenBisStart) return true;
  const s = lies();
  let wert = "", erste = null;
  const male = (titel, hinweis = "") => {
    K.zeige(`${kopf("Für Eltern")}<div class="karte" style="text-align:center"><h2>${titel}</h2><p>${hinweis}</p><div class="betrag"><output></output></div></div>
      <div class="tasten geldtasten">${[1,2,3,4,5,6,7,8,9].map(n => `<button data-p="${n}">${n}</button>`).join("")}<button data-p="weg">⌫</button><button data-p="0">0</button><button data-p="x" disabled></button></div>
      ${s.pin ? '<p></p><button style="width:100%" id="vergessen">PIN vergessen</button>' : ""}`);
    const druecke = z => {
      wert = z === "weg" ? wert.slice(0, -1) : (wert + z).slice(0, 4);
      $("output").textContent = "●".repeat(wert.length);
      if (wert.length < 4) return;
      const p = wert; wert = "";
      if (s.pin) { if (hash(p) === s.pin) { offenBisStart = true; return weiter(); } return male("Eltern-PIN", "Das war nicht richtig."); }
      if (!erste) { erste = p; return male("PIN wiederholen"); }
      if (p !== erste) { erste = null; return male("Neue Eltern-PIN wählen", "Die beiden Eingaben waren verschieden."); }
      aendere(x => { x.pin = hash(p); x.einstellungenZeit = jetzt(); }); offenBisStart = true; weiter();
    };
    $$("[data-p]").forEach(b => b.onclick = () => druecke(b.dataset.p));
    K.tasten(e => { if (/^[0-9]$/.test(e.key)) druecke(e.key); else if (e.key === "Backspace") druecke("weg"); });
    if ($("#vergessen")) $("#vergessen").onclick = () => {
      const a = 13 + Math.floor(Math.random() * 80), b = 13 + Math.floor(Math.random() * 80);
      K.zeige(`${kopf("PIN vergessen")}<div class="karte geldfrage"><p>Nur für Erwachsene: ${a} × ${b} = ?</p></div><div id="ein"></div>`);
      eingabe($("#ein"), "stk", c => { if (c === a * b) { aendere(x => { x.pin = null; x.einstellungenZeit = jetzt(); }); entsperrt(weiter); } else K.start(); });
    };
  };
  male(s.pin ? "Eltern-PIN" : "Neue Eltern-PIN wählen", s.pin ? "" : "4 Ziffern. Damit schützen Sie Geld und Einstellungen.");
  return false;
}

/* ---------- Elternbereich: Auszahlungen, Statistik, Einstellungen, Sicherung ---------- */
const FELDER = [["name","Name der App","text"], ["taschengeldCent","Taschengeld pro Woche (€)","euro"], ["maxZusatzCent","Zusätzlich höchstens pro Woche (€)","euro"], ["muenzenJeCent","Goldmünzen je 1 Cent","zahl"],
  ["jeAufgabe","Münzen je Mathematikaufgabe","zahl"], ["spielBonus","Minispiel-Bonus (Münzen)","zahl"], ["paketBonus","Aufgabenbonus (Münzen)","zahl"], ["paketGroesse","… nach so vielen Aufgaben","zahl"],
  ["zeitMaulwurf","Maulwurfjagd: Sekunden","zahl"], ["zeitStrasse","Straßenchaos: Sekunden","zahl"], ["lernMinuten","Lernzeit je Sitzung (Minuten)","zahl"], ["geldStufe","Schwierigkeit der Münzaufgaben (1–10)","zahl"]];
const euro = c => (c / 100).toFixed(2).replace(".", ",");
function elternHtml() {
  const s = lies(), e = s.einstellungen, st = s.statistik, w = G.montag(jetzt());
  const offen = s.abrechnungen.filter(a => a.status === "offen"), bezahlt = s.abrechnungen.filter(a => a.status === "bezahlt");
  const zusatz = s.buchungen.reduce((a, b) => a + b.cent, 0);
  const geldKarte = `<div class="karte"><h2>💶 Taschengeld-Funktion: ${e.geld ? "an" : "aus"}</h2><p>${e.geld ? "Aufgaben bringen Goldmünzen, montags ist Zahltag." : "Ohne Geld: Die App zeigt keine Münzen, kein Sparschwein und keinen Zahltag."}</p><button id="geldan">${e.geld ? "Geld-Funktion ausschalten" : "Geld-Funktion einschalten"}</button></div>`;
  const zahlungen = !e.geld && !s.abrechnungen.length ? "" : `<div class="karte"><h2>💶 Auszahlungen</h2>
    ${offen.length ? offen.map(a => `<p>Woche ${datum(a.von)}–${datum(a.bis)}: ${t(a.regulaerCent)} + ${t(a.cent)} = <b>${t(a.gesamtCent)}</b><br><button data-zahlen="${a.id}">Als ausgezahlt bestätigen</button></p>`).join("") : "<p>Keine offene Auszahlung.</p>"}
    <p>Diese Woche bisher: <b>${t(G.wochenCent(s, w))}</b> (🪙 ${G.wochenMuenzen(s, w)})<br>Offen: <b>${t(offen.reduce((a, x) => a + x.gesamtCent, 0))}</b> · Insgesamt zusätzlich verdient: <b>${t(zusatz)}</b></p>
    <details><summary>Alle Wochenabrechnungen (${s.abrechnungen.length})</summary><table><tr><td>Woche</td><td>🪙</td><td>extra</td><td>gesamt</td><td>Aufg.</td><td>Status</td></tr>${[...s.abrechnungen].reverse().map(a => `<tr><td>${datum(a.von)}–${datum(a.bis)}</td><td>${a.muenzen}</td><td>${t(a.cent)}</td><td>${t(a.gesamtCent)}</td><td>${a.aufgaben}</td><td>${a.status === "bezahlt" ? "✓ " + datum(a.bezahltAm) : "offen"}</td></tr>`).join("")}</table></details>
    <p><small>${bezahlt.length} bestätigt</small></p></div>`;
  return `${geldKarte}${zahlungen}
  <div class="karte"><h2>📊 Statistik</h2><table>
    <tr><td>Bearbeitete Aufgaben</td><td>${st.aufgaben}</td></tr><tr><td>Sofort richtig</td><td>${st.richtig}</td></tr><tr><td>Nach Fehler korrigiert</td><td>${st.korrigiert}</td></tr>
    <tr><td>Lernzeit</td><td>${Math.round(st.lernSek / 60)} Minuten</td></tr><tr><td>Gespielte Minispiele</td><td>${st.spiele}</td></tr><tr><td>Richtige Geldaufgaben</td><td>${st.geldRichtig}</td></tr>
    ${Object.entries(st.jeWelt).map(([id, x]) => `<tr><td>Fehlerquote ${K.welten()[id - 1]?.name || id}</td><td>${Math.round(x.falsch / x.n * 100)} % von ${x.n}</td></tr>`).join("")}
    <tr><td>Lernfortschritt</td><td>${Object.values(K.stand().sterne).reduce((a, b) => a + b, 0)} von ${K.welten().length * 3} Sternen</td></tr></table></div>
  <div class="karte einstellungen"><h2>⚙️ Einstellungen</h2>
    ${FELDER.filter(([k]) => e.geld || ["name", "zeitMaulwurf", "zeitStrasse", "lernMinuten"].includes(k)).map(([k, n, art]) => `<label>${n}<input data-feld="${k}" ${art === "text" ? 'type="text"' : 'inputmode="' + (art === "euro" ? "decimal" : "numeric") + '"'} value="${esc(art === "euro" ? euro(e[k]) : e[k])}"></label>`).join("")}
    <p><b>Minispiele</b><br>${Object.entries(SPIELE).map(([k, sp]) => `<label class="haken"><input type="checkbox" data-spielan="${k}" ${e.spiele[k] ? "checked" : ""}> ${sp.name}</label>`).join("")}</p>
    <p><b>Aufgabentypen</b><br>${K.welten().map(x => `<label class="haken"><input type="checkbox" data-welt="${x.id}" ${e.welten.includes(x.id) ? "checked" : ""}> ${x.name}</label>`).join("")}</p>
    <label>Zahlenraum<select id="zahlenraum"><option value="leicht" ${e.zahlenraum === "leicht" ? "selected" : ""}>leicht (bis 30)</option><option value="normal" ${e.zahlenraum === "normal" ? "selected" : ""}>normal (bis 90)</option></select></label>
    <label class="haken"><input type="checkbox" id="musik" ${e.musik ? "checked" : ""}> Musik in den Minispielen</label>
    <p id="meldung" style="font-weight:800"></p><button class="gross" id="sichern">Einstellungen speichern</button>
    <p><small>Änderungen wirken nur für die Zukunft. Fertige Abrechnungen bleiben, wie sie sind.</small></p></div>
  <div class="karte einstellungen"><h2>☁️ Abgleich mit dem Server</h2>${abgleichHtml()}</div>
  <div class="karte" id="ausprobieren"><h2>🎮 Minispiele ausprobieren</h2><p>${Object.entries(SPIELE).map(([k, sp]) => `<button data-test="${k}">${sp.bild} ${sp.name}</button>`).join(" ")}</p></div>
  <div class="karte"><h2>💾 Sicherung</h2><p>Geld- und Lernstand liegen nur auf diesem Gerät. Sichern Sie sie ab und zu, z. B. als Notiz.</p>
    <p><button id="export">Sicherung anzeigen</button> <button id="import">Sicherung einspielen</button></p><textarea id="backup" rows="4" placeholder="Hier erscheint die Sicherung bzw. hier einfügen"></textarea><p id="backupinfo" style="font-weight:800"></p></div>`;
}
function abgleichHtml() {
  const k = globalThis.Abgleich?.konfig() || {};
  if (!k.code) return `<p>Damit Spiel- und Geldstand sicher sind und auf mehreren Geräten gleich bleiben.</p>
    <label>Adresse<input id="adresse" type="text" inputmode="url" autocapitalize="off" autocorrect="off" placeholder="name.beispiel.de"></label>
    <label>Gerätecode<input id="code" type="password" autocapitalize="off" autocorrect="off"></label><p id="abinfo" style="font-weight:800"></p><button id="verbinden">Verbinden</button>`;
  return `<p>Verbunden mit <b>${esc(k.adresse.replace(/^https?:\/\//, ""))}</b></p><p id="abinfo" style="font-weight:800">${k.fehler ? "⚠️ " + esc(k.fehler) : k.zuletzt ? "✓ Zuletzt abgeglichen: " + new Date(k.zuletzt).toLocaleString("de-DE") : "Noch nicht abgeglichen."}</p>
    <p><button id="abgleichen">Jetzt abgleichen</button> <button id="trennen">Verbindung trennen</button></p>`;
}

function elternBinde(neu) {
  $("#geldan").onclick = () => { aendere(s => { G.schalteGeld(s, !s.einstellungen.geld, jetzt()); s.einstellungenZeit = jetzt(); }); neu(); };
  const warten = p => { $("#abinfo").textContent = "Verbinde …"; const hier = K.lauf(); p.then(() => { if (K.lauf() === hier) neu(); }); };
  if ($("#verbinden")) $("#verbinden").onclick = () => {
    if (!$("#adresse").value.trim() || !$("#code").value.trim()) return ($("#abinfo").textContent = "Bitte Adresse und Gerätecode eintragen.");
    warten(globalThis.Abgleich.verbinde($("#adresse").value, $("#code").value));
  };
  if ($("#abgleichen")) $("#abgleichen").onclick = () => warten(globalThis.Abgleich.jetzt());
  if ($("#trennen")) $("#trennen").onclick = () => { globalThis.Abgleich.trenne(); neu(); };
  $$("[data-zahlen]").forEach(b => b.onclick = () => {
    if (!b.dataset.sicher) { b.dataset.sicher = "1"; b.textContent = "Wirklich ausgezahlt? Nochmal tippen"; return; }
    aendere(s => { const a = s.abrechnungen.find(a => a.id === b.dataset.zahlen); if (a && a.status === "offen") { a.status = "bezahlt"; a.bezahltAm = G.tag(jetzt()); a.gesehen = true; } });
    neu();
  });
  $$("[data-test]").forEach(b => b.onclick = () => { zumTest = true; starte(b.dataset.test, {test:true}); });
  if (zumTest) { zumTest = false; $("#ausprobieren").scrollIntoView({block:"center"}); }
  $("#sichern").onclick = () => {
    const e = JSON.parse(JSON.stringify(E()));
    for (const [k, , art] of FELDER) {
      if (!$(`[data-feld="${k}"]`)) continue;
      const v = $(`[data-feld="${k}"]`).value.trim();
      e[k] = art === "text" ? v.slice(0, 30) : art === "euro" ? (G.lies(v, "eur") ?? NaN) : /^\d+$/.test(v) ? Number(v) : NaN;
    }
    $$("[data-spielan]").forEach(c => { e.spiele[c.dataset.spielan] = c.checked; });
    e.welten = $$("[data-welt]").filter(c => c.checked).map(c => Number(c.dataset.welt));
    e.zahlenraum = $("#zahlenraum").value; e.musik = $("#musik").checked;
    const fehler = G.pruefeEinstellungen(e);
    if (fehler) return ($("#meldung").textContent = "⚠️ " + fehler);
    aendere(s => { G.abrechnen(s, jetzt()); s.einstellungen = e; s.einstellungenZeit = jetzt(); }); anwenden();
    $("#meldung").textContent = "✓ Gespeichert.";
  };
  $("#export").onclick = () => {
    const f = $("#backup"); f.value = JSON.stringify({arcade:lies(), lernstand:K.stand()}); f.focus(); f.select();
    navigator.clipboard?.writeText(f.value).then(() => { $("#backupinfo").textContent = "✓ Kopiert. Jetzt in eine Notiz einfügen."; }).catch(() => { $("#backupinfo").textContent = "Bitte den Text markieren und kopieren."; });
  };
  let sicher = false;
  $("#import").onclick = () => {
    let d;
    try { d = JSON.parse($("#backup").value); if (!d.arcade || !Array.isArray(d.arcade.buchungen) || !d.lernstand) throw 0; }
    catch (e) { return ($("#backupinfo").textContent = "⚠️ Das ist keine gültige Sicherung."); }
    if (!sicher) { sicher = true; return ($("#backupinfo").textContent = "Der jetzige Stand wird ersetzt. Nochmal tippen."); }
    schreibe(G.fuelle(d.arcade)); K.standSetzen(d.lernstand); anwenden(); neu();
  };
}

/* Einstellungen auf die laufende App anwenden */
function anwenden() {
  const e = E();
  document.title = e.name; K.logik.maxZehner = e.zahlenraum === "leicht" ? 2 : 7;
}

function init(kern) {
  K = kern;
  aendere(s => { G.abrechnen(s, jetzt()); if (s.sitzung && jetzt() - s.sitzung.zuletzt > 30 * 60000) G.beende(s, jetzt()); });
  anwenden();
  navigator.storage?.persist?.().catch(() => {});
  // Bleibt die App über den Montag offen, wird beim Zurückkehren abgerechnet
  document.addEventListener("visibilitychange", () => { if (!document.hidden) aendere(s => { G.abrechnen(s, jetzt()); }); });
}

globalThis.Arcade = {init, SPIELE, saetze:Object.values(S), aufgabe, neueRunde, ticket, nachRunde, startOben, startUnten,
  seiten:{spielwahl, abschluss, schatz, sparschwein, geldlernen, rekorde, erfolge}, zahltag, zahltagFaellig,
  entsperrt, sperren:() => { offenBisStart = false; }, elternHtml, elternBinde, lies, einstellungen:E, geldstueck};
})();
