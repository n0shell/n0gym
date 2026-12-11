// Programmatic typography (never rendered by an image model). Each cue is a DOM node animated per frame.
import { prog, easeOut, easeIn, clamp } from './util.js';

const root = () => document.getElementById('type');
const nodes = new Map();

// cue: { id, t0, t1, html, cls, pos: {x,y} in %, align, fi, fo, style: 'title'|'sub'|'kicker'|'big' }
export function renderType(cues, t) {
  for (const c of cues) {
    let el = nodes.get(c.id);
    const visible = t >= c.t0 && t <= c.t1;
    if (!visible) { if (el) el.style.display = 'none'; continue; }
    if (!el) {
      el = document.createElement('div'); el.className = 'cue ' + (c.cls || 'title'); el.innerHTML = c.html;
      root().appendChild(el); nodes.set(c.id, el);
    }
    el.style.display = 'block';
    const fi = c.fi ?? 0.6, fo = c.fo ?? 0.45;
    const a = easeOut(prog(t, c.t0, c.t0 + fi)), b = easeIn(prog(t, c.t1 - fo, c.t1));
    const op = a * (1 - b);
    const track = (c.track ?? 0.16) + (1 - a) * 0.35 + b * 0.12;
    const blur = (1 - a) * 14 + b * 10;
    const dy = (1 - a) * 18 - b * 10;
    const sc = 1 + 0.035 * clamp((t - c.t0) / (c.t1 - c.t0)); // slow push
    el.style.opacity = op.toFixed(3);
    el.style.letterSpacing = track.toFixed(3) + 'em';
    el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
    const ax = c.align === 'left' ? '0%' : c.align === 'right' ? '-100%' : '-50%';
    el.style.left = c.pos.x + '%'; el.style.top = c.pos.y + '%'; el.style.textAlign = c.align || 'center';
    el.style.transform = `translate(${ax}, calc(-50% + ${dy.toFixed(2)}px)) scale(${sc.toFixed(4)})`;
    el.style.transformOrigin = c.align === 'left' ? 'left center' : c.align === 'right' ? 'right center' : 'center';
  }
}
