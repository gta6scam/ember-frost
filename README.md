# EMBER & FROST — Best Two-Player Fighting Game

Ksatria Ember vs Warden Frost di arena gunung berapi terbelah es. 2D canvas polos,
tanpa library, tanpa network. Best-of-3, timer 60 detik, KO + layar WINNER.

## Main

- **P1 (Ember):** A/D gerak · W lompat · S block · F pukul · G jurus (Fireball)
- **P2 (Frost):** ←/→ gerak · ↑ lompat · ↓ block · K pukul · L jurus (Frost Shield)
- Pukul sambil maju = jurus berat (reach jauh, recovery lambat). Esc/P pause.
- Tiap petarung 3 jurus: slash cepat, tebasan berat, jurus khas.
- Mekanik: hitstop 3–6 frame, block (chip damage), knockback, input buffering.

## Jalankan lokal

```sh
node serve.ts        # http://localhost:8080
```

## Screenshot

`node` + puppeteer, mode `?shot=N` (1 cover, 2 special, 3 block, 4 KO).
Adegan deterministik, `window.__shotReady = true` saat siap.

## Struktur

- `game/src/main.js` — boot + loop + state ronde
- `game/src/input.js` — keyboard P1/P2 + mouse, buffering
- `game/src/fighters.js` — data petarung + varian MAGMA/GLACIER
- `game/src/combat.js` — hitbox, hitstop, block, knockback, KO
- `game/src/render.js` — stage, petarung, efek, HUD
- `game/src/audio.js` — synth WebAudio
- `game/src/shots.js` — adegan deterministik `?shot=N`
- `main.ts` — entrypoint: copy game/ + screenshots/ → MAKEFUN_OUTPUT_DIR
