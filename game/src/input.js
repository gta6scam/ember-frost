// input.js — keyboard P1/P2 + mouse menu/pause, dengan input buffering.
// P1: A/D gerak, W lompat, S block, F pukul, G jurus.
// P2: panah gerak/lompat/block, K pukul, L jurus.
// Pukul maju (tahan arah ke lawan + F/K) = jurus berat (reach jauh, recovery lambat).
// Buffer: pukulan yang ditekan saat petarung masih sibuk disimpan 8 frame, lalu
// keluar begitu petarung bebas — input yang dimaksud tidak hilang.

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  light: 'KeyF', special: 'KeyG',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  light: 'KeyK', special: 'KeyL',
};
export const BUFFER_FRAMES = 8;

export class Input {
  constructor() {
    this.held = new Set(); // kode tombol yang sedang ditahan
    this.pressed = new Set(); // kode tombol yang baru ditekan frame ini
    this.mouse = { x: 0, y: 0, clicked: false };
    this.anyKey = false; // ada tombol apa pun ditekan frame ini
    this._onKeyDown = (e) => {
      if (e.repeat) return;
      this.held.add(e.code);
      this.pressed.add(e.code);
      this.anyKey = true;
      // Tombol game tidak boleh menggeser halaman (panah / spasi).
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    };
    this._onKeyUp = (e) => this.held.delete(e.code);
    this._onBlur = () => this.held.clear();
  }

  attach(canvas) {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse.clicked = true;
    });
  }

  // Intent satu pemain untuk frame ini: gerak, lompat, block, dan pukulan.
  // `toward` = 1 bila lawan ada di kanan, -1 bila di kiri (untuk jurus berat).
  intent(keys, toward) {
    const down = (c) => this.held.has(c);
    const hit = (c) => this.pressed.has(c);
    const towardHeld = toward === 1 ? down(keys.right) : down(keys.left);
    return {
      left: down(keys.left),
      right: down(keys.right),
      jump: hit(keys.jump),
      block: down(keys.block),
      // Pukul maju = heavy; pukul biasa = light.
      light: hit(keys.light) && !towardHeld ? 'light' : null,
      heavy: hit(keys.light) && towardHeld ? 'heavy' : null,
      special: hit(keys.special) ? 'special' : null,
    };
  }

  get startPressed() {
    return this.pressed.has('Enter') || this.pressed.has('Space') || this.mouse.clicked;
  }

  get pausePressed() {
    return this.pressed.has('Escape') || this.pressed.has('KeyP');
  }

  // Dipanggil akhir tiap frame: tombol "baru ditekan" hanya hidup satu frame.
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
    this.anyKey = false;
  }
}
