// Exports audio cues (voice/sfx/music) of every cut to docs/cues.json for scripts/audio.py
import { getCut } from '../scenes/cuts.js';
import fs from 'fs';
const out = {};
for (const c of ['main', 'short', 'demo', 'logo', 'ny15', 'ny30']) { const x = getCut(c, false); out[c] = { duration: x.duration, voice: x.voice, sfx: x.sfx, music: x.music }; }
fs.writeFileSync(new URL('../docs/cues.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(Object.keys(out));
