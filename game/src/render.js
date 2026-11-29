// render.js — gambar petarung / stage / efek (spark, bayangan, HUD).
// Stage: gunung berapi terbelah es — kiri lava, kanan gletser, retakan di tengah.
// Ember: ksatria bertanduk + pedang besar, siluet lebar. Frost: warden berjubah
// + tongkat kristal, siluet tinggi ramping. Keduanya digambar dari bentuk vektor,
// tanpa satu pun aset luar.

import { GROUND_Y } from './combat.js';

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export function drawGame(ctx, g) {
  const W = 1280, H = 800;
  // Bersihkan dulu: tanpa ini, daerah transparan stage (di bawah langit) akan
  // menyimpan sisa frame sebelumnya dan render tidak deterministik.
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  // Getar kamera saat pukulan kena — deterministik dari game.time, bukan RNG.
  if (g.shake > 0.5) {
    ctx.translate(Math.sin(g.time * 1.7) * g.shake * 0.5, Math.cos(g.time * 1.3) * g.shake * 0.5);
  }
  // Zoom halus saat KO (varian B).
  if (g.zoom !== 1) {
    ctx.translate(W / 2, H / 2);
    ctx.scale(g.zoom, g.zoom);
    ctx.translate(-W / 2, -H / 2);
  }
  drawStage(ctx, g);
  drawFighter(ctx, g.fighters[1], g);
  drawFighter(ctx, g.fighters[0], g);
  drawProjectiles(ctx, g);
  drawSparks(ctx, g);
  drawFlash(ctx, g);
  ctx.restore();
  drawHUD(ctx, g);
  drawBanner(ctx, g);
}

let stageCache = null; // latar statis digambar sekali per varian (hemat frame)

function stageCanvas(variant) {
  const key = variant.id + ':' + variant.stage;
  if (stageCache && stageCache.key === key) return stageCache.canvas;
  const off = document.createElement('canvas');
  off.width = 1280; off.height = 800;
  const c = off.getContext('2d');
  const warm = variant.stage === 'magma';
  // Langit: senja lava (A) atau senja es (B).
  const sky = c.createLinearGradient(0, 0, 0, 560);
  if (warm) {
    sky.addColorStop(0, '#1c0b12'); sky.addColorStop(0.45, '#571b12');
    sky.addColorStop(0.8, '#a83c14'); sky.addColorStop(1, '#e06a1e');
  } else {
    sky.addColorStop(0, '#0a1424'); sky.addColorStop(0.45, '#1b3a5c');
    sky.addColorStop(0.8, '#3f6d8f'); sky.addColorStop(1, '#7fb2c9');
  }
  c.fillStyle = sky;
  c.fillRect(-20, -20, 1320, 820); // langit sampai tanah — tanpa pita transparan
  // Matahari terbenam di celah gunung.
  c.fillStyle = warm ? '#ffd23e' : '#eaf6ff';
  c.beginPath(); c.arc(640, 470, 64, 0, Math.PI * 2); c.fill();
  c.fillStyle = warm ? 'rgba(255,120,40,0.35)' : 'rgba(160,210,255,0.3)';
  c.beginPath(); c.arc(640, 470, 96, 0, Math.PI * 2); c.fill();
  drawVolcano(c, warm);
  drawGlacier(c, warm);
  // Tanah arena: batu gelap + retakan lava di kiri, lempeng es di kanan.
  c.fillStyle = warm ? '#2a160e' : '#16222e';
  c.fillRect(-20, GROUND_Y, 1320, 172);
  c.fillStyle = warm ? '#3d2113' : '#1f303f';
  c.fillRect(-20, GROUND_Y, 1320, 10);
  // Retakan lava vertikal (kiri) — zigzag ke bawah, bukan panah miring.
  for (let i = 0; i < 5; i++) {
    const x = 120 + i * 90;
    c.strokeStyle = warm ? '#ff7a1a' : '#7fd4ff';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, GROUND_Y + 24);
    c.lineTo(x + 10, GROUND_Y + 52);
    c.lineTo(x - 6, GROUND_Y + 78);
    c.lineTo(x + 8, GROUND_Y + 104);
    c.stroke();
  }
  // Lempeng es kanan: garis strata horizontal tipis.
  for (let i = 0; i < 3; i++) {
    const y = GROUND_Y + 34 + i * 34;
    c.strokeStyle = warm ? '#5a2c14' : 'rgba(191,232,255,0.5)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(720, y);
    c.lineTo(1240, y + 6);
    c.stroke();
  }
  stageCache = { key, canvas: off };
  return off;
}

function drawStage(ctx, g) {
  const v = g.variant;
  const warm = v.stage === 'magma';
  ctx.drawImage(stageCanvas(v), 0, 0);
  // Partikel ambient: bara naik (A) / salju turun (B).
  for (const p of g.ambient) {
    ctx.globalAlpha = p.a;
    ctx.fillStyle = warm ? '#ffb347' : '#dff2ff';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawVolcano(ctx, warm) {
  ctx.fillStyle = warm ? '#4a1c10' : '#33241a';
  ctx.beginPath();
  ctx.moveTo(-20, 560); ctx.lineTo(180, 210); ctx.lineTo(330, 250);
  ctx.lineTo(420, 560); ctx.closePath(); ctx.fill();
  // Kawah + lava mengalir.
  ctx.fillStyle = warm ? '#ff5a1f' : '#7a4a28';
  ctx.beginPath();
  ctx.moveTo(215, 232); ctx.lineTo(300, 232); ctx.lineTo(285, 262); ctx.lineTo(232, 262);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = warm ? '#ff8c2e' : '#8a5a34';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(258, 262); ctx.lineTo(250, 380); ctx.lineTo(268, 470); ctx.lineTo(255, 560);
  ctx.stroke();
  // Asap dari kawah.
  ctx.fillStyle = 'rgba(120,90,80,0.5)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(258 + (i - 1) * 26, 190 - i * 22, 22 + i * 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGlacier(ctx, warm) {
  ctx.fillStyle = warm ? '#5c7a8c' : '#8fc3dd';
  ctx.beginPath();
  ctx.moveTo(1300, 560); ctx.lineTo(1120, 190); ctx.lineTo(1000, 240);
  ctx.lineTo(920, 560); ctx.closePath(); ctx.fill();
  // Sisi es mengilap.
  ctx.fillStyle = warm ? '#7fa3b5' : '#c4e6f5';
  ctx.beginPath();
  ctx.moveTo(1120, 190); ctx.lineTo(1060, 250); ctx.lineTo(1100, 560); ctx.lineTo(1180, 560);
  ctx.closePath(); ctx.fill();
  // Puncak bersalju.
  ctx.fillStyle = '#f4fbff';
  ctx.beginPath();
  ctx.moveTo(1120, 190); ctx.lineTo(1080, 252); ctx.lineTo(1110, 236);
  ctx.lineTo(1140, 268); ctx.lineTo(1168, 232); ctx.closePath(); ctx.fill();
}

// Satu petarung: bayangan + tubuh + senjata, pose mengikuti state.
function drawFighter(ctx, f, g) {
  const c = f.def.colors;
  const ground = GROUND_Y;
  const footY = ground + f.y; // y negatif = melompat
  const h = f.def.height;
  const top = footY - h;
  const koT = f.koFall;

  ctx.save();
  ctx.translate(f.x, footY);
  // Bayangan.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 52, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  if (f.state === 'ko') {
    // Terbaring: tubuh horizontal.
    ctx.rotate(f.facing * -Math.PI / 2 * koT);
    ctx.translate(0, -14 * koT);
  }
  ctx.scale(f.facing, 1);

  const crouch = f.state === 'block' ? 14 : 0;
  const lean = f.state === 'walk' ? Math.sin(f.walkPhase) * 4 : 0;
  const hitShake = f.state === 'hit' ? Math.sin(f.stateT * 2.1) * 3 : 0; // deterministik
  ctx.translate(hitShake, -crouch);

  // Kaki.
  ctx.fillStyle = c.armorDark;
  const step = f.state === 'walk' ? Math.sin(f.walkPhase) * 12 : 0;
  ctx.fillRect(-16 + step, -52, 14, 52);
  ctx.fillRect(4 - step, -52, 14, 52);
  // Jubah / rok armor.
  ctx.fillStyle = c.cloth;
  ctx.beginPath();
  ctx.moveTo(-26, -108); ctx.lineTo(26, -108); ctx.lineTo(32, -46); ctx.lineTo(-32, -46);
  ctx.closePath(); ctx.fill();
  // Torso armor.
  ctx.fillStyle = c.armor;
  ctx.beginPath();
  ctx.moveTo(-24, -152); ctx.lineTo(24, -152); ctx.lineTo(28, -104); ctx.lineTo(-28, -104);
  ctx.closePath(); ctx.fill();
  // Trim dada.
  ctx.fillStyle = c.trim;
  ctx.fillRect(-24, -126, 48, 5);
  ctx.fillRect(-3, -152, 6, 48);

  if (f.def.id === 'ember') drawEmberHead(ctx, c, top, footY);
  else drawFrostHead(ctx, c);

  // Lengan + senjata mengikuti pose serangan.
  drawArmAndWeapon(ctx, f, c, g);
  // Perisai es aktif: kubah biru bening.
  if (f.shieldT > 0) {
    ctx.globalAlpha = 0.35 + 0.1 * Math.sin(g.time / 6);
    ctx.fillStyle = '#9fdcff';
    ctx.beginPath(); ctx.arc(0, -95, 78, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#dff2ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -95, 78, -0.6, 0.9); ctx.stroke();
  }
  // Efek dingin: serpih es di bahu.
  if (f.chillT > 0) {
    ctx.fillStyle = '#bfe8ff';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(-20 + i * 12, -158 - (i % 2) * 6, 6, 6);
    }
  }
  ctx.restore();
}

function drawEmberHead(ctx, c) {
  // Helm bertanduk + jambul api.
  ctx.fillStyle = c.armor;
  ctx.beginPath(); ctx.arc(0, -168, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.trim;
  ctx.beginPath(); ctx.moveTo(-18, -176); ctx.lineTo(-34, -196); ctx.lineTo(-12, -184); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(18, -176); ctx.lineTo(34, -196); ctx.lineTo(12, -184); ctx.closePath(); ctx.fill();
  // Jambul api.
  ctx.fillStyle = c.plume;
  ctx.beginPath();
  ctx.moveTo(-8, -186); ctx.quadraticCurveTo(0, -214, 10, -188);
  ctx.quadraticCurveTo(0, -196, -8, -186);
  ctx.fill();
  // Celah mata menyala.
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(2, -172, 12, 4);
}

function drawFrostHead(ctx, c) {
  // Tudung warden + kristal es di dahi.
  ctx.fillStyle = c.cloth;
  ctx.beginPath();
  ctx.moveTo(-22, -148); ctx.quadraticCurveTo(-26, -196, 0, -198);
  ctx.quadraticCurveTo(26, -196, 22, -148); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(2, -168, 13, 0, Math.PI * 2); ctx.fill();
  // Kristal.
  ctx.fillStyle = c.glow;
  ctx.beginPath(); ctx.moveTo(2, -196); ctx.lineTo(10, -180); ctx.lineTo(2, -176); ctx.lineTo(-6, -180); ctx.closePath(); ctx.fill();
  // Mata dingin.
  ctx.fillStyle = '#16324f';
  ctx.fillRect(6, -172, 7, 3);
}

function drawArmAndWeapon(ctx, f, c, g) {
  const swing = attackSwing(f);
  ctx.save();
  ctx.translate(10, -138);
  ctx.rotate(swing);
  // Lengan.
  ctx.fillStyle = c.armor;
  ctx.fillRect(0, -6, 34, 12);
  if (f.def.id === 'ember') {
    // Pedang besar.
    ctx.fillStyle = c.blade;
    ctx.beginPath();
    ctx.moveTo(34, -7); ctx.lineTo(96, -4); ctx.lineTo(104, 0); ctx.lineTo(96, 4); ctx.lineTo(34, 7);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.trim;
    ctx.fillRect(30, -12, 6, 24);
    // Api di ujung pedang saat menyerang (radius tetap — deterministik).
    if (f.state === 'attack') {
      ctx.fillStyle = 'rgba(255,122,26,0.85)';
      ctx.beginPath(); ctx.arc(104, 0, 13, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Tongkat kristal.
    ctx.fillStyle = '#5a4632';
    ctx.fillRect(34, -4, 62, 8);
    ctx.fillStyle = c.glow;
    ctx.beginPath();
    ctx.moveTo(96, -12); ctx.lineTo(110, 0); ctx.lineTo(96, 12); ctx.lineTo(84, 0);
    ctx.closePath(); ctx.fill();
    if (f.state === 'attack' && f.attack?.key === 'special') {
      ctx.fillStyle = 'rgba(159,220,255,0.8)';
      ctx.beginPath(); ctx.arc(98, 0, 16, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  // Lengan belakang (block): perisai kecil / lengan menyilang.
  if (f.state === 'block') {
    ctx.fillStyle = f.def.id === 'ember' ? '#8a2a12' : '#1d4a73';
    ctx.fillRect(18, -140, 10, 46);
    ctx.strokeStyle = c.trim; ctx.lineWidth = 3;
    ctx.strokeRect(18, -140, 10, 46);
  }
}

// Sudut ayunan senjata dari fase serangan (0 = santai, ke depan saat aktif).
function attackSwing(f) {
  if (f.state !== 'attack' || !f.attack) return -0.15;
  const at = f.attack;
  const m = at.move;
  const total = m.startup + m.active + m.recovery;
  const p = clamp(at.t / total, 0, 1);
  if (at.phase === 'startup') return -0.15 - p * 1.4; // angkat ke belakang
  if (at.phase === 'active') return 1.1; // tebas ke depan
  return 1.1 - (p - (m.startup + m.active) / total) * 2.2; // kembali
}

function drawProjectiles(ctx, g) {
  for (const p of g.projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const flick = 1; // tanpa flicker acak — render deterministik
    ctx.fillStyle = 'rgba(255,122,26,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, 36 * flick, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath(); ctx.arc(0, 0, 21 * flick, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(0, 0, 11 * flick, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawSparks(ctx, g) {
  for (const s of g.sparks) {
    for (const p of s.parts) {
      ctx.globalAlpha = clamp(p.life / 14, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
  }
  ctx.globalAlpha = 1;
}

// Kilat benturan besar: lingkaran pijar + 8 duri bintang di titik kena.
// Dipakai cover (life 999) dan tiap pukulan kena (life pendek, memudar).
function drawFlash(ctx, g) {
  const f = g.flash;
  if (!f) return;
  const a = f.life === 999 ? 1 : clamp(f.life / 8, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(f.x, f.y);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, f.r);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.4, f.color);
  glow.addColorStop(1, 'rgba(255,122,26,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, f.r, 0, Math.PI * 2); ctx.fill();
  // Duri bintang.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.4;
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -6); ctx.lineTo(f.r * 1.15, 0); ctx.lineTo(0, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// HUD: health bar ×2, nama, ronde, timer, judul game.
function drawHUD(ctx, g) {
  const f1 = g.fighters[0], f2 = g.fighters[1];
  // Panel atas.
  ctx.fillStyle = 'rgba(10,8,14,0.55)';
  ctx.fillRect(0, 0, 1280, 92);
  // Health bar kiri (Ember) — berkurang dari kanan.
  bar(ctx, 40, 26, 480, 26, f1.hp / 100, '#ff5a1f', '#3a0d05', false);
  // Health bar kanan (Frost) — berkurang dari kiri.
  bar(ctx, 760, 26, 480, 26, f2.hp / 100, '#4db2ff', '#0a2237', true);
  // Nama + ronde menang.
  ctx.font = 'bold 26px sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffb347';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER', 40, 82);
  ctx.fillStyle = '#bfe8ff';
  ctx.textAlign = 'right';
  ctx.fillText('FROST', 1240, 82);
  // Pip ronde.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < f1.rounds ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(56 + i * 26, 58, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < f2.rounds ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(1224 - i * 26, 58, 8, 0, Math.PI * 2); ctx.fill();
  }
  // Timer tengah.
  ctx.fillStyle = '#0d0a12';
  ctx.beginPath(); ctx.arc(640, 46, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(640, 46, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(g.timerFrames / 60))), 640, 56);
  // Judul game kecil di bawah timer — harus terbaca di cover 768×480.
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('EMBER & FROST', 640, 88);
  // Jurus aktif tertulis kecil di bawah tiap health bar (info juri).
  ctx.font = '15px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  const m1 = f1.attack ? f1.attack.move.name : (f1.shieldT > 0 ? 'Frost Shield' : (f1.state === 'block' ? 'Block' : ''));
  ctx.fillText(m1, 40, 112);
  ctx.textAlign = 'right';
  const m2 = f2.attack ? f2.attack.move.name : (f2.shieldT > 0 ? 'Frost Shield' : (f2.state === 'block' ? 'Block' : ''));
  ctx.fillText(m2, 1240, 112);
}

function bar(ctx, x, y, w, h, frac, color, bg, flip) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = frac > 0.25 ? color : '#ff2e2e';
  const fw = Math.max(0, w * clamp(frac, 0, 1));
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

// Banner tengah: ROUND / FIGHT / K.O. / WINNER / menu / pause.
function drawBanner(ctx, g) {
  ctx.textAlign = 'center';
  if (g.mode === 'menu') {
    ctx.fillStyle = 'rgba(8,6,12,0.45)';
    ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('EMBER & FROST', 640, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('Ksatria Ember  vs  Warden Frost', 640, 352);
    ctx.font = '24px sans-serif';
    ctx.fillStyle = '#ffb347';
    ctx.fillText('P1: A/D gerak · W lompat · S block · F pukul · G jurus', 640, 430);
    ctx.fillText('P2: ←/→ gerak · ↑ lompat · ↓ block · K pukul · L jurus', 640, 466);
    ctx.fillStyle = '#bfe8ff';
    ctx.fillText('Pukul sambil maju = jurus berat · Best of 3 · 60 detik', 640, 502);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    if (Math.floor(g.time / 30) % 2 === 0) ctx.fillText('— TEKAN ENTER / KLIK UNTUK MULAI —', 640, 580);
    return;
  }
  if (g.mode === 'paused') {
    ctx.fillStyle = 'rgba(8,6,12,0.6)';
    ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('PAUSE', 640, 400);
    return;
  }
  if (g.banner) {
    const b = g.banner;
    const a = clamp(b.life / 20, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = b.color;
    ctx.font = `bold ${b.size}px sans-serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText(b.text, 640, b.y);
    ctx.shadowBlur = 0;
    if (b.sub) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(b.sub, 640, b.y + 52);
    }
    ctx.globalAlpha = 1;
  }
}
