// combat.js — hitbox, hitstop, block, knockback, KO, proyektil.
// Semua angka datang dari fighters.js; file ini hanya menjalankan aturannya.
// Hitstop: saat pukulan kena, kedua petarung membeku 3–6 frame — rasa "kena" itu.
// Block: tahan S / panah bawah sambil menghadap lawan — damage jadi chip 1.
// KO: nyawa 0 → slow-mo singkat → ronde berakhir.

import { moveOf } from './fighters.js';
import { BUFFER_FRAMES } from './input.js';

export const GRAVITY = 0.85;
export const GROUND_Y = 648; // garis tanah di canvas 1280x800
export const ARENA_LEFT = 70;
export const ARENA_RIGHT = 1210;
export const ROUND_SECONDS = 60;

// Kotak tubuh petarung (dipakai hitbox serangan + tabrakan proyektil).
export function bodyBox(f) {
  const w = f.def.width;
  const h = f.state === 'ko' ? 60 : f.def.height;
  return { x: f.x - w / 2, y: GROUND_Y - h, w, h };
}

// Kotak serangan aktif: di depan petarung sejauh reach jurus.
function attackBox(f, move) {
  const reach = move.reach;
  const w = reach;
  const h = 90;
  const x = f.facing === 1 ? f.x + f.def.width / 2 - 10 : f.x - f.def.width / 2 + 10 - w;
  return { x, y: GROUND_Y - 150, w, h };
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function startAttack(f, key, variant) {
  const move = moveOf(f, key, variant);
  f.attack = { move, key, phase: 'startup', t: 0, hasHit: false };
  f.state = 'attack';
  f.stateT = 0;
  f.vx = 0;
}

function finishAttack(f) {
  f.attack = null;
  f.state = 'idle';
  f.stateT = 0;
}

// Satu pukulan mendarat ke lawan: block / shield / damage + hitstop + knockback.
export function applyHit(att, def, move, g) {
  const defBlocking = def.blocking && def.onGround && def.state !== 'ko' &&
    Math.sign(def.facing) === -Math.sign(att.facing);
  if (def.shieldT > 0) {
    // Frost Shield: damage nol, penyerang kena dingin (gerak melambat).
    att.chillT = 30;
    g.sparks.push(sparkAt((att.x + def.x) / 2, GROUND_Y - 120, '#9fdcff', 14, g.rng));
    g.sfx?.('block');
    g.hitstop = Math.max(g.hitstop, 3);
    return 'shield';
  }
  if (defBlocking) {
    def.hp = Math.max(1, def.hp - 1); // chip damage — block tidak gratis penuh
    def.blockstun = 10;
    def.vx = -att.facing * 3;
    g.sparks.push(sparkAt(att.facing === 1 ? def.x - 30 : def.x + 30, GROUND_Y - 120, '#ffe9c4', 10, g.rng));
    g.sfx?.('block');
    g.hitstop = Math.max(g.hitstop, 3);
    return 'block';
  }
  def.hp = Math.max(0, def.hp - move.damage);
  def.state = 'hit';
  def.stateT = 0;
  def.vx = att.facing * move.knockback;
  def.vy = move.knockback >= 9 ? -4 : 0; // pukulan berat melambungkan sedikit
  def.onGround = def.vy !== 0 ? false : def.onGround;
  g.hitstop = Math.max(g.hitstop, move.hitstop + g.variant.hitstopBonus);
  g.shake = Math.max(g.shake, g.variant.shake);
  g.flash = { x: (att.x + def.x) / 2, y: GROUND_Y - 130, r: 52, color: '#ffd23e', life: 8 };
  g.sparks.push(sparkAt((att.x + def.x) / 2, GROUND_Y - 130, '#ffd23e', 18, g.rng));
  g.sparks.push(sparkAt((att.x + def.x) / 2, GROUND_Y - 130, att.def.colors.glow, 10, g.rng));
  g.sfx?.('hit');
  if (def.hp <= 0) return 'ko';
  return 'hit';
}

export function sparkAt(x, y, color, n, rng) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const sp = 2 + rng() * 7;
    parts.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2,
      life: 14 + Math.floor(rng() * 10), maxLife: 24, color,
      size: 2 + rng() * 3,
    });
  }
  return { parts, life: 24 };
}

// Langkah satu petarung per frame. `intent` dari input.js, `foe` lawan.
export function updateFighter(f, foe, intent, g) {
  if (f.state === 'ko') {
    f.koFall = Math.min(1, f.koFall + 0.06);
    return;
  }
  if (f.shieldT > 0) f.shieldT--;
  if (f.chillT > 0) f.chillT--;
  if (f.blockstun > 0) {
    f.blockstun--;
    f.state = 'block';
    applyPhysics(f);
    return; // blockstun: tidak bisa bergerak / menyerang
  }

  const speedMul = f.chillT > 0 ? 0.55 : 1; // dingin memperlambat
  const speed = f.def.walkSpeed * speedMul;

  // Serangan berjalan: startup → active (cek hitbox sekali) → recovery.
  if (f.state === 'attack' && f.attack) {
    const at = f.attack;
    at.t++;
    // Pukulan ditekan di tengah serangan: simpan ke buffer, keluar saat bebas.
    const queuedMid = intent.light || intent.heavy || intent.special;
    if (queuedMid) bufferAttack(f, queuedMid);
    const m = at.move;
    if (at.t <= m.startup) {
      at.phase = 'startup';
      // Langkah kecil ke depan saat startup jurus berat / spesial.
      if (at.key === 'heavy') f.x += f.facing * 1.2;
    } else if (at.t <= m.startup + m.active) {
      at.phase = 'active';
      if (!at.hasHit) {
        if (m.kind === 'projectile') {
          // Fireball lahir di ujung pedang saat frame aktif.
          g.projectiles.push({
            x: f.x + f.facing * 60, y: GROUND_Y - 130,
            vx: f.facing * (m.speed ?? 10), owner: f,
            damage: m.damage, knockback: m.knockback, hitstop: m.hitstop,
            kind: 'fireball', life: 90, color: '#ff7a1a',
          });
          g.sfx?.('fire');
          at.hasHit = true;
        } else if (m.kind === 'shield') {
          f.shieldT = m.shieldFrames ?? 90;
          g.sfx?.('shield');
          g.sparks.push(sparkAt(f.x, GROUND_Y - 120, '#9fdcff', 16, g.rng));
          at.hasHit = true;
        } else if (overlap(attackBox(f, m), bodyBox(foe))) {
          at.hasHit = true;
          const res = applyHit(f, foe, m, g);
          if (res === 'ko') g.onKO?.(foe, f);
        }
      }
    } else if (at.t <= m.startup + m.active + m.recovery) {
      at.phase = 'recovery';
    } else {
      finishAttack(f);
    }
    applyPhysics(f);
    return;
  }

  // Petarung bebas: baca input.
  if (f.state === 'hit') {
    f.stateT++;
    if (f.stateT > 14) { f.state = 'idle'; f.stateT = 0; }
    applyPhysics(f);
    return;
  }

  // Buffer: pukulan yang ditekan saat sibuk keluar sekarang.
  if (f.buffer) {
    f.buffer.ttl--;
    if (f.buffer.ttl <= 0) f.buffer = null;
  }
  const queued = intent.light || intent.heavy || intent.special;
  if (queued && f.onGround) {
    startAttack(f, queued, g.variant);
    applyPhysics(f);
    return;
  }
  if (f.buffer && f.onGround) {
    startAttack(f, f.buffer.move, g.variant);
    f.buffer = null;
    applyPhysics(f);
    return;
  }

  if (intent.block && f.onGround) {
    f.state = 'block';
    f.blocking = true;
    f.vx = 0;
  } else {
    f.blocking = false;
    if (intent.jump && f.onGround) {
      f.vy = f.def.jumpVel;
      f.onGround = false;
      f.state = 'jump';
    } else if (!f.onGround) {
      f.state = 'jump';
    } else if (intent.left || intent.right) {
      const dir = intent.left ? -1 : 1;
      f.vx = dir * speed;
      f.x += f.vx;
      f.state = 'walk';
      f.walkPhase += 0.25;
    } else {
      f.state = 'idle';
      f.vx = 0;
    }
  }

  // Selalu menghadap lawan saat di tanah.
  if (f.onGround) f.facing = foe.x >= f.x ? 1 : -1;
  // Jangan menembus lawan: dorong pelan.
  const gap = (f.def.width + foe.def.width) / 2 - 6;
  if (Math.abs(f.x - foe.x) < gap && f.onGround && foe.onGround) {
    f.x += (f.x < foe.x ? -1 : 1) * 1.5;
  }
  f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x));
  applyPhysics(f);
}

function applyPhysics(f) {
  if (!f.onGround) {
    f.vy += GRAVITY;
    f.y += f.vy;
    f.x += f.vx * 0.6;
    if (f.y >= 0) { f.y = 0; f.vy = 0; f.onGround = true; }
  } else if (f.vx !== 0 && f.state === 'hit') {
    f.x += f.vx;
    f.vx *= 0.8;
    if (Math.abs(f.vx) < 0.5) f.vx = 0;
  } else if (f.state === 'hit' || f.state === 'block') {
    f.x += f.vx;
    f.vx *= 0.8;
    if (Math.abs(f.vx) < 0.5) f.vx = 0;
  }
  f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x));
}

// Proyektil bergerak + tabrakan. Return 'ko' bila ada yang KO.
export function updateProjectiles(g) {
  for (const p of g.projectiles) {
    p.x += p.vx;
    p.life--;
    // Jejak api di belakang fireball.
    if (g.rng() < 0.7) {
      g.sparks.push(sparkAt(p.x - p.vx, p.y + (g.rng() - 0.5) * 20, '#ff9a3c', 2, g.rng));
    }
    const foe = p.owner === g.fighters[0] ? g.fighters[1] : g.fighters[0];
    if (foe.state !== 'ko' && overlap({ x: p.x - 14, y: p.y - 14, w: 28, h: 28 }, bodyBox(foe))) {
      const res = applyHit(p.owner, foe, { damage: p.damage, knockback: p.knockback, hitstop: p.hitstop }, g);
      p.life = 0;
      if (res === 'ko') g.onKO?.(foe, p.owner);
    }
  }
  // Dua fireball bertemu: saling meniadakan.
  for (let i = 0; i < g.projectiles.length; i++) {
    for (let j = i + 1; j < g.projectiles.length; j++) {
      const a = g.projectiles[i], b = g.projectiles[j];
      if (a.owner !== b.owner && Math.abs(a.x - b.x) < 30 && Math.abs(a.y - b.y) < 30) {
        g.sparks.push(sparkAt((a.x + b.x) / 2, (a.y + b.y) / 2, '#ffffff', 16, g.rng));
        a.life = 0; b.life = 0;
      }
    }
  }
  g.projectiles = g.projectiles.filter((p) => p.life > 0 && p.x > -40 && p.x < 1320);
}

// Percikan memudar tiap frame.
export function updateSparks(g) {
  for (const s of g.sparks) {
    s.life--;
    for (const p of s.parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.35; p.life--;
    }
    s.parts = s.parts.filter((p) => p.life > 0);
  }
  g.sparks = g.sparks.filter((s) => s.life > 0 && s.parts.length > 0);
}

// Simpan pukulan ke buffer bila ditekan saat petarung belum bebas.
export function bufferAttack(f, move) {
  if (move) f.buffer = { move, ttl: BUFFER_FRAMES };
}
