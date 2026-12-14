/* Die vier neuen Minispiele, voneinander getrennt. Jedes bekommt ein Spielfeld (400 x 500)
   und liefert: bild(dt), unten(x,y), bewegt(x,y), hoch(x,y), taste(k), stand() = Leistung. */
(() => {
"use strict";
const B = 400, H = 500;
const rund = (g, x, y, r, farbe) => { g.fillStyle = farbe; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const kasten = (g, x, y, w, h, r, farbe) => { g.fillStyle = farbe; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); };
const text = (g, t, x, y, gr = 22, farbe = "#fff") => { g.fillStyle = farbe; g.font = `800 ${gr}px ui-rounded, system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y); };
const zufall = (a, b) => a + Math.random() * (b - a);
const grenze = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- Turbo-Rennen: schnell tippen ---------- */
function rennen(g, o) {
  let ich = 0, gegner = 0, tempo = 0, rad = 0;
  // Der Gegner braucht etwa 22 Sekunden; zum Sieg braucht es rund 5 Tipps pro Sekunde.
  const gegnerTempo = 100 / 23;
  const tipp = () => { if (ich < 100 && gegner < 100) { tempo = Math.min(14, tempo + 1.3); o.ton([420 + tempo * 30], .05); } };
  function auto(x, y, farbe, fahrer) {
    kasten(g, x - 34, y - 14, 68, 24, 10, farbe); kasten(g, x - 14, y - 28, 30, 18, 8, "#cdeaff");
    for (const dx of [-20, 20]) { rund(g, x + dx, y + 12, 11, "#222"); rund(g, x + dx + Math.cos(rad) * 5, y + 12 + Math.sin(rad) * 5, 3, "#fff"); }
    text(g, fahrer, x, y - 20, 22);
  }
  return {
    ziel:"Tippe so schnell du kannst!",
    unten:tipp, taste:k => { if (k === " " || k === "Enter" || k === "ArrowRight") tipp(); },
    stand:() => Math.floor(ich) + (ich >= 100 ? Math.floor(100 - gegner) : 0), anzeige:() => `Du ${Math.floor(ich)} % · Robo ${Math.floor(gegner)} %`,
    vorbei:() => ich >= 100 || gegner >= 100, gewonnen:() => ich >= 100,
    bild(dt) {
      tempo *= Math.pow(.25, dt); ich = Math.min(100, ich + tempo * dt); gegner = Math.min(100, gegner + gegnerTempo * (gegner > ich + 20 ? .9 : ich > gegner + 6 ? 1.3 : 1) * dt); rad += tempo * dt * 2;
      kasten(g, 0, 0, B, H, 0, "#58b368"); kasten(g, 0, 90, B, 330, 0, "#555b6e");
      for (let x = -((ich * 34) % 60); x < B; x += 60) kasten(g, x, 251, 34, 8, 3, "#fff");
      const platz = p => 55 + p / 100 * 280;
      kasten(g, 372, 90, 14, 330, 0, "#fff"); for (let y = 90; y < 420; y += 28) kasten(g, 372, y, 14, 14, 0, "#222");
      auto(platz(gegner), 180, "#7b4dd8", "🤖"); auto(platz(ich), 345, "#ff5fa2", "🦊");
      text(g, "Du " + Math.floor(ich) + " %", 80, 40, 24); text(g, "Robo " + Math.floor(gegner) + " %", 300, 40, 24);
      text(g, "👆 TIPPEN! 👆", B / 2, 465, 30);
    },
  };
}

/* ---------- Air Hockey ---------- */
function hockey(g, o) {
  const R = 18, S = 32, TOR = 175, MAX = 700, SIEG = 5;
  const ich = {x:B / 2, y:420, vx:0, vy:0}, er = {x:B / 2, y:80, vx:0, vy:0}, puck = {x:B / 2, y:300, vx:0, vy:0};
  let ziel = null, tore = 0, gegentore = 0, pause = 0;
  const lenke = (x, y) => { ziel = {x:grenze(x, S, B - S), y:grenze(y, H / 2 + S, H - S)}; };
  const anstoss = fuerMich => { Object.assign(puck, {x:B / 2, y:fuerMich ? 310 : 190, vx:0, vy:0}); pause = .5; };
  function schlag(s, gr = S) {
    const dx = puck.x - s.x, dy = puck.y - s.y, d = Math.hypot(dx, dy) || 1;
    if (d >= R + gr) return;
    const nx = dx / d, ny = dy / d, rel = (puck.vx - s.vx) * nx + (puck.vy - s.vy) * ny;
    puck.x = s.x + nx * (R + gr); puck.y = s.y + ny * (R + gr);
    if (rel < 0) { puck.vx -= 1.85 * rel * nx; puck.vy -= 1.85 * rel * ny; o.ton([700], .04); }
    const v = Math.hypot(puck.vx, puck.vy); if (v < 160) { puck.vx = nx * 160; puck.vy = ny * 160; }
  }
  return {
    ziel:"Schieb den Puck ins obere Tor!",
    unten:lenke, bewegt:lenke, hoch:() => { ziel = null; },
    taste:k => { const d = {ArrowLeft:[-60,0], ArrowRight:[60,0], ArrowUp:[0,-60], ArrowDown:[0,60]}[k]; if (d) lenke(ich.x + d[0], ich.y + d[1]); },
    stand:() => tore, anzeige:() => `${tore} : ${gegentore} · bis ${SIEG}`, vorbei:() => tore >= SIEG || gegentore >= SIEG, gewonnen:() => tore >= SIEG, ergebnis:() => `${tore} : ${gegentore}`, lage:() => ({ich:{...ich}, puck:{...puck}}),
    bild(dt) {
      // Schläger bewegen (in kleinen Schritten, damit der Puck nicht hindurchrutscht)
      const n = 4, h = dt / n;
      for (let i = 0; i < n; i++) {
        const alt = {x:ich.x, y:ich.y}, altE = {x:er.x, y:er.y};
        if (ziel) { const dx = ziel.x - ich.x, dy = ziel.y - ich.y, d = Math.hypot(dx, dy), s = Math.min(d, 900 * h); if (d) { ich.x += dx / d * s; ich.y += dy / d * s; } }
        ich.vx = (ich.x - alt.x) / h; ich.vy = (ich.y - alt.y) / h;
        // Gegner: gemächlich, bleibt vor seinem Tor und greift nur in seiner Hälfte an
        const angriff = puck.y < H / 2 && puck.vy < 140, zx = angriff ? puck.x : B / 2 + (puck.x - B / 2) * .6, zy = angriff ? Math.max(S, puck.y - 14) : 70;
        er.x += grenze(zx - er.x, -112 * h, 112 * h); er.y += grenze(zy - er.y, -112 * h, 112 * h);
        er.x = grenze(er.x, S, B - S); er.y = grenze(er.y, S, H / 2 - S);
        er.vx = (er.x - altE.x) / h; er.vy = (er.y - altE.y) / h;
        if (pause <= 0) { puck.x += puck.vx * h; puck.y += puck.vy * h; }
        schlag(ich); schlag(er, 30);
        if (puck.x < R) { puck.x = R; puck.vx = Math.abs(puck.vx); } if (puck.x > B - R) { puck.x = B - R; puck.vx = -Math.abs(puck.vx); }
        const imTor = Math.abs(puck.x - B / 2) < TOR / 2;
        if (puck.y < R) { if (imTor) { tore++; o.ton([523,659,784], .1); anstoss(false); } else { puck.y = R; puck.vy = Math.abs(puck.vy); } }
        if (puck.y > H - R) { if (imTor) { gegentore++; o.ton([220,180], .12); anstoss(true); } else { puck.y = H - R; puck.vy = -Math.abs(puck.vy); } }
      }
      // Klemmt der Puck zwischen Schläger und Bande, springt er zur Mitte heraus
      if (Math.hypot(puck.x - ich.x, puck.y - ich.y) < R + S - 6) { puck.vx = (B / 2 - puck.x) * 2; puck.vy = (H / 2 - puck.y) * 1.5; puck.x += puck.vx * .04; puck.y += puck.vy * .04; }
      pause -= dt;
      const bremse = Math.pow(.75, dt); puck.vx *= bremse; puck.vy *= bremse;
      const v = Math.hypot(puck.vx, puck.vy); if (v > MAX) { puck.vx *= MAX / v; puck.vy *= MAX / v; }
      // Puck in der Ecke beim Gegner: sanft zurück in die Mitte
      if (puck.y < H / 2 && v < 40 && pause <= 0) puck.vy += 120 * dt;
      kasten(g, 0, 0, B, H, 0, "#14324f"); kasten(g, 0, H / 2 - 2, B, 4, 0, "#ffffff55");
      g.strokeStyle = "#ffffff55"; g.lineWidth = 4; g.beginPath(); g.arc(B / 2, H / 2, 60, 0, 7); g.stroke();
      kasten(g, B / 2 - TOR / 2, 0, TOR, 10, 4, "#ffd23f"); kasten(g, B / 2 - TOR / 2, H - 10, TOR, 10, 4, "#ff5fa2");
      for (const [s, f] of [[er, "#7b4dd8"], [ich, "#ff5fa2"]]) { rund(g, s.x, s.y, s === er ? 30 : S, f); rund(g, s.x, s.y, 13, "#ffffffcc"); }
      rund(g, puck.x, puck.y, R, "#ffd23f"); rund(g, puck.x, puck.y, 8, "#c99400");
    },
  };
}

/* ---------- Maulwurfjagd ---------- */
function maulwurf(g, o) {
  const loecher = [0,1,2,3,4,5,6,7,8].map(i => ({x:70 + (i % 3) * 130, y:130 + Math.floor(i / 3) * 135, wer:null, zeit:0, weg:0}));
  const ZIEL = 40;
  let treffer = 0, naechster = .2;
  const tipp = (x, y) => {
    const l = loecher.find(l => l.wer && !l.weg && Math.hypot(x - l.x, y - (l.y - 25)) < 62);
    if (!l) return;
    l.weg = .35;
    if (l.wer === "maulwurf") { treffer++; o.ton([600,900], .07); } else { treffer = Math.max(0, treffer - 1); o.ton([200], .12); }
  };
  return {
    ziel:`Fang ${ZIEL} Maulwürfe. Den Hasen nicht!`,
    unten:tipp, taste:k => { const i = "789456123".indexOf(k); if (i >= 0) tipp(loecher[i].x, loecher[i].y - 25); },
    stand:() => treffer, anzeige:() => treffer >= ZIEL ? `${treffer} · Ziel geschafft! 🎉` : `${treffer} von ${ZIEL}`, gewonnen:() => treffer >= ZIEL,
    lage:() => loecher.filter(l => l.wer && !l.weg).map(l => ({x:l.x, y:l.y - 25, wer:l.wer})),
    bild(dt) {
      if ((naechster -= dt) <= 0) {
        const frei = loecher.filter(l => !l.wer);
        if (frei.length) { const l = frei[Math.floor(Math.random() * frei.length)]; l.wer = Math.random() < .18 ? "hase" : "maulwurf"; l.zeit = zufall(.85, 1.35); l.weg = 0; }
        naechster = zufall(.35, .65);
      }
      kasten(g, 0, 0, B, H, 0, "#6cc36a");
      for (const l of loecher) {
        g.fillStyle = "#4b2f1b"; g.beginPath(); g.ellipse(l.x, l.y, 52, 20, 0, 0, 7); g.fill();
        if (!l.wer) continue;
        l.zeit -= dt; if (l.weg) l.weg -= dt;
        if (l.zeit <= 0 || l.weg < 0) { l.wer = null; continue; }
        const x = l.x, y = l.y - 30;
        if (l.wer === "maulwurf") {
          kasten(g, x - 34, y - 30, 68, 56, 28, "#7a5138"); rund(g, x - 13, y - 10, 6, "#111"); rund(g, x + 13, y - 10, 6, "#111");
          rund(g, x, y + 4, 11, "#ff8fab"); kasten(g, x - 7, y + 14, 14, 10, 2, "#fff");
        } else {
          for (const dx of [-14, 14]) { g.fillStyle = "#f3efe8"; g.beginPath(); g.ellipse(x + dx, y - 38, 9, 26, 0, 0, 7); g.fill(); g.fillStyle = "#ff9fbf"; g.beginPath(); g.ellipse(x + dx, y - 38, 4, 17, 0, 0, 7); g.fill(); }
          rund(g, x, y - 2, 30, "#f3efe8"); rund(g, x - 11, y - 8, 5, "#111"); rund(g, x + 11, y - 8, 5, "#111"); rund(g, x, y + 4, 6, "#ff6f91"); text(g, "♥", x + 36, y - 20, 24, "#ff5fa2");
        }
        if (l.weg) text(g, l.wer === "maulwurf" ? "💫" : "😢", x, y - 45, 34);
        kasten(g, x - 54, l.y + 4, 108, 14, 7, "#3c2415");
      }
    },
  };
}

/* ---------- Straßenchaos ---------- */
function strasse(g, o) {
  const F = 62, SPALTEN = 7, SB = B / SPALTEN;
  const ZIEL = 12;
  let spalte = 3, reihe = 0, beste = 0, huepf = 0, aua = 0, start = null;
  const reihen = [];
  // Jede dritte Reihe ist eine Wiese zum Ausruhen
  const reiheN = n => {
    while (reihen.length <= n) {
      const i = reihen.length, wiese = i % 3 === 0;
      const r = {wiese, tempo:0, autos:[]};
      if (!wiese) {
        r.tempo = (i % 2 ? 1 : -1) * Math.min(120, 45 + i * 3 + zufall(0, 20));
        const farbe = ["#ff5fa2", "#2f8fff", "#ffd23f", "#ff8a1f", "#7b4dd8"];
        for (let x = zufall(0, 120); x < 560; x += zufall(200, 280)) r.autos.push({x, b:zufall(64, 96), f:farbe[(i + r.autos.length) % 5]});
      }
      reihen.push(r);
    }
    return reihen[n];
  };
  const geh = (dx, dy) => {
    if (aua > 0) return;
    spalte = grenze(spalte + dx, 0, SPALTEN - 1); reihe = Math.max(0, reihe + dy); huepf = .15; o.ton([500 + reihe * 8], .05);
    beste = Math.max(beste, reihe);
  };
  return {
    ziel:`Schaffe ${ZIEL} Straßen! Tippen: vorwärts, wischen: zur Seite.`,
    unten:(x, y) => { start = {x, y}; },
    hoch:(x, y) => {
      if (!start) return;
      const dx = x - start.x, dy = y - start.y; start = null;
      if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) geh(Math.sign(dx), 0); else if (dy > 45) geh(0, -1); else geh(0, 1);
    },
    taste:k => { const d = {ArrowUp:[0,1], " ":[0,1], ArrowDown:[0,-1], ArrowLeft:[-1,0], ArrowRight:[1,0]}[k]; if (d) geh(...d); },
    stand:() => { let n = 0; for (let i = 1; i <= beste; i++) if (!reiheN(i).wiese) n++; return n; },
    anzeige() { const n = this.stand(); return n >= ZIEL ? `${n} Straßen · Ziel geschafft! 🎉` : `${n} von ${ZIEL} Straßen`; }, gewonnen() { return this.stand() >= ZIEL; },
    lage:() => ({spalte, reihe, frei:s => !reiheN(reihe + 1).autos.some(a => { const px = (spalte + .5) * SB, x = a.x + reiheN(reihe + 1).tempo * s; return px > Math.min(a.x, x) - 16 && px < Math.max(a.x, x) + a.b + 16; })}),
    bild(dt) {
      huepf -= dt; aua -= dt;
      kasten(g, 0, 0, B, H, 0, "#6cc36a");
      const fuss = H - 60;                                        // hier steht die Figur
      for (let i = Math.max(0, reihe - 1); i <= reihe + 8; i++) {
        const r = reiheN(i), y = fuss - (i - reihe) * F;
        if (r.wiese) { kasten(g, 0, y - F / 2, B, F, 0, "#6cc36a"); for (let k = 0; k < 4; k++) text(g, k % 2 ? "🌼" : "🌳", 40 + ((i * 97 + k * 113) % 330), y, 24); continue; }
        kasten(g, 0, y - F / 2, B, F, 0, "#4f5566"); for (let x = 10; x < B; x += 70) kasten(g, x, y + F / 2 - 3, 30, 4, 2, "#ffffff66");
        for (const a of r.autos) {
          a.x = ((a.x + r.tempo * dt + 100) % 560 + 560) % 560 - 100;
          kasten(g, a.x, y - 20, a.b, 36, 12, a.f); kasten(g, a.x + (r.tempo > 0 ? a.b - 30 : 8), y - 15, 22, 22, 6, "#cdeaff");
          rund(g, a.x + 14, y + 18, 7, "#222"); rund(g, a.x + a.b - 14, y + 18, 7, "#222");
          const px = (spalte + .5) * SB;
          if (i === reihe && aua <= 0 && px > a.x - 14 && px < a.x + a.b + 14) { aua = .9; o.ton([300,240], .1); }
        }
      }
      if (aua > 0 && aua < .1) reihe = reihe - reihe % 3;       // zurück auf die letzte Wiese
      text(g, aua > 0 ? "😵‍💫" : "🐸", (spalte + .5) * SB, fuss - (huepf > 0 ? 12 : 0), 42);
      if (aua > 0) text(g, "Hoppla!", B / 2, 40, 30);
    },
  };
}

globalThis.Spiele = {B, H, rennen, hockey, maulwurf, strasse};
})();
