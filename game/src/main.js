// main.js — boot + game loop + state ronde EMBER & FROST.
// Alur: menu → intro (ROUND N) → fight (timer 60 dtk) → roundEnd → matchEnd.
// Best-of-3: pertama menang 2 ronde. KO = slow-mo singkat + banner, lalu ronde
// berikut atau layar WINNER. Mode ?shot=N membekukan adegan untuk screenshot.

import { Input, P1_KEYS, P2_KEYS } from './input.js';
import { FIGHTERS, VARIANTS, createFighter } from './fighters.js';
import { updateFighter, updateProjectiles, updateSparks, bufferAttack, GROUND_Y, ROUND_SECONDS } from './combat.js';
import { drawGame } from './render.js';
import { Sfx } from './audio.js';
import { setupShot } from './shots.js';

// RNG seeded (mulberry32): partikel + getar deterministik — dua run game yang
// sama menghasilkan gambar yang sama. Seed tetap 1337 untuk mode shot.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(window.location.search);
const shotNum = Number(params.get('shot') || 0);
// Default = pemenang tangga duel (GLACIER, B): langit dingin membuat Ember +
// kilat benturan jauh lebih terbaca di thumbnail 768x480; ?variant=A = MAGMA.
const variantId = params.get('variant') === 'A' ? 'A' : 'B';
const variant = VARIANTS[variantId];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = new Input();
input.attach(canvas);
const sfx = new Sfx();

const game = {
  variant,
  mode: 'menu', // menu | intro | fight | roundEnd | matchEnd | paused
  fighters: [
    createFighter(FIGHTERS.ember, 480, 1),
    createFighter(FIGHTERS.frost, 800, -1),
  ],
  round: 1,
  timerFrames: ROUND_SECONDS * 60,
  time: 0,
  hitstop: 0,
  slowmo: 0,
  slowmoT: 0,
  shake: 0,
  zoom: 1,
  banner: null,
  bannerT: 0,
  projectiles: [],
  sparks: [],
  ambient: [],
  rng: mulberry32(20261129),
  sfx: (name) => sfx.play(name),
  onKO: (loser, winner) => onKO(loser, winner),
  prevMode: 'menu',
};

window.__emberFrost = { game, variantId }; // pegangan playtest (bukan network)

// Partikel ambient: bara naik / salju turun, posisi dari RNG seeded.
function seedAmbient() {
  game.ambient = [];
  const rng = mulberry32(777);
  for (let i = 0; i < 46; i++) {
    game.ambient.push({
      x: rng() * 1280, y: rng() * 620,
      r: 1 + rng() * 2.5, a: 0.25 + rng() * 0.5,
      vy: variant.stage === 'magma' ? -(0.3 + rng() * 0.7) : 0.3 + rng() * 0.6,
      vx: (rng() - 0.5) * 0.4,
    });
  }
}
seedAmbient();

function resetPositions() {
  const [f1, f2] = game.fighters;
  for (const [f, x, face] of [[f1, 480, 1], [f2, 800, -1]]) {
    f.x = x; f.y = 0; f.vx = 0; f.vy = 0; f.facing = face;
    f.hp = 100; f.state = 'idle'; f.stateT = 0; f.attack = null;
    f.blocking = false; f.blockstun = 0; f.shieldT = 0; f.chillT = 0;
    f.onGround = true; f.koFall = 0; f.buffer = null;
  }
  game.projectiles = [];
  game.sparks = [];
  game.timerFrames = ROUND_SECONDS * 60;
  game.hitstop = 0;
  game.slowmo = 0;
  game.shake = 0;
  game.zoom = 1;
}

function startRound(n) {
  game.round = n;
  resetPositions();
  game.mode = 'intro';
  game.banner = { text: `ROUND ${n}`, sub: '', color: '#ffd23e', size: 84, y: 320, life: 70 };
  game.bannerT = 0;
  sfx.play('round');
}

function startMatch() {
  game.fighters[0].rounds = 0;
  game.fighters[1].rounds = 0;
  startRound(1);
}

function onKO(loser, winner) {
  loser.state = 'ko';
  loser.stateT = 0;
  game.slowmo = 1;
  game.slowmoT = 0;
  game.banner = { text: 'K.O.!', sub: '', color: '#ff2e2e', size: 110, y: 320, life: 90 };
  game.bannerT = 0;
  sfx.play('ko');
  winner.rounds++;
  winner.state = 'win';
  game.mode = 'roundEnd';
  game.endT = 0;
  // Zoom KO (varian B): kamera mendekat ke pemenang.
  game.zoomTarget = 1 + variant.zoomPunch;
}

function endRoundByTime() {
  const [f1, f2] = game.fighters;
  let winner = null;
  if (f1.hp > f2.hp) winner = f1;
  else if (f2.hp > f1.hp) winner = f2;
  game.banner = {
    text: 'TIME UP', sub: winner ? `${winner.def.name} takes the round` : 'Draw — no point',
    color: '#ffd23e', size: 84, y: 320, life: 110,
  };
  game.bannerT = 0;
  if (winner) {
    winner.rounds++;
    winner.state = 'win';
  }
  game.mode = 'roundEnd';
  game.endT = 0;
  game.zoomTarget = 1;
}

function update(dt) {
  game.time++;
  // Ambient bergerak pelan apa pun modenya.
  for (const p of game.ambient) {
    p.y += p.vy; p.x += p.vx;
    if (p.y < -10) { p.y = 630; p.x = game.rng() * 1280; }
    if (p.y > 640) { p.y = 0; p.x = game.rng() * 1280; }
  }
  if (game.banner) {
    game.bannerT++;
    if (game.banner.life !== 999) game.banner.life--;
    if (game.banner.life <= 0) game.banner = null;
  }
  if (game.shake > 0) game.shake *= 0.85;
  if (game.shake < 0.3) game.shake = 0;
  if (game.flash && game.flash.life !== 999) {
    game.flash.life--;
    if (game.flash.life <= 0) game.flash = null;
  }
  if (game.zoomTarget && Math.abs(game.zoom - game.zoomTarget) > 0.005) {
    game.zoom += (game.zoomTarget - game.zoom) * 0.08;
  }

  if (game.mode === 'menu') {
    if (input.startPressed) { sfx.play('select'); startMatch(); }
    return;
  }
  if (input.pausePressed) {
    if (game.mode === 'paused') { game.mode = game.prevMode; }
    else if (game.mode === 'fight' || game.mode === 'intro') {
      game.prevMode = game.mode;
      game.mode = 'paused';
    }
    return;
  }
  if (game.mode === 'paused') return;

  if (game.mode === 'intro') {
    // bannerT berhenti di 70 begitu banner habis (life 70) — pakai >=, bukan >.
    if (game.bannerT >= 70) {
      game.mode = 'fight';
      game.banner = { text: 'FIGHT!', sub: '', color: '#ffffff', size: 96, y: 320, life: 45 };
      game.bannerT = 0;
    }
    return;
  }

  if (game.mode === 'roundEnd') {
    game.endT++;
    updateSparks(game);
    // Slow-mo singkat sesudah KO, lalu putuskan ronde berikut.
    if (game.slowmo) {
      game.slowmoT++;
      if (game.slowmoT > 50) game.slowmo = 0;
    }
    if (game.endT > 130) {
      const [f1, f2] = game.fighters;
      game.zoomTarget = 1;
      game.zoom = 1;
      if (f1.rounds >= 2 || f2.rounds >= 2) {
        const champ = f1.rounds >= 2 ? f1 : f2;
        game.mode = 'matchEnd';
        game.banner = {
          text: `${champ.def.name} WINS`, sub: 'Best of 3 — tekan Enter untuk rematch',
          color: '#ffd23e', size: 84, y: 320, life: 999,
        };
        game.bannerT = 0;
      } else {
        startRound(game.round + 1);
      }
    }
    return;
  }

  if (game.mode === 'matchEnd') {
    if (input.startPressed) { sfx.play('select'); startMatch(); }
    return;
  }

  // mode === 'fight'
  if (game.hitstop > 0) {
    game.hitstop--;
    updateSparks(game);
    return; // hitstop: dunia membeku, spark tetap memudar
  }
  // Timer.
  if (game.timerFrames > 0) {
    game.timerFrames--;
    if (game.timerFrames === 0) { endRoundByTime(); return; }
  }

  const [f1, f2] = game.fighters;
  const i1 = input.intent(P1_KEYS, f1.facing === 1 ? 1 : -1);
  const i2 = input.intent(P2_KEYS, f2.facing === 1 ? 1 : -1);
  // Buffer serangan yang ditekan saat petarung sibuk.
  if ((i1.light || i1.heavy || i1.special) && f1.state === 'attack') bufferAttack(f1, i1.light || i1.heavy || i1.special);
  if ((i2.light || i2.heavy || i2.special) && f2.state === 'attack') bufferAttack(f2, i2.light || i2.heavy || i2.special);
  if (f1.attack && !f1.attack.hasHit && f1.attack.phase === 'startup' && f1.attack.t === 1) sfx.play('swing');
  if (f2.attack && !f2.attack.hasHit && f2.attack.phase === 'startup' && f2.attack.t === 1) sfx.play('swing');
  updateFighter(f1, f2, i1, game);
  updateFighter(f2, f1, i2, game);
  updateProjectiles(game);
  updateSparks(game);
}

// Loop: langkah logika tetap 60 fps, render tiap frame.
let last = performance.now();
let acc = 0;
let shotFrames = 0;
function frame(now) {
  const dt = Math.min(100, now - last);
  last = now;
  if (shotNum >= 1 && shotNum <= 4) {
    // Mode shot: adegan beku, gambar 2 frame identik, lalu tandai siap.
    if (shotFrames === 0) {
      game.rng = mulberry32(1337 + shotNum);
      setupShot(game, shotNum);
    }
    shotFrames++;
    game.rng = mulberry32(1337 + shotNum); // render deterministik tiap frame
    drawGame(ctx, game);
    if (shotFrames === 2) window.__shotReady = true;
  } else {
    acc += dt;
    let guard = 0;
    while (acc >= 1000 / 60 && guard < 10) {
      // Slow-mo KO: langkah logika tiap 2 frame.
      if (!(game.slowmo && (game.time % 2 === 1))) update(1000 / 60);
      else game.time++;
      acc -= 1000 / 60;
      guard++;
    }
    drawGame(ctx, game);
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
void GROUND_Y;
