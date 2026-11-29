// shots.js — mode ?shot=N: adegan deterministik untuk screenshot juri.
// Tiap shot menyusun satu momen pertandingan dari angka tetap (bukan hasil main
// acak): posisi, nyawa, pose serangan, spark — lalu main.js membekukan update dan
// menandai window.__shotReady = true begitu adegan tergambar.
// 1 cover — tengah clash + health penuh + spark besar.
// 2 special — fireball Ember sedang melayang, Frost memasang shield.
// 3 block — Frost menahan tebasan berat, HP rendah.
// 4 ko — Frost KO terbaring, banner EMBER WINS.

import { GROUND_Y } from './combat.js';
import { sparkAt } from './combat.js';
import { FIGHTERS } from './fighters.js';

function resetFighter(f, x, facing, hp) {
  f.x = x;
  f.y = 0; f.vx = 0; f.vy = 0;
  f.facing = facing;
  f.hp = hp;
  f.state = 'idle';
  f.stateT = 0;
  f.attack = null;
  f.blocking = false;
  f.blockstun = 0;
  f.shieldT = 0;
  f.chillT = 0;
  f.onGround = true;
  f.koFall = 0;
  f.buffer = null;
}

function poseAttack(f, key) {
  const move = f.def.moves[key];
  f.attack = { move, key, phase: 'active', t: move.startup + 1, hasHit: true };
  f.state = 'attack';
  f.stateT = 0;
}

export function setupShot(g, n) {
  const [f1, f2] = g.fighters;
  g.mode = 'fight';
  g.hitstop = 0;
  g.slowmo = 0;
  g.shake = 0;
  g.zoom = 1;
  g.projectiles = [];
  g.sparks = [];
  g.banner = null;
  g.round = n === 4 ? 2 : 1;

  if (n === 1) {
    // COVER: dua pedang beradu di tengah, spark besar, health penuh.
    resetFighter(f1, 560, 1, 100);
    resetFighter(f2, 720, -1, 100);
    poseAttack(f1, 'light');
    poseAttack(f2, 'light');
    g.timerFrames = 58 * 60;
    g.sparks.push(sparkAt(640, GROUND_Y - 135, '#ffd23e', 22, g.rng));
    g.sparks.push(sparkAt(640, GROUND_Y - 135, '#ff7a1a', 14, g.rng));
    g.flash = { x: 640, y: GROUND_Y - 135, r: 64, color: '#ffd23e', life: 999 };
    g.banner = { text: 'ROUND 1', sub: 'FIGHT!', color: '#ffd23e', size: 72, y: 300, life: 999 };
  } else if (n === 2) {
    // SPECIAL: fireball Ember melayang, Frost Shield menyala.
    resetFighter(f1, 430, 1, 88);
    resetFighter(f2, 860, -1, 92);
    poseAttack(f1, 'special');
    f2.shieldT = 60;
    f2.state = 'idle';
    g.timerFrames = 41 * 60;
    g.projectiles.push({
      // Di kanan-bawah matahari (640,470) supaya tidak tenggelam di cakramnya.
      x: 730, y: GROUND_Y - 108, vx: 9, owner: f1,
      damage: 9, knockback: 7, hitstop: 5, kind: 'fireball', life: 90, color: '#ff7a1a',
    });
    g.sparks.push(sparkAt(730, GROUND_Y - 108, '#ff9a3c', 8, g.rng));
    g.banner = { text: 'FIREBALL!', sub: 'Ember — jurus khas', color: '#ff7a1a', size: 60, y: 260, life: 999 };
  } else if (n === 3) {
    // BLOCK: Frost menahan Flame Cleave, HP 22 — tensi akhir ronde.
    resetFighter(f1, 590, 1, 74);
    resetFighter(f2, 720, -1, 22);
    poseAttack(f1, 'heavy');
    f2.state = 'block';
    f2.blocking = true;
    g.timerFrames = 23 * 60;
    g.sparks.push(sparkAt(700, GROUND_Y - 120, '#ffe9c4', 12, g.rng));
    g.banner = { text: 'BLOCK!', sub: 'Frost menahan — HP 22', color: '#bfe8ff', size: 60, y: 260, life: 999 };
  } else {
    // KO: Frost terbaring, Ember berdiri menang.
    resetFighter(f1, 560, 1, 61);
    resetFighter(f2, 760, -1, 0);
    f1.state = 'win';
    f2.state = 'ko';
    f2.koFall = 1;
    f1.rounds = 1;
    g.timerFrames = 12 * 60;
    g.sparks.push(sparkAt(760, GROUND_Y - 60, '#ffd23e', 18, g.rng));
    g.banner = { text: 'EMBER WINS', sub: 'K.O. — ROUND 2', color: '#ffd23e', size: 84, y: 300, life: 999 };
  }
  // Judul kit tidak dipakai; nama game sudah di HUD.
  void FIGHTERS;
}
