"""Original procedural soundtrack + sound design + mix for every cut.
Everything (music, SFX) is synthesized here from oscillators and noise, so it is 100% original and owned.
Usage: python3 scripts/audio.py [cut ...]   -> assets/music/<cut>_music.wav, renders/_<cut>_mix.wav
"""
import json, sys, pathlib
import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
SR = 48000
CUES = json.loads((ROOT / "docs/cues.json").read_text())
rs = np.random.default_rng(42)

def n(f): return 440 * 2 ** ((f - 69) / 12)  # midi -> Hz
def env_adsr(L, a, d, s, r, total):
    e = np.zeros(L); A = int(a * SR); D = int(d * SR); R = int(r * SR); S = max(0, int(total * SR) - A - D)
    seg = np.concatenate([np.linspace(0, 1, max(A, 1)), np.linspace(1, s, max(D, 1)), np.full(S, s), np.linspace(s, 0, max(R, 1))])
    e[:min(L, len(seg))] = seg[:L]; return e
def lp(x, fc, order=2): b, a = signal.butter(order, min(fc, SR / 2 - 100) / (SR / 2), 'low'); return signal.lfilter(b, a, x)
def hp(x, fc, order=2): b, a = signal.butter(order, fc / (SR / 2), 'high'); return signal.lfilter(b, a, x)
def bp(x, lo, hi): b, a = signal.butter(2, [lo / (SR / 2), hi / (SR / 2)], 'band'); return signal.lfilter(b, a, x)
def saw(f, L, ph=0.0): t = np.arange(L) / SR; return 2 * ((f * t + ph) % 1) - 1
def add(buf, x, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= buf.shape[1] or i + len(x) <= 0: return
    if i < 0: x = x[-i:]; i = 0
    x = x[: buf.shape[1] - i]
    buf[0, i:i + len(x)] += x * gain * np.cos((pan + 1) * np.pi / 4) * 1.414
    buf[1, i:i + len(x)] += x * gain * np.sin((pan + 1) * np.pi / 4) * 1.414

# ------------------------------------------------------------------ instruments
def kick():
    L = int(0.5 * SR); t = np.arange(L) / SR
    f = 45 + 110 * np.exp(-t * 28); ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t * 6.5) + 0.25 * lp(rs.standard_normal(L), 3000) * np.exp(-t * 90)
    return np.tanh(x * 1.6) * 0.9
def snare():
    L = int(0.35 * SR); t = np.arange(L) / SR
    return (0.7 * bp(rs.standard_normal(L), 900, 7000) * np.exp(-t * 16) + 0.4 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25))
def hat(open_=False):
    L = int((0.25 if open_ else 0.05) * SR); t = np.arange(L) / SR
    return hp(rs.standard_normal(L), 8000) * np.exp(-t * (14 if open_ else 80)) * 0.5
def pluck(f, dur=0.22, cutoff=2600):
    L = int(dur * SR); t = np.arange(L) / SR
    x = (saw(f, L) + saw(f * 1.006, L, 0.3)) * 0.5
    return lp(x, cutoff) * np.exp(-t * 14)
def pad(freqs, dur, cutoff=1400):
    L = int(dur * SR); x = np.zeros(L)
    for f in freqs:
        for d in (-0.07, 0.0, 0.07): x += saw(f * 2 ** (d / 12), L, rs.random())
    x = lp(x / (len(freqs) * 3), cutoff, 2)
    return x * env_adsr(L, 0.8, 0.5, 0.85, 1.0, dur)
def bass(f, dur):
    L = int(dur * SR); t = np.arange(L) / SR
    x = np.sin(2 * np.pi * f * t) * 0.8 + 0.35 * lp(saw(f, L), 400)
    return np.tanh(1.4 * x) * env_adsr(L, 0.005, 0.1, 0.8, 0.06, dur)

CHORDS = [[62, 65, 69], [58, 62, 65], [65, 69, 72], [60, 64, 67]]  # Dm  Bb  F  C
ROOTS = [38, 34, 41, 36]

def music(cut):
    c = CUES[cut]; dur = c["duration"] + 2.0; bpm = c["music"]["bpm"]
    beat = 60 / bpm; bar = beat * 4
    buf = np.zeros((2, int(dur * SR))); K, S_, H, HO = kick(), snare(), hat(), hat(True)
    for (t0, t1, kind) in c["music"]["sections"]:
        b0 = int(np.floor(t0 / bar)); b1 = int(np.ceil(t1 / bar))
        for b in range(b0, b1 + 1):
            bt = b * bar; ch = CHORDS[b % 4]; root = ROOTS[b % 4]
            if bt + bar <= t0 - 0.01 or bt >= t1: continue
            # pads (all sections)
            cutoff = {"intro": 500, "build": 900, "drive": 1600, "break": 700, "drive2": 2200, "outro": 900}[kind]
            if bt >= t0 - bar and bt < t1:
                p = pad([n(f - 12) for f in ch] + [n(ch[0] - 24)], bar + 1.2, cutoff)
                g = {"intro": 0.22, "build": 0.2, "drive": 0.15, "break": 0.24, "drive2": 0.16, "outro": 0.25}[kind]
                tt = max(bt, t0)
                add(buf, p[int((tt - bt) * SR):] if tt > bt else p, tt, g, 0)
            for k in range(16):
                t = bt + k * beat / 4
                if t < t0 or t >= t1: continue
                if kind in ("drive", "drive2"):
                    if k % 4 == 0: add(buf, K, t, 0.75)
                    if k in (4, 12): add(buf, S_, t, 0.32, 0.05)
                    add(buf, H, t, 0.10 if k % 2 else 0.16, 0.3 * np.sin(k))
                    if k == 14: add(buf, HO, t, 0.09, -0.3)
                    if k % 2 == 0: add(buf, bass(n(root), beat / 2 - 0.02), t, 0.32)
                    note = ch[[0, 1, 2, 1][k % 4]] + (12 if (k // 4) % 2 else 0)
                    add(buf, pluck(n(note), 0.2, 3200 if kind == "drive2" else 2400), t, 0.07, 0.5 if k % 2 else -0.5)
                elif kind == "build":
                    prog = (t - t0) / max(0.1, (t1 - t0))
                    if k % 8 == 0 or (prog > 0.5 and k % 4 == 0): add(buf, K, t, 0.6)
                    if k % 2 == 0: add(buf, bass(n(root), beat / 2 - 0.02), t, 0.22 + 0.12 * prog)
                    add(buf, H, t, 0.04 + 0.08 * prog)
                elif kind == "break":
                    note = ch[[0, 2, 1, 2][k % 4]] + 12
                    add(buf, pluck(n(note), 0.35, 900), t, 0.06, 0.6 if k % 2 else -0.6)
                elif kind == "intro":
                    if k == 0: add(buf, bass(n(root - 12), bar), t, 0.22)
            if kind == "outro" and b == b0:
                L = int(6 * SR); tt = np.arange(L) / SR
                add(buf, np.sin(2 * np.pi * n(26) * tt) * np.exp(-tt * 0.6) * 0.6, max(bt, t0), 0.5)
    # gentle stereo widening via delay on the right channel
    d = int(0.011 * SR); buf[1, d:] = 0.8 * buf[1, d:] + 0.2 * buf[0, :-d]
    return buf

# ------------------------------------------------------------------ sound effects
def sfx_impact():
    L = int(2.5 * SR); t = np.arange(L) / SR
    boom = np.sin(2 * np.pi * (38 + 60 * np.exp(-t * 9)) * t) * np.exp(-t * 2.2)
    crack = lp(rs.standard_normal(L), 4000) * np.exp(-t * 30) * 0.6
    tail = lp(rs.standard_normal(L), 600) * np.exp(-t * 2.5) * 0.25
    return np.tanh(1.5 * (boom + crack + tail)) * 0.9
def sfx_riser(dur):
    L = int(dur * SR); t = np.arange(L) / SR; u = t / dur
    noise = rs.standard_normal(L)
    f, tt, Z = signal.stft(noise, SR, nperseg=1024)
    centers = 300 * (12000 / 300) ** np.clip(tt / dur, 0, 1)
    mask = np.exp(-((np.log(f[:, None] + 1) - np.log(centers[None, :])) ** 2) / 0.35)
    _, y = signal.istft(Z * mask, SR, nperseg=1024); y = y[:L]
    tone = np.sin(2 * np.pi * np.cumsum(80 * 2 ** (3 * u)) / SR) * 0.3
    return (y / (np.abs(y).max() + 1e-9) * 0.6 + tone) * u ** 2.2
def sfx_whoosh(dur=0.8):
    L = int(dur * SR); t = np.arange(L) / SR; u = t / dur
    noise = rs.standard_normal(L)
    f, tt, Z = signal.stft(noise, SR, nperseg=1024)
    centers = 400 + 5000 * np.sin(np.pi * np.clip(tt / dur, 0, 1))
    mask = np.exp(-((f[:, None] - centers[None, :]) / 1500) ** 2)
    _, y = signal.istft(Z * mask, SR, nperseg=1024); y = y[:L]
    return y / (np.abs(y).max() + 1e-9) * np.sin(np.pi * u) ** 2 * 0.7
def sfx_ui():
    L = int(0.12 * SR); t = np.arange(L) / SR
    return (np.sin(2 * np.pi * 1760 * t) + 0.5 * np.sin(2 * np.pi * 2640 * t)) * np.exp(-t * 45) * 0.35
def sfx_tick():
    L = int(0.04 * SR); t = np.arange(L) / SR
    return np.sin(2 * np.pi * 3200 * t) * np.exp(-t * 160) * 0.35
def sfx_record():
    L = int(1.6 * SR); t = np.arange(L) / SR; x = np.zeros(L)
    for i, (f, d) in enumerate([(n(88), 0), (n(95), 0.09)]):
        s = int(d * SR); tt = t[: L - s]
        x[s:] += (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 2.76 * tt)) * np.exp(-tt * 4)
    return x * 0.25
def sfx_servo():
    L = int(0.7 * SR); t = np.arange(L) / SR
    f = 180 + 140 * np.sin(np.pi * t / 0.7)
    x = lp(2 * ((np.cumsum(f) / SR) % 1) - 1, 1200) * np.sin(np.pi * t / 0.7) ** 2
    return x * 0.25
def sfx_clank():
    L = int(0.8 * SR); t = np.arange(L) / SR; x = np.zeros(L)
    for f, dcy, a in [(410, 7, 1), (1083, 9, 0.6), (1729, 12, 0.45), (2644, 16, 0.3), (3911, 22, 0.2)]:
        x += a * np.sin(2 * np.pi * f * t) * np.exp(-t * dcy)
    x += hp(rs.standard_normal(L), 2000) * np.exp(-t * 120) * 0.8
    return x * 0.22
def sfx_logo():
    L = int(4.5 * SR); t = np.arange(L) / SR; x = np.zeros(L)
    for m, a in [(38, 0.5), (50, 0.35), (57, 0.25), (62, 0.2), (69, 0.12), (74, 0.08)]:
        f = n(m); x += a * (np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * f * 2.001 * t))
    shimmer = hp(rs.standard_normal(L), 9000) * 0.05 * np.exp(-t * 1.2)
    return (x * np.exp(-t * 0.9) * np.minimum(1, t / 0.01) + shimmer) * 0.5

def reverb_ir(sec=1.6, decay=3.0):
    L = int(sec * SR); t = np.arange(L) / SR
    return np.stack([lp(rs.standard_normal(L), 6000) * np.exp(-t * decay) for _ in range(2)]) * 0.05

def sfx_track(cut):
    c = CUES[cut]; buf = np.zeros((2, int((c["duration"] + 2) * SR)))
    for cue in c["sfx"]:
        kind, t = cue[0], cue[1]
        if kind == "riser": d = cue[2]; add(buf, sfx_riser(d), t - d + (0 if t - d >= 0 else 0), 0.55)
        elif kind == "impact": add(buf, sfx_impact(), t, 0.85)
        elif kind == "whoosh": add(buf, sfx_whoosh(), t - 0.4, 0.5, 0)
        elif kind == "ui": add(buf, sfx_ui(), t, 0.5, 0.2)
        elif kind == "tick": add(buf, sfx_tick(), t, 0.6, -0.2)
        elif kind == "record": add(buf, sfx_record(), t, 0.7)
        elif kind == "servo": add(buf, sfx_servo(), t, 0.6)
        elif kind == "clank": add(buf, sfx_clank(), t, 0.7, rs.uniform(-0.5, 0.5))
        elif kind == "logo": add(buf, sfx_logo(), t, 0.8)
    ir = reverb_ir()
    wet = np.stack([signal.fftconvolve(buf[i], ir[i])[: buf.shape[1]] for i in range(2)])
    return buf + wet

def voice_track(cut):
    c = CUES[cut]; buf = np.zeros((2, int((c["duration"] + 2) * SR)))
    for vid, t in c["voice"]:
        sr, x = wavfile.read(ROOT / f"assets/voice/{vid}.wav"); x = x.astype(np.float64).T / 32768
        add(buf, x.mean(0) if x.ndim > 1 else x, t, 1.0)
    ir = reverb_ir(1.0, 5.0)
    wet = np.stack([signal.fftconvolve(buf[i], ir[i])[: buf.shape[1]] for i in range(2)])
    return buf + wet * 0.5

def mixdown(cut):
    c = CUES[cut]; L = int(c["duration"] * SR)
    m = music(cut)[:, :L]; s = sfx_track(cut)[:, :L]; v = voice_track(cut)[:, :L]
    wavfile.write(ROOT / f"assets/music/{cut}_music.wav", SR, (m / (np.abs(m).max() + 1e-9) * 0.89 * 32767).astype(np.int16).T)
    # sidechain: duck music under narration (smoothed envelope)
    venv = np.abs(v).mean(0); venv = lp(venv, 6, 1); venv = venv / (venv.max() + 1e-9)
    duck = 1 - 0.6 * np.clip(venv * 3, 0, 1)
    m = m / (np.abs(m).max() + 1e-9); s = s / (np.abs(s).max() + 1e-9); v = v / (np.abs(v).max() + 1e-9)
    mix = 0.42 * m * duck + 0.38 * s + 0.95 * v
    fade = np.ones(L); fl = int(0.35 * SR); fade[-fl:] = np.linspace(1, 0, fl); fade[:int(0.02 * SR)] = np.linspace(0, 1, int(0.02 * SR))
    mix *= fade
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)                     # soft limiter
    mix = mix / (np.abs(mix).max() + 1e-9) * 0.891              # -1 dBFS peak, no clipping
    wavfile.write(ROOT / f"renders/_{cut}_mix.wav", SR, (mix * 32767).astype(np.int16).T)
    print(cut, "peak dBFS", round(20 * np.log10(np.abs(mix).max()), 2))

for cut in (sys.argv[1:] or ["main", "short", "demo", "logo"]): mixdown(cut)
