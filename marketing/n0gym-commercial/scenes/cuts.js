// Timelines for every deliverable. Shots, typography, transitions, end card, voice & sound cues.
// Times in seconds. `speed` scales the shot's internal clock (used by the 15 s cut).
import { prog, lerp } from '../components/util.js';

const T = (id, t0, t1, html, pos, cls = 'title', extra = {}) => ({ id, t0, t1, html, pos, cls, ...extra });
const A = s => `<span class="acc">${s}</span>`;

// ---------- demo screen choreography (authentic screens; slides between them; taps where the real button is)
function demoState(t) {
  // t is time inside the hero shot (starts at 3 s of the demo)
  const segs = [
    [0, 'home', t => lerp(0, 260, prog(t, 1.4, 5.2))],
    [6, 'routines', t => lerp(0, 200, prog(t, 6.6, 8.6))],
    [8.9, 'routine', () => 0],
    [11, 'workout', () => 0],
    [16, 'exercise-bench', t => lerp(0, 330, prog(t, 17.6, 20.6))],
    [21, 'plates', t => lerp(0, 150, prog(t, 22, 23.6))],
  ];
  let i = segs.findLastIndex(s => t >= s[0]); if (i < 0) i = 0;
  const [t0, name, sc] = segs[i];
  const st = { a: name, sa: sc(t) };
  if (i > 0 && t < t0 + 0.55) { const [, pn, psc] = segs[i - 1]; return { a: pn, sa: psc(t0), b: name, sb: sc(t), mix: prog(t, t0, t0 + 0.55) }; }
  if (t > 8.3 && t < 8.9) st.tap = { x: 313, y: 719 - 200, p: prog(t, 8.3, 8.85) }; // real "Editar" button of the Empuje card
  return st;
}

export function getCut(name, P) {
  const L = P ? 'p' : 'l';
  const lower = P ? { x: 50, y: 78 } : { x: 50, y: 85 };
  const cuts = {
    // ===================================================== A/B: MAIN 60 s (16:9 and 9:16)
    main: {
      duration: 60,
      shots: [
        [0, 7, 'gym'], [7, 14, 'reveal', { pushAt: 4.0 }], [14, 22, 'routines'], [22, 24.2, 'progressScreen'],
        [24.2, 32, 'data'], [32, 41, 'vault'], [41, 50.8, 'trio', { convergeAt: 8.6 }], [50.8, 60, 'black'],
      ],
      flashes: [[7, 0.5, 'lime'], [14, 0.35, 'white'], [24.2, 0.5, 'white'], [32, 0.4, 'lime'], [41, 0.35, 'white']],
      fades: [[0, 1.2, 'in'], [49.9, 51.0, 'out']],
      logoMid: [12.5, 14.0],
      end: { t0: 51.0, mark: 51.2, word: 51.8, l1: 53.4, l2: 54.4, url: 55.6, plat: 56.2, out: 59.6, t1: 60 },
      type: [
        T('c1', 3.0, 6.7, 'EL PROGRESO<br>NO ES CASUALIDAD.', { x: 50, y: 50 }, 'big'),
        T('c2', 8.4, 11.2, P ? `ES ${A('CONTROL.')}` : `ES<br>${A('CONTROL.')}`, P ? { x: 50, y: 15 } : { x: 6, y: 50 }, 'big', P ? {} : { align: 'left' }),
        T('c3', 14.6, 18.0, 'ORGANIZA TUS RUTINAS.', P ? lower : { x: 66, y: 82 }),
        T('c4', 18.2, 21.8, `ENTRENA CON ${A('UN PLAN.')}`, P ? lower : { x: 66, y: 82 }),
        T('c5', 22.3, 25.6, 'REGISTRA CADA SESIÓN.', lower),
        T('c6', 25.8, 28.7, `MIDE TU ${A('EVOLUCIÓN.')}`, lower),
        T('c7', 28.9, 31.8, `SUPERA ${A('TUS MARCAS.')}`, lower),
        T('c8', 32.4, 35.4, `TUS DATOS.<br>${A('TU DISPOSITIVO.')}`, lower),
        T('c9', 35.6, 37.1, 'SIN CUENTAS.', lower, 'title', { fi: 0.35, fo: 0.3 }),
        T('c10', 37.2, 38.7, 'SIN REGISTROS.', lower, 'title', { fi: 0.35, fo: 0.3 }),
        T('c11', 38.8, 40.9, `FUNCIONA ${A('SIN CONEXIÓN.')}`, lower, 'title', { fi: 0.35 }),
        T('k1', 41.9, 49.8, 'ANDROID.', P ? { x: 33, y: 71 } : { x: 21, y: 76 }, 'label'),
        T('k2', 43.0, 49.8, 'WEB.', P ? { x: 50, y: 28 } : { x: 50, y: 74 }, 'label'),
        T('k3', 42.4, 49.8, 'IPHONE.', P ? { x: 67, y: 71 } : { x: 79, y: 76 }, 'label'),
        T('k4', 45.2, 49.8, `UNA APP. ${A('TUS ENTRENAMIENTOS.')}`, P ? { x: 50, y: 84 } : { x: 50, y: 90 }, 'sub'),
      ],
      voice: [['v01', 1.2], ['v02', 3.9], ['v03', 15.0], ['v04', 23.0], ['v05', 26.0], ['v06', 29.0], ['v07', 30.4], ['v08', 34.0], ['v09', 42.4], ['v10', 52.0], ['v11', 54.0]],
      sfx: [['riser', 5.2, 1.8], ['impact', 7], ['whoosh', 13.7], ['logo', 12.5], ['ui', 16.25], ['ui', 20.0], ['whoosh', 21.7], ['ui', 23.0], ['riser', 22.4, 1.8], ['impact', 24.2],
        ['tick', 24.6], ['tick', 25.0], ['tick', 25.4], ['tick', 25.8], ['record', 29.0], ['whoosh', 31.7], ['impact', 32], ['servo', 33.5], ['whoosh', 40.7], ['impact', 41],
        ['clank', 41.4], ['clank', 41.9], ['clank', 42.4], ['riser', 49.0, 2.0], ['impact', 51.2], ['logo', 51.2], ['ui', 53.4], ['ui', 54.4]],
      music: { bpm: 100, sections: [[0, 7, 'intro'], [7, 14, 'build'], [14, 32, 'drive'], [32, 41, 'break'], [41, 50.8, 'drive2'], [50.8, 60, 'outro']] },
    },
    // ===================================================== C: SHORT 15 s (9:16)
    short: {
      duration: 15,
      shots: [[0, 2.6, 'gym', { speed: 2.4 }], [2.6, 6.2, 'reveal', { pushAt: 2.4 }], [6.2, 9.4, 'data', { speed: 2.1 }], [9.4, 11.6, 'trio', { speed: 2.0 }], [11.6, 15, 'black']],
      flashes: [[2.6, 0.4, 'lime'], [6.2, 0.4, 'white'], [9.4, 0.35, 'white']],
      fades: [[0, 0.4, 'in'], [11.1, 11.7, 'out']],
      end: { t0: 11.7, mark: 11.75, word: 12.0, l1: 12.5, l2: 12.95, url: 13.35, plat: 13.6, out: 99, t1: 15 },
      type: [
        T('s1', 0.25, 2.55, `NO ENTRENES<br>${A('A CIEGAS.')}`, { x: 50, y: 50 }, 'big', { fi: 0.35, fo: 0.3 }),
        T('s2', 3.1, 6.0, `ES ${A('CONTROL.')}`, { x: 50, y: 15 }, 'big', { fi: 0.4, fo: 0.3 }),
        T('s3', 6.5, 9.2, `SUPERA ${A('TUS MARCAS.')}`, lower, 'title', { fi: 0.35, fo: 0.3 }),
        T('s4', 9.6, 11.5, `ANDROID · IPHONE · ${A('WEB')}`, { x: 50, y: 84 }, 'title', { fi: 0.3, fo: 0.3 }),
      ],
      voice: [['v01', 0.35], ['v05', 3.3], ['v06', 6.6], ['v09', 9.55], ['v11', 11.05]],
      sfx: [['impact', 2.6], ['whoosh', 2.4], ['ui', 4.6], ['impact', 6.2], ['tick', 6.6], ['tick', 6.9], ['record', 7.6], ['whoosh', 9.2], ['clank', 9.6], ['clank', 10.0], ['riser', 10.0, 1.6], ['impact', 11.75], ['logo', 11.75]],
      music: { bpm: 100, sections: [[0, 2.6, 'build'], [2.6, 11.6, 'drive'], [11.6, 15, 'outro']] },
    },
    // ===================================================== D: PRODUCT DEMO 30 s (16:9)
    demo: {
      duration: 30,
      shots: [[0, 3, 'reveal', { pushAt: 99 }], [3, 27.2, 'hero', { x: 0.95, ry: -0.32, cx: 0.55, lx: 0.45, dist: 4.1, push: 0.012, state: demoState, plate: false }], [27.2, 30, 'black']],
      flashes: [[3, 0.35, 'white']],
      fades: [[0, 0.8, 'in'], [26.7, 27.3, 'out']],
      end: { t0: 27.3, mark: 27.35, word: 27.6, l1: 28.0, l2: 28.3, url: 28.6, plat: 28.8, out: 99, t1: 30 },
      type: [
        T('d0', 0.6, 2.9, `N0GYM · ${A('DEMO')}`, { x: 23, y: 50 }, 'title'),
        ...[[3.2, 8.9, 'INICIO', 'ENTRENA HOY', 'Te propone la rutina que más tiempo<br>llevas sin hacer, con tu racha semanal,<br>sesiones del mes y volumen.'],
          [9.0, 13.9, 'RUTINAS', 'TUS RUTINAS', 'Crea, edita, duplica y organiza<br>series, repeticiones y peso.'],
          [14.0, 18.9, 'ENTRENAMIENTO', 'CADA SERIE CUENTA', 'Registra peso y repeticiones.<br>Ve tu sesión anterior al lado.'],
          [19.0, 23.9, 'PROGRESO', 'MEJOR MARCA · 1RM', 'Gráfica del peso máximo por sesión,<br>1RM estimado y etiqueta de récord.'],
          [24.0, 27.0, 'HERRAMIENTAS', 'CALCULADORA DE DISCOS', 'Qué discos poner en cada lado<br>de la barra.']]
          .flatMap(([a, b, k, h, s], i) => [T('dk' + i, a, b, k, { x: 8, y: 36 }, 'kicker', { align: 'left' }), T('dh' + i, a + 0.1, b, h, { x: 8, y: 46 }, 'title', { align: 'left' }), T('ds' + i, a + 0.25, b, s, { x: 8, y: 60 }, 'body', { align: 'left' })]),
      ],
      voice: [['v01', 0.5], ['v07', 3.4], ['v03', 9.3], ['v04', 14.3], ['v05', 19.3], ['v06', 21.0], ['v11', 25.9]],
      sfx: [['impact', 3], ['whoosh', 8.8], ['ui', 11.3], ['whoosh', 11.8], ['ui', 16.2], ['whoosh', 18.8], ['record', 21.5], ['whoosh', 23.8], ['impact', 27.35], ['logo', 27.35]],
      music: { bpm: 100, sections: [[0, 3, 'build'], [3, 27.2, 'drive'], [27.2, 30, 'outro']] },
    },
    // ===================================================== NEW YEAR 2027 REELS (9:16)
    ny15: {
      duration: 15,
      shots: [[0, 3, 'gym', { speed: 2.2 }], [3, 6.4, 'reveal', { pushAt: 2.4 }], [6.4, 9.6, 'data', { speed: 2.0 }], [9.6, 11.7, 'trio', { speed: 2.0 }], [11.7, 15, 'black']],
      flashes: [[3, 0.45, 'lime'], [6.4, 0.4, 'white'], [9.6, 0.35, 'white']],
      fades: [[0, 0.4, 'in'], [11.2, 11.8, 'out']],
      end: { t0: 11.8, mark: 11.85, word: 12.1, l1: 12.6, l2: 13.0, url: 13.4, plat: 13.65, out: 99, t1: 15 },
      endText: { l1: 'ESTE AÑO, NO ENTRENES A CIEGAS.', l2: 'ENTRENA CON CONTROL.' },
      type: [
        T('y1', 0.15, 2.9, '2027', { x: 50, y: 46 }, 'year', { fi: 0.5, fo: 0.35, track: 0.02 }),
        T('y2', 3.2, 4.75, 'NUEVO AÑO.', { x: 50, y: 15 }, 'big', { fi: 0.3, fo: 0.25 }),
        T('y3', 4.8, 6.3, `NUEVOS ${A('OBJETIVOS.')}`, { x: 50, y: 15 }, 'big', { fi: 0.3, fo: 0.25 }),
        T('y4', 6.7, 9.4, `ESTE AÑO,<br>${A('MIDE TU PROGRESO.')}`, lower, 'title', { fi: 0.35, fo: 0.3 }),
        T('y5', 9.8, 11.6, `ANDROID · IPHONE · ${A('WEB')}`, { x: 50, y: 84 }, 'title', { fi: 0.3, fo: 0.3 }),
      ],
      voice: [['n01', 0.35], ['n02', 6.8], ['v09', 9.75], ['n03', 12.2]],
      sfx: [['riser', 3, 2.6], ['impact', 3], ['whoosh', 4.8], ['ui', 5.4], ['impact', 6.4], ['tick', 6.8], ['tick', 7.1], ['record', 8.2], ['whoosh', 9.4], ['clank', 9.8], ['clank', 10.2], ['riser', 11.8, 1.4], ['impact', 11.85], ['logo', 11.85]],
      music: { bpm: 100, sections: [[0, 3, 'build'], [3, 11.7, 'drive'], [11.7, 15, 'outro']] },
    },
    ny30: {
      duration: 30,
      shots: [[0, 4, 'gym', { speed: 1.7 }], [4, 9, 'reveal', { pushAt: 3.6 }], [9, 15, 'routines', { speed: 1.35 }], [15, 21, 'data', { speed: 1.35 }], [21, 25, 'vault', { speed: 1.6 }], [25, 27, 'trio', { speed: 2.2 }], [27, 30, 'black']],
      flashes: [[4, 0.5, 'lime'], [9, 0.35, 'white'], [15, 0.4, 'white'], [21, 0.4, 'lime'], [25, 0.35, 'white']],
      fades: [[0, 0.6, 'in'], [26.5, 27.1, 'out']],
      end: { t0: 27.1, mark: 27.15, word: 27.4, l1: 27.8, l2: 28.15, url: 28.5, plat: 28.7, out: 99, t1: 30 },
      endText: { l1: 'ESTE AÑO, NO ENTRENES A CIEGAS.', l2: 'ENTRENA CON CONTROL.' },
      type: [
        T('z1', 0.3, 3.9, '2027', { x: 50, y: 46 }, 'year', { fi: 0.7, fo: 0.4, track: 0.02 }),
        T('z2', 4.5, 6.6, 'NUEVO AÑO.', { x: 50, y: 15 }, 'big', { fi: 0.35, fo: 0.3 }),
        T('z3', 6.7, 8.9, `NUEVOS ${A('OBJETIVOS.')}`, { x: 50, y: 15 }, 'big', { fi: 0.35, fo: 0.3 }),
        T('z4', 9.3, 14.8, `UN PLAN PARA<br>${A('CADA ENTRENO.')}`, lower, 'title'),
        T('z5', 15.3, 18.1, `ESTE AÑO,<br>${A('MIDE TU PROGRESO.')}`, lower, 'title', { fi: 0.4 }),
        T('z6', 18.2, 20.9, `SUPERA ${A('TUS MARCAS.')}`, lower, 'title', { fi: 0.4 }),
        T('z7', 21.3, 24.9, `SIN CUENTAS.<br>${A('SIN CONEXIÓN.')}`, lower, 'title', { fi: 0.4 }),
        T('z8', 25.2, 26.9, `ANDROID · IPHONE · ${A('WEB')}`, { x: 50, y: 84 }, 'title', { fi: 0.3, fo: 0.3 }),
      ],
      voice: [['n01', 0.6], ['v03', 9.6], ['n02', 15.4], ['v06', 18.6], ['v08', 21.0], ['n03', 27.6]],
      sfx: [['riser', 4, 3.0], ['impact', 4], ['whoosh', 8.8], ['ui', 11.6], ['ui', 13.4], ['impact', 15], ['tick', 15.4], ['tick', 15.8], ['tick', 16.2], ['record', 18.7], ['whoosh', 20.8], ['impact', 21], ['servo', 22], ['whoosh', 24.8], ['clank', 25.3], ['clank', 25.7], ['riser', 27.1, 1.6], ['impact', 27.15], ['logo', 27.15]],
      music: { bpm: 100, sections: [[0, 4, 'build'], [4, 21, 'drive'], [21, 25, 'break'], [25, 27, 'drive2'], [27, 30, 'outro']] },
    },
    // ===================================================== STILLS (thumbnail / covers): render at t = 2
    thumb: {
      duration: 3, shots: [[0, 3, 'hero', { x: P ? 0 : 1.0, y: P ? -0.35 : 0, ry: -0.42, cx: P ? 0 : 0.6, lx: P ? 0 : 0.5, ly: P ? 0.25 : 0, dist: P ? 2.9 : 3.9, push: 0, screen: 'exercise-bench' }]],
      flashes: [], fades: [], end: { t0: 99, t1: 99 },
      type: [T('th1', 0, 9, `NO ENTRENES<br>A CIEGAS.<br>${A('ENTRENA CON<br>CONTROL.')}`, P ? { x: 50, y: 16 } : { x: 7, y: 47 }, 'big', { align: P ? 'center' : 'left', track: 0.04, fi: 0.01 }),
        T('th2', 0, 9, `N0GYM · ${A('ANDROID · IPHONE · WEB')}`, P ? { x: 50, y: 90 } : { x: 7, y: 84 }, 'sub', { align: P ? 'center' : 'left', fi: 0.01 })],
      voice: [], sfx: [], music: { bpm: 100, sections: [] },
    },
    cover: {
      duration: 3, shots: [[0, 3, 'trio', {}]], flashes: [], fades: [], end: { t0: 99, t1: 99 },
      type: [], voice: [], sfx: [], music: { bpm: 100, sections: [] },
    },
    // ===================================================== E: LOGO ANIMATION 6 s
    logo: {
      duration: 6, shots: [[0, 6, 'black']], flashes: [], fades: [],
      end: { t0: 0, mark: 0.3, word: 0.9, l1: 2.0, l2: 2.6, url: 3.2, plat: 3.5, out: 5.6, t1: 6 }, type: [],
      voice: [], sfx: [['riser', 0, 0.4], ['impact', 0.3], ['logo', 0.3]], music: { bpm: 100, sections: [[0, 6, 'outro']] },
    },
  };
  return cuts[name];
}
