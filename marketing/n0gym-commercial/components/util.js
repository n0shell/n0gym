// Deterministic animation helpers (no wall-clock time anywhere: every frame is a pure function of t).
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const prog = (t, t0, t1) => clamp((t - t0) / (t1 - t0));
export const smooth = u => u * u * (3 - 2 * u);
export const easeOut = u => 1 - Math.pow(1 - u, 3);
export const easeIn = u => u * u * u;
export const easeInOut = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
export const expoOut = u => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * u));
// window in/out envelope
export const env = (t, t0, t1, fi = 0.4, fo = 0.4) => Math.min(prog(t, t0, t0 + fi), 1 - prog(t, t1 - fo, t1));
export function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
export const ACCENT = '#c6f432';
export const ACCENT_HEX = 0xc6f432;
