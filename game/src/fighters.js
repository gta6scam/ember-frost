// fighters.js — data petarung EMBER & FROST: jurus, reach, recovery, warna, siluet.
// Dua petarung, tiga jurus masing-masing. Jurus dibedakan oleh reach + recovery,
// bukan cuma damage: slash cepat (reach pendek), tebasan berat (reach jauh, recovery
// lambat), jurus khas (proyektil Ember / perisai Frost).

// Varian tangga duel: A = MAGMA (panggung hangat, getar kamera kuat, fireball cepat),
// B = GLACIER (panggung dingin, hitstop lebih panjang, shield lebih lama, zoom saat KO).
// Dipilih lewat ?variant=A|B; default di main.js adalah pemenang tangga duel.
export const VARIANTS = {
  A: {
    id: 'A', name: 'MAGMA', stage: 'magma',
    shake: 7, hitstopBonus: 0, fireballSpeed: 10, shieldFrames: 90,
    lanceReach: 115, zoomPunch: 0, emberDrift: 1.0,
  },
  B: {
    id: 'B', name: 'GLACIER', stage: 'glacier',
    shake: 3, hitstopBonus: 2, fireballSpeed: 8, shieldFrames: 120,
    lanceReach: 126, zoomPunch: 0.12, emberDrift: 0.4,
  },
};

export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'Ksatria Ember',
    colors: {
      armor: '#c33d1e', armorDark: '#7a1f0d', trim: '#ffb347',
      cloth: '#8a2a12', skin: '#f2c79b', glow: '#ff7a1a',
      blade: '#ffe9c4', plume: '#ff5a1f',
    },
    walkSpeed: 4.6,
    jumpVel: -16.5,
    width: 62,
    height: 188,
    // light: slash cepat, reach pendek, recovery singkat.
    // heavy: tebasan dua tangan, reach jauh, recovery lambat.
    // special: fireball — reach layar penuh, recovery paling lambat.
    moves: {
      light: {
        name: 'Ember Slash', kind: 'strike',
        startup: 6, active: 4, recovery: 10,
        damage: 6, reach: 80, knockback: 5, hitstop: 4,
      },
      heavy: {
        name: 'Flame Cleave', kind: 'strike',
        startup: 12, active: 5, recovery: 18,
        damage: 11, reach: 104, knockback: 9, hitstop: 6,
      },
      special: {
        name: 'Fireball', kind: 'projectile',
        startup: 16, active: 1, recovery: 26,
        damage: 9, reach: 0, knockback: 7, hitstop: 5,
      },
    },
  },
  frost: {
    id: 'frost',
    name: 'FROST',
    title: 'Warden Frost',
    colors: {
      armor: '#2e6fb0', armorDark: '#16324f', trim: '#bfe8ff',
      cloth: '#1d4a73', skin: '#dfeefc', glow: '#7fd4ff',
      blade: '#d8f2ff', plume: '#9fdcff',
    },
    walkSpeed: 4.3,
    jumpVel: -16.0,
    width: 58,
    height: 196,
    // light: tusuk cepat tongkat, reach pendek.
    // heavy: Ice Lance — tusukan jauh, recovery lambat.
    // special: Frost Shield — menahan semua damage sesaat + mendinginkan penyerang.
    moves: {
      light: {
        name: 'Frost Jab', kind: 'strike',
        startup: 5, active: 4, recovery: 9,
        damage: 5, reach: 74, knockback: 4, hitstop: 4,
      },
      heavy: {
        name: 'Ice Lance', kind: 'strike',
        startup: 14, active: 5, recovery: 20,
        damage: 12, reach: 115, knockback: 10, hitstop: 6,
      },
      special: {
        name: 'Frost Shield', kind: 'shield',
        startup: 8, active: 1, recovery: 12,
        damage: 0, reach: 0, knockback: 0, hitstop: 0,
      },
    },
  },
};

// Satu petarung di arena: posisi kaki (x, y), kecepatan, arah hadap, nyawa, status.
export function createFighter(def, x, facing) {
  return {
    def,
    x, y: 0, vx: 0, vy: 0,
    facing, // 1 = menghadap kanan, -1 = menghadap kiri
    hp: 100,
    state: 'idle', // idle | walk | jump | attack | block | hit | ko | win
    stateT: 0,
    attack: null, // { move, phase: 'startup'|'active'|'recovery', t, hasHit }
    blocking: false,
    blockstun: 0,
    shieldT: 0, // frame sisa Frost Shield aktif
    chillT: 0, // frame sisa efek dingin (gerak melambat)
    rounds: 0,
    onGround: true,
    walkPhase: 0,
    buffer: null, // { move: 'light'|'heavy'|'special', ttl } — input buffering
    koFall: 0,
  };
}

// Jurus heavy Frost memakai reach varian (tangga duel B memanjangkannya).
export function moveOf(fighter, key, variant) {
  const move = fighter.def.moves[key];
  if (key === 'heavy' && fighter.def.id === 'frost') {
    return { ...move, reach: variant.lanceReach };
  }
  if (key === 'special' && fighter.def.id === 'ember') {
    return { ...move, speed: variant.fireballSpeed };
  }
  if (key === 'special' && fighter.def.id === 'frost') {
    return { ...move, shieldFrames: variant.shieldFrames };
  }
  return move;
}
