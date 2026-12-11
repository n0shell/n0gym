// Composites AUTHENTIC N0GYM screenshots onto device screens (CanvasTexture).
// Phone screens: real full-page capture scrolled under the real fixed bottom nav, plus a neutral status bar.
import * as THREE from 'three';
import { clamp, easeInOut } from './util.js';

const SHOT = '../assets/screenshots/';
const NAV_PX = 198; // fixed bottom nav height in the 3x captures (66 CSS px)
export const PHONE_SCREENS = ['home', 'routines', 'routine', 'exercises', 'exercise-bench', 'exercise-squat', 'history', 'history-detail', 'plates', 'settings', 'workout'];
const FIXED = new Set(['routine', 'workout']); // screens with their own fixed action bar: never scrolled
export const DESKTOP_SCREENS = ['home', 'exercise-bench', 'history', 'routines'];

const img = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
export const IMAGES = {};
export async function loadScreens() {
  const jobs = [];
  for (const n of PHONE_SCREENS) {
    jobs.push(img(SHOT + `phone-${n}.png`).then(i => (IMAGES['p:' + n] = i)));
    jobs.push(img(SHOT + `phone-${n}-full.png`).then(i => (IMAGES['pf:' + n] = i)));
  }
  for (const n of DESKTOP_SCREENS) jobs.push(img(SHOT + `desktop-${n}.png`).then(i => (IMAGES['d:' + n] = i)));
  jobs.push(img('../assets/generated/logo-mark.svg').then(i => (IMAGES.logo = i)));
  await Promise.all(jobs);
}
export function maxScroll(name) { // CSS px
  if (FIXED.has(name)) return 0;
  return Math.max(0, IMAGES['pf:' + name].height / 3 - 844);
}

export class PhoneScreen {
  // kind: 'ios' | 'android'
  constructor(kind = 'ios') {
    this.kind = kind;
    this.S = 2; // canvas px per CSS px
    this.status = 44;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 390 * this.S; this.canvas.height = (844 + this.status) * this.S;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.key = '';
  }
  drawPage(name, scroll, dx) {
    const c = this.ctx, S = this.S, top = this.status * S;
    const W = 390 * S, H = 844 * S;
    c.save(); c.translate(dx, 0);
    c.fillStyle = '#0a0b09'; c.fillRect(0, top, W, H);
    if (FIXED.has(name)) {
      c.drawImage(IMAGES['p:' + name], 0, 0, 1170, 2532, 0, top, W, H);
    } else {
      const full = IMAGES['pf:' + name], vp = IMAGES['p:' + name];
      const sy = clamp(scroll, 0, maxScroll(name)) * 3;
      const ch = 2532 - NAV_PX;
      c.drawImage(full, 0, sy, 1170, ch, 0, top, W, ch / 3 * S);
      c.drawImage(vp, 0, 2532 - NAV_PX, 1170, NAV_PX, 0, top + ch / 3 * S, W, NAV_PX / 3 * S);
    }
    c.restore();
  }
  // state: { a, sa, b, sb, mix, tap: {x, y, p} }  (x,y in CSS px of the app viewport)
  update(st) {
    const key = JSON.stringify(st);
    if (key === this.key) return;
    this.key = key;
    const c = this.ctx, S = this.S, W = this.canvas.width;
    c.fillStyle = '#0a0b09'; c.fillRect(0, 0, W, this.canvas.height);
    const m = easeInOut(clamp(st.mix || 0));
    if (!st.b || m <= 0) this.drawPage(st.a, st.sa || 0, 0);
    else if (m >= 1) this.drawPage(st.b, st.sb || 0, 0);
    else { this.drawPage(st.a, st.sa || 0, -m * W * 0.35); c.globalAlpha = 1; c.save(); c.globalAlpha = Math.min(1, m * 1.6); this.drawPage(st.b, st.sb || 0, (1 - m) * W); c.restore(); }
    if (st.tap && st.tap.p > 0 && st.tap.p < 1) {
      const p = st.tap.p;
      c.beginPath(); c.arc(st.tap.x * S, (st.tap.y + this.status) * S, (14 + 36 * p) * S, 0, Math.PI * 2);
      c.fillStyle = `rgba(255,255,255,${0.28 * (1 - p)})`; c.fill();
    }
    // neutral status bar (not part of the app UI)
    c.fillStyle = '#0a0b09'; c.fillRect(0, 0, W, this.status * S);
    c.fillStyle = '#f2f4ee'; c.font = `600 ${15 * S}px Inter`; c.textBaseline = 'middle';
    c.fillText('9:41', 30 * S, 24 * S);
    const bx = 336 * S, by = 18 * S;
    c.strokeStyle = '#f2f4ee'; c.lineWidth = 1.2 * S; c.strokeRect(bx, by, 24 * S, 12 * S); c.fillRect(bx + 2 * S, by + 2 * S, 17 * S, 8 * S);
    for (let i = 0; i < 4; i++) c.fillRect((304 + i * 6) * S, (28 - i * 3) * S, 4 * S, (3 + i * 3) * S);
    this.texture.needsUpdate = true;
  }
}

export class DesktopScreen {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = 1440; this.canvas.height = 900;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 8;
    this.key = '';
  }
  update(st) {
    const key = JSON.stringify(st); if (key === this.key) return; this.key = key;
    const c = this.ctx; const m = easeInOut(clamp(st.mix || 0));
    c.globalAlpha = 1; c.drawImage(IMAGES['d:' + st.a], 0, 0, 1440, 900);
    if (st.b && m > 0) { c.globalAlpha = m; c.drawImage(IMAGES['d:' + st.b], 0, 0, 1440, 900); c.globalAlpha = 1; }
    this.texture.needsUpdate = true;
  }
}

// A crop of a real screenshot (CSS px rect on a 3x phone capture) as a texture, for floating UI panels.
export function cropTexture(name, x, y, w, h, scale = 3) {
  const cv = document.createElement('canvas'); cv.width = w * scale; cv.height = h * scale;
  const c = cv.getContext('2d');
  c.drawImage(IMAGES['p:' + name], x * 3, y * 3, w * 3, h * 3, 0, 0, w * scale, h * scale);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  tx.userData = { aspect: w / h };
  return tx;
}
