// Procedural environments. Everything is generated geometry: no stock footage, no people.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ACCENT_HEX, rng } from './util.js';

const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();

// Weight plate, lathed profile (radius r)
export function plateGeometry(r = 0.45, th = 0.07) {
  const pts = [[0.03, -th * 0.45], [0.06, -th * 0.45], [0.07, -th * 0.6], [0.11, -th * 0.6], [0.12, -th * 0.35], [r * 0.82, -th * 0.35], [r * 0.86, -th * 0.5], [r, -th * 0.5], [r, th * 0.5], [r * 0.86, th * 0.5], [r * 0.82, th * 0.35], [0.12, th * 0.35], [0.11, th * 0.6], [0.07, th * 0.6], [0.06, th * 0.45], [0.03, th * 0.45]];
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 72);
}
export const plateMat = () => new THREE.MeshPhysicalMaterial({ color: 0x15161a, metalness: 0.9, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 });
export const chromeMat = () => new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 1, roughness: 0.15 });

export function particles(n, box, size, color = 0xffffff, seed = 7) {
  const r = rng(seed), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (r() - 0.5) * box[0]; pos[i * 3 + 1] = r() * box[1]; pos[i * 3 + 2] = (r() - 0.5) * box[2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ size, map: glowTex, color, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const p = new THREE.Points(g, m); p.userData.base = pos.slice(); return p;
}

export function makeGym() {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 90), new THREE.MeshStandardMaterial({ color: 0x0b0c0d, metalness: 0.85, roughness: 0.28 }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -20; g.add(floor);
  const ceil = floor.clone(); ceil.material = new THREE.MeshStandardMaterial({ color: 0x050506, metalness: 0.5, roughness: 0.6 }); ceil.rotation.x = Math.PI / 2; ceil.position.y = 9; g.add(ceil);
  const pillarMat = new THREE.MeshPhysicalMaterial({ color: 0x101114, metalness: 0.9, roughness: 0.3, clearcoat: 0.5 });
  const strip = new THREE.MeshBasicMaterial({ color: ACCENT_HEX, toneMapped: false });
  const stripDim = new THREE.MeshBasicMaterial({ color: 0x3a4a10, toneMapped: false });
  for (let i = 0; i < 12; i++) {
    const z = 14 - i * 6;
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 9, 1.2), pillarMat); p.position.set(sx * 7.5, 4.5, z); g.add(p);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, 7.5, 0.04), strip); s.position.set(sx * 6.88, 4.5, z + 0.62); g.add(s);
      // wall panels between pillars
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.3, 9, 4.8), new THREE.MeshStandardMaterial({ color: 0x0a0b0c, metalness: 0.7, roughness: 0.5 })); w.position.set(sx * 8.2, 4.5, z - 3); g.add(w);
      const ws = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 4.6), stripDim); ws.position.set(sx * 8.04, 1.0, z - 3); g.add(ws);
      // power rack + barbell
      if (i % 2 === 0) g.add(rack(sx * 4.6, z - 3, sx));
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(15, 0.5, 0.6), pillarMat); beam.position.set(0, 8.7, z); g.add(beam);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(12, 0.04, 0.04), strip); bl.position.set(0, 8.43, z); g.add(bl);
  }
  for (const sx of [-1, 1]) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 90), strip); fl.position.set(sx * 2.6, 0.01, -20); g.add(fl);
    const cl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 90), strip); cl.position.set(sx * 3.2, 8.9, -20); g.add(cl);
  }
  // volumetric light shafts (additive cones)
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { color: { value: new THREE.Color(0xd8f56a) }, op: { value: 0.11 } },
    vertexShader: 'varying float vy; varying vec3 vN; varying vec3 vV; void main(){ vy=uv.y; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 color; uniform float op; varying float vy; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(abs(dot(vN,vV)),1.5); gl_FragColor=vec4(color, op*vy*f); }',
  });
  g.userData.shafts = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 2.2, 9, 32, 1, true), shaftMat); s.position.set(0, 4.5, 8 - i * 9); g.add(s); g.userData.shafts.push(s);
  }
  // pools of light on the floor under each shaft
  for (let i = 0; i < 6; i++) {
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), new THREE.MeshBasicMaterial({ map: glowTex, color: 0x6f8a1a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.02, 8 - i * 9); g.add(pool);
  }
  // suspended weight plates
  const pg = plateGeometry(0.55, 0.09), pm = plateMat();
  g.userData.plates = [];
  const r = rng(3);
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(pg, pm);
    const z = 10 - i * 3.6, x = (r() - 0.5) * 5, y = 2.2 + r() * 3.6;
    m.position.set(x, y, z); m.userData = { x, y, z, ph: r() * 6.28, sp: 0.15 + r() * 0.25, s: 0.7 + r() * 0.8 };
    m.scale.setScalar(m.userData.s); g.add(m); g.userData.plates.push(m);
  }
  const dust = particles(2600, [14, 9, 60], 0.05, 0xdfe7c8, 11); dust.position.z = -14; g.add(dust); g.userData.dust = dust;
  return g;
}
function rack(x, z, side) {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, metalness: 0.9, roughness: 0.35 });
  for (const dx of [-0.6, 0.6]) for (const dz of [-1.1, 1.1]) { const u = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.6, 0.09), m); u.position.set(dx, 1.3, dz); g.add(u); }
  for (const dz of [-1.1, 1.1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.09, 0.09), m); t.position.set(0, 2.6, dz); g.add(t); }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.9, 16), chromeMat()); bar.rotation.x = Math.PI / 2; bar.position.set(0, 1.45, 0); g.add(bar);
  const pg = plateGeometry(0.4, 0.07), pm = plateMat();
  for (const dz of [-1.25, -1.33, 1.25, 1.33]) { const p = new THREE.Mesh(pg, pm); p.rotation.x = Math.PI / 2; p.position.set(0, 1.45, dz); g.add(p); }
  g.position.set(x, 0, z); g.rotation.y = side * 0.0;
  return g;
}

// Data space: lime grid + 3D progression built from the same session data shown in the app.
export function makeDataSpace(values) {
  const g = new THREE.Group();
  const grid = new THREE.GridHelper(60, 60, 0x4a5c12, 0x1c2208); grid.material.transparent = true; grid.material.opacity = 0.7; g.add(grid);
  const n = values.length, min = Math.min(...values) - 5, max = Math.max(...values);
  const pts = values.map((v, i) => new THREE.Vector3((i - (n - 1) / 2) * 0.9, 0.3 + ((v - min) / (max - min)) * 3.2, 0));
  const barMat = new THREE.MeshStandardMaterial({ color: 0x1a1f0b, metalness: 0.5, roughness: 0.6, transparent: true, opacity: 0.85, envMapIntensity: 0.4 });
  const capMat = new THREE.MeshBasicMaterial({ color: ACCENT_HEX, toneMapped: false });
  g.userData.bars = pts.map(p => {
    const b = new THREE.Mesh(new RoundedBoxGeometry(0.5, 1, 0.5, 3, 0.04), barMat.clone()); b.position.set(p.x, 0, 0); g.add(b);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.03, 0.52), capMat); g.add(cap); b.userData = { h: p.y, cap }; return b;
  });
  const curve = new THREE.CatmullRomCurve3(pts.map(p => p.clone().add(new THREE.Vector3(0, 0.25, 0))), false, 'catmullrom', 0.2);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 400, 0.025, 12, false), new THREE.MeshBasicMaterial({ color: ACCENT_HEX, toneMapped: false }));
  g.add(tube); g.userData.tube = tube; g.userData.curve = curve;
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xe6ff8a, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  head.scale.setScalar(0.8); g.add(head); g.userData.head = head;
  const trail = []; for (let i = 0; i < 26; i++) { const s = head.clone(); s.material = head.material.clone(); g.add(s); trail.push(s); } g.userData.trail = trail;
  const dust = particles(1500, [30, 10, 30], 0.04, 0xc6f432, 21); dust.position.y = -1; dust.material.opacity = 0.5; g.add(dust); g.userData.dust = dust;
  return g;
}

// Secure local data environment: shell, rings and particles flowing INTO the device.
export function makeVault() {
  const g = new THREE.Group();
  const shell = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(2.3, 1)), new THREE.LineBasicMaterial({ color: ACCENT_HEX, transparent: true, opacity: 0.22 }));
  g.add(shell); g.userData.shell = shell;
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.45 + i * 0.25, 0.006, 8, 180), new THREE.MeshBasicMaterial({ color: i === 1 ? ACCENT_HEX : 0x8a8f96, transparent: true, opacity: 0.6, toneMapped: false }));
    g.add(r); rings.push(r);
  }
  g.userData.rings = rings;
  const N = 900, r = rng(5), pos = new Float32Array(N * 3), meta = [];
  for (let i = 0; i < N; i++) { const th = r() * 6.283, ph = Math.acos(2 * r() - 1), R = 5 + r() * 6; meta.push({ s: new THREE.Vector3(R * Math.sin(ph) * Math.cos(th), R * Math.cos(ph), R * Math.sin(ph) * Math.sin(th)), d: r() * 3.5, o: r() * 6.28, rr: 0.15 + r() * 0.75, h: (r() - 0.5) * 1.5 }); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.06, map: glowTex, color: 0xd9ff6a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.userData.meta = meta; g.add(pts); g.userData.flow = pts;
  return g;
}

export function makeStudio() {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: 0x0c0d0e, metalness: 0.8, roughness: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6; g.add(floor);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshBasicMaterial({ map: glowTex, color: 0x2e3a0c, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = -1.59; g.add(pool);
  const arc = new THREE.Mesh(new THREE.TorusGeometry(7, 0.02, 8, 200, Math.PI), new THREE.MeshBasicMaterial({ color: ACCENT_HEX, toneMapped: false }));
  arc.position.set(0, -1.6, -5); g.add(arc); g.userData.arc = arc;
  const dust = particles(900, [20, 8, 14], 0.035, 0xffffff, 31); dust.position.set(0, -1.6, -2); dust.material.opacity = 0.35; g.add(dust); g.userData.dust = dust;
  return g;
}
export { glowTex };
