/* Minispiel Raubkatzen-Lauf: Löwe oder Leopard rennt, springt, jagt Gazellen und weicht Jägern aus.
   Spielfeld 400 x 500 wie die anderen Minispiele. Die Logik (createGame) ist vom Zeichnen getrennt und testbar. */
(function (root) {
'use strict';
var F = 7, SPAWN_Z = 70, GRAV = 30, ZIEL = 10;
var TYPES = {
  lion:    { name: 'Löwe',    lives: 4, laneSpeed: 9,  jumpV: 11.5, gain: 0.45 },
  leopard: { name: 'Leopard', lives: 3, laneSpeed: 15, jumpV: 14.5, gain: 0.35 }
};
var HGT = { log: 0.9, bush: 1.1, rock: 99, hunter: 99, jeep: 99, gazelle: 0 };

function mulberry(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

/* ---------------- Spiellogik ---------------- */
function createGame(opts) {
  opts = opts || {};
  var seed = opts.seed == null ? (Date.now() & 0x7fffffff) : opts.seed;
  var rand = mulberry(seed);
  var g = { state: 'menu', choice: 0, events: [], objs: [], pops: [], banner: null, t: 0, eaten: 0 };

  g.start = function (kind) {
    var T = TYPES[kind]; if (!T) return;
    g.kind = kind; g.T = T; g.state = 'play';
    g.lives = T.lives; g.maxLives = T.lives; g.hunger = 1;
    g.dist = 0; g.time = 0; g.speed = 13; g.lane = 0; g.x = 0; g.y = 0; g.vy = 0; g.jbuf = 0;
    g.inv = 0; g.boost = 0; g.shake = 0; g.eatT = 0; g.eaten = 0; g.hits = 0;
    g.objs = []; g.pops = []; g.banner = null; g.spawnTimer = 0; g.waveRows = 0; g.waveTimer = 25;
    g.free = 0; g.lastGaz = 0;
    g.events.push('start');
  };
  g.choose = function (i) { if (g.state === 'menu') g.choice = clamp(i, 0, 1); };
  g.confirm = function () { if (g.state === 'menu') g.start(g.choice === 0 ? 'lion' : 'leopard'); };
  g.left = function () {
    if (g.state === 'menu') g.choose(g.choice - 1); else if (g.state === 'play') g.lane = clamp(g.lane - 1, -1, 1);
  };
  g.right = function () {
    if (g.state === 'menu') g.choose(g.choice + 1); else if (g.state === 'play') g.lane = clamp(g.lane + 1, -1, 1);
  };
  g.jump = function () {
    if (g.state === 'menu') { g.confirm(); return; }
    if (g.state !== 'play') return;
    if (g.y <= 0.001) { g.vy = g.T.jumpV; g.y = 0.001; g.events.push('jump'); }
    else g.jbuf = 0.12;
  };

  function say(text, t) { g.banner = { text: text, t: t || 2 }; }
  function addObj(type, lane, z) {
    var o = { type: type, lane: lane, tl: lane, z: z, done: false, t: 0, h: HGT[type], run: 0, fled: false, willFlee: rand() < 0.6 };
    if (type === 'gazelle') o.run = 7.5;
    g.objs.push(o); return o;
  }
  function hurt(why) {
    if (g.inv > 0) return;
    g.lives--; g.hits++; g.inv = 1.6; g.shake = 0.4;
    g.events.push(why === 'starve' ? 'starve' : 'hit');
    if (g.lives <= 0) { g.lives = 0; g.state = 'over'; g.events.push('over'); }
  }
  function otherLane(l) {
    var c = [-1, 0, 1].filter(function (x) { return x !== l; });
    return c[Math.floor(rand() * c.length)];
  }
  function spawnRow() {
    var z = SPAWN_Z, lane = Math.floor(rand() * 3) - 1, t = g.time, r = rand();
    if (g.waveRows > 0) {
      g.free = clamp(g.free + Math.floor(rand() * 3) - 1, -1, 1);
      [-1, 0, 1].forEach(function (l) { if (l !== g.free) addObj('jeep', l, z); });
      g.waveRows--;
      g.spawnTimer = g.waveRows === 0 ? g.speed * 1.6 : g.speed * 0.9;
      return;
    }
    var needGaz = (g.hunger < 0.5 && g.time - g.lastGaz > 5) || g.time - g.lastGaz > 14;
    if (g.time < 1) { addObj(rand() < 0.5 ? 'log' : 'bush', lane, z); }
    else if (needGaz || (r > 0.46 && r < 0.78)) {
      addObj('gazelle', lane, z); g.lastGaz = g.time;
      if (t > 8 && rand() < 0.45) addObj(rand() < 0.5 ? 'log' : 'bush', otherLane(lane), z + 2);
    } else if (r < 0.28) {
      addObj(rand() < 0.5 ? 'log' : 'bush', lane, z);
      if (t > 10 && rand() < 0.5) addObj(rand() < 0.5 ? 'log' : 'bush', otherLane(lane), z);
    } else if (r < 0.46) {
      addObj('rock', lane, z);
      if (t > 15 && rand() < 0.5) addObj('log', otherLane(lane), z);
    } else if (r < 0.9) {
      if (t > 8) addObj('hunter', lane, z); else { addObj('gazelle', lane, z); g.lastGaz = g.time; }
    } else {
      if (t > 12) { addObj('rock', lane, z); addObj('rock', otherLane(lane), z); }
      else addObj('log', lane, z);
    }
    g.spawnTimer = g.speed * Math.max(0.95, 1.8 - t * 0.009) * (0.85 + rand() * 0.4);
  }

  g.update = function (dt) {
    if (g.state !== 'play') return;
    dt = clamp(dt, 0, 0.05);
    g.t += dt; g.time += dt;
    var T = g.T;
    g.speed = Math.min(26, 12.5 + g.time * 0.15) * (g.boost > 0 ? 1.2 : 1);
    g.dist += g.speed * dt;
    g.inv = Math.max(0, g.inv - dt); g.boost = Math.max(0, g.boost - dt);
    g.shake = Math.max(0, g.shake - dt); g.eatT = Math.max(0, g.eatT - dt);
    if (g.banner) { g.banner.t -= dt; if (g.banner.t <= 0) g.banner = null; }
    g.pops = g.pops.filter(function (p) { p.t -= dt; return p.t > 0; });

    var dx = g.lane - g.x, st = T.laneSpeed * dt;
    g.x = Math.abs(dx) <= st ? g.lane : g.x + (dx > 0 ? st : -st);
    if (g.y > 0 || g.vy > 0) {
      g.vy -= GRAV * dt; g.y += g.vy * dt;
      if (g.y <= 0) { g.y = 0; g.vy = 0; if (g.jbuf > 0) { g.jbuf = 0; g.vy = T.jumpV; g.y = 0.001; g.events.push('jump'); } }
    }
    g.jbuf = Math.max(0, g.jbuf - dt);

    g.hunger -= dt * 0.05 * (1 + g.time / 200);
    if (g.hunger <= 0) { g.hunger = 0.35; say('Du hast Hunger! Fang eine Gazelle!', 2); hurt('starve'); if (g.state === 'over') return; }

    g.waveTimer -= dt;
    if (g.waveTimer <= 0 && g.waveRows === 0) {
      g.waveRows = 8; g.waveTimer = 35 + rand() * 10; say('Jäger-Alarm! Such die freie Spur!', 2.5); g.events.push('alarm');
    }
    g.spawnTimer -= g.speed * dt;
    if (g.spawnTimer <= 0) spawnRow();

    var i, o;
    for (i = 0; i < g.objs.length; i++) {
      o = g.objs[i]; o.t += dt;
      var z0 = o.z; o.z -= (g.speed - o.run) * dt;
      if (o.type === 'gazelle' && !o.fled && o.willFlee && o.z < 11) { o.fled = true; o.tl = otherLane(o.lane); }
      if (o.type === 'hunter') { if (o.z > 7 && o.z < 30) o.tl = Math.round(g.x); else if (o.z <= 7) o.tl = o.lane; }
      var d = o.tl - o.lane, s2 = (o.type === 'hunter' ? 1.8 : 5) * dt;
      o.lane = Math.abs(d) <= s2 ? o.tl : o.lane + (d > 0 ? s2 : -s2);
      if (o.done) continue;
      if (o.z <= 0.6 && z0 >= -0.6) {
        var near = Math.abs(o.lane - g.x);
        if (o.type === 'gazelle') {
          if (near < 0.7 && g.y < 1.3) {
            o.done = true; o.eaten = true; g.eaten++;
            g.hunger = Math.min(1, g.hunger + T.gain); g.eatT = 1.3; g.boost = 1.2;
            g.pops.push({ text: '+1', t: 1.2 }); g.events.push('eat');
          }
        } else if (near < (o.type === 'jeep' ? 0.8 : 0.62) && g.y < o.h) {
          o.done = true; hurt('hit'); if (g.state === 'over') return;
        }
      }
    }
    g.objs = g.objs.filter(function (o) { return o.z > -2 && !o.eaten; });
  };
  return g;
}

/* ---------------- Computerspieler (nur für Tests) ---------------- */
function bot(g) {
  if (g.state !== 'play') return;
  var best = g.lane, bs = -1e9;
  [-1, 0, 1].forEach(function (l) {
    var s = 0;
    g.objs.forEach(function (o) {
      if (o.done || o.z < -0.5 || o.z > 24) return;
      var tl = (o.type === 'hunter' || o.type === 'gazelle') ? o.tl : o.lane;
      if (Math.abs(tl - l) < 0.6) {
        var w = 1 / (0.5 + o.z / 6);
        if (o.type === 'gazelle') s += (g.hunger < 0.85 ? 30 : 4) * w;
        else if (o.h < 5) s -= 4 * w; else s -= 100 * w;
      }
    });
    s -= Math.abs(l - g.lane) * 2;
    if (s > bs) { bs = s; best = l; }
  });
  g.lane = best;
  if (g.y <= 0.001) {
    for (var i = 0; i < g.objs.length; i++) {
      var o = g.objs[i];
      if (!o.done && o.h > 0 && o.h < 5 && o.z > 0.5 && o.z < 3.2 && Math.abs(o.lane - g.x) < 0.8) { g.jump(); break; }
    }
  }
}

/* ---------------- Zeichnen ---------------- */
function geo(W, H) { return { hy: H * 0.34, pgy: H * 0.86, laneW: Math.min(W * 0.26, H * 0.3), cx: W / 2 }; }
function layout(W, H) {
  var cw = Math.min(W * 0.44, 380), ch = Math.min(H * 0.55, 420), gap = Math.min(W * 0.04, 40), y = H * 0.3;
  return [{ x: W / 2 - gap / 2 - cw, y: y, w: cw, h: ch }, { x: W / 2 + gap / 2, y: y, w: cw, h: ch }];
}
function txt(c, s, x, y, size, col, al, stroke) {
  c.font = '800 ' + Math.round(size) + 'px ui-rounded, system-ui, sans-serif';
  c.textAlign = al || 'center'; c.textBaseline = 'middle';
  if (stroke) { c.lineWidth = size * 0.14; c.strokeStyle = stroke; c.lineJoin = 'round'; c.strokeText(s, x, y); }
  c.fillStyle = col; c.fillText(s, x, y);
}
function ell(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 6.2832); c.fill(); }
function heart(c, x, y, r, col) {
  c.fillStyle = col; c.beginPath(); c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.3, x, y - r * 0.4);
  c.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r * 0.9); c.fill();
}
function rrect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

function drawCat(c, kind, x, y, S, ph) {
  var lion = kind === 'lion', body = lion ? '#d9a441' : '#e7b64e', sw = Math.sin(ph) * 0.05 * S;
  c.lineCap = 'round';
  c.strokeStyle = lion ? '#c08a2c' : '#d9a23c'; c.lineWidth = 0.07 * S;
  c.beginPath(); c.moveTo(x, y - 0.25 * S); c.quadraticCurveTo(x + 0.3 * S + sw, y - 0.5 * S, x + 0.12 * S + sw, y - 0.8 * S); c.stroke();
  ell(c, x + 0.12 * S + sw, y - 0.82 * S, 0.06 * S, 0.07 * S, lion ? '#6b3a14' : '#2a2a2a');
  ell(c, x - 0.14 * S, y - 0.05 * S + sw, 0.09 * S, 0.1 * S, body);
  ell(c, x + 0.14 * S, y - 0.05 * S - sw, 0.09 * S, 0.1 * S, body);
  ell(c, x, y - 0.3 * S, 0.3 * S, 0.26 * S, body);
  if (!lion) {
    c.fillStyle = '#3a2a10';
    [[-0.15, -0.38], [0.12, -0.4], [-0.05, -0.25], [0.18, -0.24], [-0.2, -0.22]].forEach(function (p) {
      c.beginPath(); c.arc(x + p[0] * S, y + p[1] * S, 0.035 * S, 0, 6.3); c.fill();
    });
  }
  if (lion) ell(c, x, y - 0.6 * S, 0.27 * S, 0.25 * S, '#7a4318');
  ell(c, x - 0.12 * S, y - 0.74 * S, 0.05 * S, 0.05 * S, body);
  ell(c, x + 0.12 * S, y - 0.74 * S, 0.05 * S, 0.05 * S, body);
  ell(c, x, y - 0.6 * S, 0.17 * S, 0.16 * S, body);
  if (!lion) {
    c.fillStyle = '#3a2a10';
    [[-0.07, -0.64], [0.08, -0.62], [0, -0.55]].forEach(function (p) {
      c.beginPath(); c.arc(x + p[0] * S, y + p[1] * S, 0.022 * S, 0, 6.3); c.fill();
    });
  }
}

function drawFace(c, kind, x, y, r) {
  var lion = kind === 'lion';
  if (lion) { ell(c, x, y, r * 1.25, r * 1.25, '#7a4318'); ell(c, x, y, r * 1.05, r * 1.05, '#8f5420'); }
  ell(c, x - r * 0.75, y - r * 0.8, r * 0.25, r * 0.25, lion ? '#d9a441' : '#e7b64e');
  ell(c, x + r * 0.75, y - r * 0.8, r * 0.25, r * 0.25, lion ? '#d9a441' : '#e7b64e');
  ell(c, x, y, r * 0.85, r * 0.8, lion ? '#e3b04f' : '#eebd52');
  if (!lion) {
    c.fillStyle = '#3a2a10';
    [[-0.5, -0.45], [0.5, -0.5], [-0.62, 0.1], [0.62, 0.05], [-0.25, -0.62], [0.25, -0.66], [0, -0.45]].forEach(function (p) {
      c.beginPath(); c.arc(x + p[0] * r, y + p[1] * r, r * 0.07, 0, 6.3); c.fill();
    });
  }
  ell(c, x - r * 0.3, y - r * 0.15, r * 0.12, r * 0.14, '#222'); ell(c, x + r * 0.3, y - r * 0.15, r * 0.12, r * 0.14, '#222');
  ell(c, x - r * 0.27, y - r * 0.19, r * 0.04, r * 0.04, '#fff'); ell(c, x + r * 0.33, y - r * 0.19, r * 0.04, r * 0.04, '#fff');
  ell(c, x, y + r * 0.15, r * 0.14, r * 0.1, '#c45a6a');
  c.strokeStyle = '#4a2a10'; c.lineWidth = r * 0.05; c.beginPath();
  c.moveTo(x, y + r * 0.25); c.lineTo(x, y + r * 0.38);
  c.moveTo(x - r * 0.25, y + r * 0.5); c.quadraticCurveTo(x, y + r * 0.35, x, y + r * 0.38);
  c.moveTo(x + r * 0.25, y + r * 0.5); c.quadraticCurveTo(x, y + r * 0.35, x, y + r * 0.38); c.stroke();
}

function drawObj(c, o, x, y, S, tm) {
  var t = o.t, i;
  if (o.type === 'log') {
    c.fillStyle = '#7a4a22'; rrect(c, x - 0.38 * S, y - 0.22 * S, 0.76 * S, 0.22 * S, 0.08 * S); c.fill();
    ell(c, x - 0.38 * S, y - 0.11 * S, 0.06 * S, 0.11 * S, '#d9b27a'); ell(c, x + 0.38 * S, y - 0.11 * S, 0.06 * S, 0.11 * S, '#5a3414');
  } else if (o.type === 'bush') {
    ell(c, x, y - 0.18 * S, 0.34 * S, 0.2 * S, '#4c7a2a'); ell(c, x - 0.15 * S, y - 0.25 * S, 0.2 * S, 0.17 * S, '#5d8f33');
    c.strokeStyle = '#3a3a20'; c.lineWidth = Math.max(1, 0.02 * S); c.beginPath();
    for (i = -3; i <= 3; i++) { c.moveTo(x + i * 0.09 * S, y - 0.3 * S); c.lineTo(x + i * 0.11 * S, y - 0.45 * S); } c.stroke();
  } else if (o.type === 'rock') {
    c.fillStyle = '#8a8a90'; c.beginPath(); c.moveTo(x - 0.4 * S, y); c.lineTo(x - 0.3 * S, y - 0.4 * S); c.lineTo(x - 0.05 * S, y - 0.6 * S);
    c.lineTo(x + 0.25 * S, y - 0.45 * S); c.lineTo(x + 0.4 * S, y); c.closePath(); c.fill();
    c.fillStyle = '#a5a5ab'; c.beginPath(); c.moveTo(x - 0.3 * S, y - 0.4 * S); c.lineTo(x - 0.05 * S, y - 0.6 * S); c.lineTo(x, y - 0.2 * S); c.closePath(); c.fill();
  } else if (o.type === 'gazelle') {
    var bob = -Math.abs(Math.sin(t * 12)) * 0.06 * S, sw = Math.sin(t * 12) * 0.05 * S;
    c.strokeStyle = '#8a5a2a'; c.lineWidth = 0.04 * S; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 0.07 * S, y - 0.2 * S + bob); c.lineTo(x - 0.1 * S, y + sw); c.moveTo(x + 0.07 * S, y - 0.2 * S + bob); c.lineTo(x + 0.1 * S, y - sw); c.stroke();
    ell(c, x, y - 0.3 * S + bob, 0.18 * S, 0.14 * S, '#c98a4b'); ell(c, x, y - 0.27 * S + bob, 0.09 * S, 0.07 * S, '#fff4e0');
    ell(c, x, y - 0.5 * S + bob, 0.06 * S, 0.06 * S, '#b57a3c');
    c.strokeStyle = '#3a2a18'; c.lineWidth = 0.025 * S; c.beginPath();
    c.moveTo(x - 0.04 * S, y - 0.54 * S + bob); c.lineTo(x - 0.09 * S, y - 0.7 * S + bob); c.moveTo(x + 0.04 * S, y - 0.54 * S + bob); c.lineTo(x + 0.09 * S, y - 0.7 * S + bob); c.stroke();
  } else if (o.type === 'hunter') {
    var sw2 = Math.sin(t * 8) * 0.04 * S;
    c.strokeStyle = '#5a4a30'; c.lineWidth = 0.06 * S; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 0.07 * S, y - 0.3 * S); c.lineTo(x - 0.08 * S, y + sw2); c.moveTo(x + 0.07 * S, y - 0.3 * S); c.lineTo(x + 0.08 * S, y - sw2); c.stroke();
    c.fillStyle = '#e8741c'; rrect(c, x - 0.14 * S, y - 0.62 * S, 0.28 * S, 0.34 * S, 0.05 * S); c.fill();
    ell(c, x, y - 0.72 * S, 0.09 * S, 0.09 * S, '#f0c9a0');
    ell(c, x, y - 0.8 * S, 0.17 * S, 0.04 * S, '#8a7340'); ell(c, x, y - 0.83 * S, 0.09 * S, 0.06 * S, '#8a7340');
    c.strokeStyle = '#444'; c.lineWidth = 0.02 * S; c.beginPath(); c.moveTo(x + 0.22 * S, y); c.lineTo(x + 0.22 * S, y - 0.85 * S); c.stroke();
    c.strokeStyle = '#999'; c.beginPath(); c.arc(x + 0.22 * S, y - 0.85 * S, 0.14 * S, 0, 6.3); c.stroke();
    if (o.z > 7 && o.z < 45) {
      c.fillStyle = (Math.floor(tm * 4) % 2) ? '#e22' : '#ff8';
      c.beginPath(); c.moveTo(x, y - 1.25 * S); c.lineTo(x - 0.12 * S, y - 1.0 * S); c.lineTo(x + 0.12 * S, y - 1.0 * S); c.closePath(); c.fill();
      txt(c, '!', x, y - 1.1 * S, 0.14 * S, '#000');
    }
  } else if (o.type === 'jeep') {
    c.fillStyle = '#222'; c.fillRect(x - 0.4 * S, y - 0.12 * S, 0.14 * S, 0.12 * S); c.fillRect(x + 0.26 * S, y - 0.12 * S, 0.14 * S, 0.12 * S);
    c.fillStyle = '#4d6b3a'; rrect(c, x - 0.42 * S, y - 0.42 * S, 0.84 * S, 0.32 * S, 0.05 * S); c.fill();
    c.fillStyle = '#5d7d48'; rrect(c, x - 0.32 * S, y - 0.7 * S, 0.64 * S, 0.3 * S, 0.06 * S); c.fill();
    c.fillStyle = '#9bd0e8'; rrect(c, x - 0.26 * S, y - 0.65 * S, 0.52 * S, 0.2 * S, 0.04 * S); c.fill();
    ell(c, x - 0.08 * S, y - 0.57 * S, 0.05 * S, 0.05 * S, '#f0c9a0'); ell(c, x + 0.08 * S, y - 0.57 * S, 0.05 * S, 0.05 * S, '#f0c9a0');
    ell(c, x - 0.3 * S, y - 0.3 * S, 0.06 * S, 0.05 * S, '#ffe85a'); ell(c, x + 0.3 * S, y - 0.3 * S, 0.06 * S, 0.05 * S, '#ffe85a');
  }
}

function drawTree(c, x, y, S) {
  c.fillStyle = '#6b4a2a'; c.fillRect(x - 0.05 * S, y - 1.2 * S, 0.1 * S, 1.2 * S);
  ell(c, x, y - 1.3 * S, 0.7 * S, 0.22 * S, '#6f9a3a'); ell(c, x - 0.2 * S, y - 1.4 * S, 0.45 * S, 0.17 * S, '#7fae45');
}

function draw(c, g, W, H, tm) {
  var G = geo(W, H), hy = G.hy, pgy = G.pgy, laneW = G.laneW, cx = G.cx;
  var dist = g.state === 'menu' ? tm * 6 : (g.dist || 0);
  var shx = g.shake > 0 ? (Math.sin(tm * 90) * g.shake * 8) : 0;
  c.save(); c.translate(shx, 0);
  function sc(z) { return F / (z + F); }
  function gy(z) { return hy + (pgy - hy) * sc(z); }
  var gr = c.createLinearGradient(0, 0, 0, hy);
  gr.addColorStop(0, '#6fbfe9'); gr.addColorStop(1, '#ffe3a8');
  c.fillStyle = gr; c.fillRect(-20, 0, W + 40, hy + 2);
  ell(c, W * 0.78, hy * 0.55, H * 0.06, H * 0.06, '#fff3b0');
  c.globalAlpha = 0.25; ell(c, W * 0.78, hy * 0.55, H * 0.1, H * 0.1, '#fff3b0'); c.globalAlpha = 1;
  [['#9bb26b', 0.012], ['#86a05a', 0.02]].forEach(function (h, k) {
    c.fillStyle = h[0]; c.beginPath(); c.moveTo(-20, hy);
    for (var xx = -20; xx <= W + 20; xx += 20) c.lineTo(xx, hy - H * h[1] * (2 + Math.sin(xx * 0.01 * (k + 1) + k * 2 + dist * 0.002)));
    c.lineTo(W + 20, hy); c.closePath(); c.fill();
  });
  c.fillStyle = '#c4b050'; c.fillRect(-20, hy, W + 40, H - hy + 2);
  var n0 = Math.floor(dist / 3), off = dist - n0 * 3, k;
  for (k = 26; k >= -1; k--) {
    var zf = k * 3 - off + 3, zn = k * 3 - off;
    if (zn < -F + 0.5) continue;
    var yf = gy(zf), yn = gy(zn), ev = ((n0 + k) % 2 + 2) % 2 === 0;
    c.fillStyle = ev ? '#c9b658' : '#bfac4d'; c.fillRect(-20, yf, W + 40, yn - yf + 1);
    var sf = sc(zf), sn = sc(zn);
    c.fillStyle = ev ? '#b98b4e' : '#b2834a';
    c.beginPath(); c.moveTo(cx - 1.55 * laneW * sf, yf); c.lineTo(cx + 1.55 * laneW * sf, yf);
    c.lineTo(cx + 1.55 * laneW * sn, yn + 1); c.lineTo(cx - 1.55 * laneW * sn, yn + 1); c.closePath(); c.fill();
    if (ev) {
      c.fillStyle = 'rgba(255,255,255,0.18)';
      [-0.5, 0.5].forEach(function (l) {
        c.beginPath(); c.moveTo(cx + l * laneW * sf - 0.015 * laneW * sf, yf); c.lineTo(cx + l * laneW * sf + 0.015 * laneW * sf, yf);
        c.lineTo(cx + l * laneW * sn + 0.015 * laneW * sn, yn); c.lineTo(cx + l * laneW * sn - 0.015 * laneW * sn, yn); c.fill();
      });
    }
  }
  var list = [], i;
  for (i = 0; i < 14; i++) {
    (function (i) {
      var zi = (((i * 6 - dist) % 84) + 84) % 84 - 2, side = i % 2 ? 1 : -1, lp = side * (2.0 + ((i * 37) % 5) * 0.35);
      list.push({ z: zi, fn: function () { var s = sc(zi); drawTree(c, cx + lp * laneW * s, gy(zi), laneW * s); } });
    })(i);
  }
  (g.objs || []).forEach(function (o) {
    if (o.z < -2) return;
    list.push({ z: o.z, fn: function () { var s = sc(o.z); drawObj(c, o, cx + o.lane * laneW * s, gy(o.z), laneW * s, tm); } });
  });
  if (g.state !== 'menu' && g.kind) {
    list.push({ z: 0, fn: function () {
      var px = cx + g.x * laneW, py = pgy;
      ell(c, px, py, 0.3 * laneW * (1 - Math.min(0.5, g.y * 0.15)), 0.07 * laneW, 'rgba(0,0,0,0.3)');
      if (g.inv > 0 && Math.floor(tm * 12) % 2) return;
      drawCat(c, g.kind, px, py - g.y * laneW * 0.28, laneW, g.y > 0 ? 0 : tm * 14);
    } });
  }
  list.sort(function (a, b) { return b.z - a.z; });
  for (i = 0; i < list.length; i++) list[i].fn();
  c.restore();

  if (g.state === 'menu') { drawMenu(c, g, W, H, tm); return; }

  if (g.eatT > 0) {
    var bx = clamp(cx + g.x * laneW, 140, W - 140), by = pgy - laneW * 1.25;
    c.fillStyle = '#fff'; c.strokeStyle = '#333'; c.lineWidth = 3; rrect(c, bx - 135, by - 20, 270, 40, 12); c.fill(); c.stroke();
    txt(c, 'Mjam mjam mjam! Lecker!', bx, by, 17, '#b3421c');
  }
  g.pops.forEach(function (p) { txt(c, p.text, cx + g.x * laneW, pgy - laneW * (1.5 + (1.2 - p.t)), 30, '#fff35a', 'center', '#7a4a00'); });
  if (g.waveRows > 0 && Math.floor(tm * 4) % 2) { c.strokeStyle = 'rgba(255,0,0,0.5)'; c.lineWidth = 8; c.strokeRect(0, 0, W, H); }

  var fs = Math.max(14, H * 0.04), m = fs * 0.5, hi;
  for (hi = 0; hi < g.maxLives; hi++) heart(c, m + fs * 0.6 + hi * fs * 1.3, m + fs * 0.7, fs * 0.5, hi < g.lives ? '#e5303c' : 'rgba(0,0,0,0.3)');
  var bw = fs * 6, bh = fs * 0.7, by2 = m + fs * 1.7;
  c.fillStyle = 'rgba(0,0,0,0.35)'; rrect(c, m, by2, bw, bh, bh / 2); c.fill();
  var low = g.hunger < 0.25, hc = low && Math.floor(tm * 5) % 2 ? '#ff2a2a' : '#e8741c';
  c.fillStyle = hc; rrect(c, m, by2, Math.max(bh, bw * g.hunger), bh, bh / 2); c.fill();
  txt(c, 'Hunger', m + bw + fs * 0.4, by2 + bh / 2, fs * 0.7, '#fff', 'left', '#0006');
  txt(c, '🦌 ' + g.eaten + ' / ' + ZIEL, W - m, m + fs * 0.7, fs, '#fff', 'right', '#0008');
  if (g.banner) txt(c, g.banner.text, W / 2, H * 0.2, Math.min(fs * 1.3, W / 18), '#fff', 'center', '#a02020');
}

function drawMenu(c, g, W, H, tm) {
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 0, W, H);
  txt(c, 'Raubkatzen-Lauf', W / 2, H * 0.1, Math.min(H * 0.075, W / 9), '#fff', 'center', '#7a3a10');
  txt(c, 'Wähle dein Tier', W / 2, H * 0.2, Math.min(H * 0.045, W / 18), '#fff', 'center', '#0006');
  var L = layout(W, H), names = ['Löwe', 'Leopard'], kinds = ['lion', 'leopard'];
  var info = [['Stark: 4 Herzen', 'Wird schneller satt'], ['Flink: 3 Herzen', 'Springt höher', 'Wechselt schnell']];
  L.forEach(function (r, i) {
    var sel = g.choice === i;
    c.fillStyle = sel ? 'rgba(255,248,220,0.95)' : 'rgba(255,255,255,0.55)'; rrect(c, r.x, r.y, r.w, r.h, 20); c.fill();
    if (sel) { c.strokeStyle = '#e8741c'; c.lineWidth = 5; c.stroke(); }
    var fr = Math.min(r.w, r.h) * 0.22 * (sel ? 1 + Math.sin(tm * 5) * 0.03 : 1);
    drawFace(c, kinds[i], r.x + r.w / 2, r.y + r.h * 0.3, fr);
    txt(c, names[i], r.x + r.w / 2, r.y + r.h * 0.62, r.h * 0.1, '#5a3414');
    info[i].forEach(function (s, kk) { txt(c, s, r.x + r.w / 2, r.y + r.h * (0.74 + kk * 0.09), r.h * 0.055, '#5a3414'); });
  });
  txt(c, 'Tippe ein Tier an, um zu starten', W / 2, H * 0.92, Math.min(H * 0.04, W / 22), '#fff', 'center', '#0008');
}

/* ---------------- Minispiel für die Arcade ---------------- */
function raubkatze(c, o, opt) {
  var game = createGame({ seed: opt && opt.seed }), ptr = null, tm = 0, W = 400, H = 500;
  var klang = { jump: [400, 650], eat: [200, 300, 200, 300], hit: [220, 120], starve: [220, 120], alarm: [600, 800, 600], start: [400, 700] };
  function wisch(x, y) {
    if (!ptr || ptr.used || game.state !== 'play') return;
    var dx = x - ptr.x, dy = y - ptr.y;
    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) { ptr.used = true; if (dx < 0) game.left(); else game.right(); }
    else if (dy < -35) { ptr.used = true; game.jump(); }
  }
  return {
    ziel: 'Friss ' + ZIEL + ' Gazellen! Wische zur Seite, tippe zum Springen.',
    unten: function (x, y) { ptr = { x: x, y: y, used: false }; },
    bewegt: wisch,
    hoch: function (x, y) {
      if (!ptr) return; var p = ptr; ptr = null; if (p.used) return;
      if (game.state === 'menu') {
        layout(W, H).forEach(function (r, i) { if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { game.choose(i); game.confirm(); } });
      } else game.jump();
    },
    taste: function (k) {
      if (k === 'ArrowLeft' || k === 'a') game.left(); else if (k === 'ArrowRight' || k === 'd') game.right();
      else if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'Enter') game.jump();
      else if (game.state === 'menu' && (k === '1' || k === '2')) { game.choose(+k - 1); game.confirm(); }
    },
    stand: function () { return game.eaten || 0; },
    anzeige: function () { return game.state === 'menu' ? 'Wähle dein Tier' : (game.eaten >= ZIEL ? game.eaten + ' · Ziel geschafft! 🎉' : game.eaten + ' von ' + ZIEL + ' Gazellen'); },
    vorbei: function () { return game.state === 'over' || (game.state === 'play' && game.eaten >= ZIEL); },
    gewonnen: function () { return game.eaten >= ZIEL; },
    lage: function () { return game; },
    bild: function (dt) {
      tm += dt; game.update(dt);
      while (game.events.length) { var e = game.events.shift(); if (klang[e] && o && o.ton) o.ton(klang[e], 0.08); }
      draw(c, game, W, H, tm);
    }
  };
}

var API = { createGame: createGame, bot: bot, draw: draw, layout: layout, TYPES: TYPES, raubkatze: raubkatze, ZIEL: ZIEL };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (root.Spiele) root.Spiele.raubkatze = raubkatze;
})(globalThis);
