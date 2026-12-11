// Builds the 3D world once; shot functions pose it for a given local time.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makePhone, makeLaptop } from '../components/devices.js';
import { PhoneScreen, DesktopScreen, cropTexture, maxScroll } from '../components/screens.js';
import { makeGym, makeDataSpace, makeVault, makeStudio, plateGeometry, plateMat } from '../components/environments.js';
import { clamp, lerp, prog, smooth, easeInOut, easeOut, expoOut } from '../components/util.js';

export const BENCH = [62.5, 65, 67.5, 70, 72.5, 75, 77.5, 80, 82.5, 85]; // same seeded sessions the app charts

export function createWorld(W, H) {
  const P = H > W; // portrait
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.getElementById('stage').appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  const camera = new THREE.PerspectiveCamera(P ? 58 : 34, W / H, 0.05, 200);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.7, 0.5, 0.9); composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // lights
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xc6f432, 2.6); rim.position.set(-4, 2, -3); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xdfe6f0, 0.35); fill.position.set(-3, -1, 5); scene.add(fill);
  const amb = new THREE.AmbientLight(0xffffff, 0.08); scene.add(amb);

  const gym = makeGym(); scene.add(gym);
  const data = makeDataSpace(BENCH); scene.add(data);
  const vault = makeVault(); scene.add(vault);
  const studio = makeStudio(); scene.add(studio);

  const s1 = new PhoneScreen('ios'), s2 = new PhoneScreen('android'), sd = new DesktopScreen();
  const iphone = makePhone(s1.texture, 'ios', 0x2b2d30); scene.add(iphone);
  const android = makePhone(s2.texture, 'android', 0x1b2a2e); scene.add(android);
  const laptop = makeLaptop(sd.texture); scene.add(laptop);

  // floating panels cropped from real screenshots
  const panel = (tex, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(h * tex.userData.aspect, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, side: THREE.DoubleSide }));
    scene.add(m); return m;
  };
  const panels = {
    kpi: panel(cropTexture('exercise-bench', 14, 96, 362, 78), 0.55),
    chart: panel(cropTexture('exercise-bench', 14, 178, 362, 242), 1.3),
    record: panel(cropTexture('exercise-bench', 14, 436, 362, 200), 1.1),
    today: panel(cropTexture('home', 14, 66, 362, 220), 1.0),
    stats: panel(cropTexture('home', 14, 294, 362, 92), 0.42),
    routineCard: panel(cropTexture('routines', 14, 352, 362, 228), 0.95),
    sessionStats: panel(cropTexture('history-detail', 14, 112, 362, 110), 0.5),
    plates: panel(cropTexture('plates', 14, 22, 362, 380), 1.4),
  };
  const heroPlate = new THREE.Mesh(plateGeometry(0.55, 0.09), plateMat()); scene.add(heroPlate);

  const groups = [gym, data, vault, studio, iphone, android, laptop, heroPlate, ...Object.values(panels)];
  function hideAll() { groups.forEach(g => (g.visible = false)); scene.fog = null; }
  function setOpacity(mesh, o) { mesh.material.opacity = o; mesh.visible = o > 0.003; }
  const look = new THREE.Vector3();
  function cam(px, py, pz, lx, ly, lz, roll = 0) { camera.position.set(px, py, pz); look.set(lx, ly, lz); camera.lookAt(look); camera.rotateZ(roll); }
  function phonePose(ph, x, y, z, ry, rx = 0, rz = 0, s = 1) { ph.visible = true; ph.position.set(x, y, z); ph.rotation.set(rx, ry, rz); ph.scale.setScalar(s); }
  const lights = { key, rim, fill, amb };
  function lightsDefault() { key.intensity = 2.2; rim.intensity = 2.6; fill.intensity = 0.5; amb.intensity = 0.08; rim.color.set(0xc6f432); }

  // ----------------------------------------------------------------- SHOTS
  // Each shot: (t local seconds, d duration, o options)
  const shots = {
    // S1: the digital gym — slow dolly through a vast empty gym
    gym(t, d) {
      hideAll(); lightsDefault(); gym.visible = true;
      scene.fog = new THREE.FogExp2(0x000000, 0.045);
      key.intensity = 0.6; rim.intensity = 1.2;
      const u = t / d;
      const z = lerp(16, 3.5, easeInOut(u));
      cam(Math.sin(u * 2) * 0.35, 1.5 + u * 0.6, z, Math.sin(u * 2 + 0.5) * 0.4, 2.6, z - 10, Math.sin(u * 1.3) * 0.015);
      gym.userData.plates.forEach(p => { const m = p.userData; p.position.y = m.y + Math.sin(t * m.sp * 2 + m.ph) * 0.15; p.rotation.set(Math.PI / 2 + Math.sin(t * 0.3 + m.ph) * 0.4, t * m.sp + m.ph, 0); });
      driftDust(gym.userData.dust, t, 0.12);
      gym.userData.shafts.forEach((s, i) => (s.material.uniforms.op.value = 0.09 + 0.03 * Math.sin(t * 0.8 + i)));
      bloom.strength = 0.85;
    },
    // S2: product reveal — phone emerges from darkness, rotates; push into screen
    reveal(t, d, o = {}) {
      hideAll(); lightsDefault(); amb.intensity = 0.02;
      const e = easeOut(prog(t, 0, 2.6));
      key.intensity = 2.4 * e; rim.intensity = 3.2 * e; fill.intensity = 0.4 * e;
      const ry = lerp(-2.6, 0.0, easeInOut(prog(t, 0, 4.2))) + Math.sin(t * 0.6) * 0.04 * prog(t, 4, 5);
      phonePose(iphone, 0, lerp(-0.35, 0, e), 0, ry, lerp(0.25, 0.02, e), lerp(-0.12, 0, e));
      s1.update({ a: o.screen || 'home', sa: Math.max(0, (t - 3.2) * 40) });
      const push = easeInOut(prog(t, o.pushAt ?? 4.4, d));
      const dist = (P ? 6.2 : 4.2) - push * (P ? 3.0 : 2.4);
      cam(0.25 * (1 - push), 0.1, dist, 0, 0.05, 0);
      bloom.strength = 0.55;
    },
    // S3: routines — phone left, real UI flows; real UI cards float in depth
    routines(t, d) {
      hideAll(); lightsDefault(); studio.visible = true;
      const u = t / d;
      const flow = [
        [0.0, 'routines', 0], [2.2, 'routines', 160], [2.8, 'routine', 0], [4.4, 'home', 0], [6.2, 'workout', 0],
      ];
      let st = { a: 'routines', sa: 0 };
      for (let i = 0; i < flow.length; i++) {
        const [t0, name, sc] = flow[i], nx = flow[i + 1];
        if (t >= t0 && (!nx || t < nx[0])) {
          const prev = flow[i - 1];
          const mix = prev && prev[1] !== name ? prog(t, t0, t0 + 0.55) : 1;
          const sa = name === 'routines' ? lerp(0, 220, smooth(prog(t, 0.6, 2.6))) : 0;
          st = mix < 1 ? { a: prev[1], sa: prev[1] === 'routines' ? 220 : 0, b: name, sb: sa, mix } : { a: name, sa };
        }
      }
      if (t > 2.2 && t < 2.8) st.tap = { x: 313, y: 499, p: prog(t, 2.25, 2.75) }; // "Editar" on Empuje card
      if (t > 5.4 && t < 6.2) st.tap = { x: 195, y: 233, p: prog(t, 5.5, 6.1) };              // "Empezar entrenamiento"
      s1.update(st);
      const px = P ? 0 : -0.95, py = P ? -0.35 : 0;
      phonePose(iphone, px, py + Math.sin(t * 0.7) * 0.03, 0, lerp(0.38, 0.18, u) * (P ? 0.4 : 1), -0.04, 0.0);
      const cards = [[panels.routineCard, P ? -0.75 : 0.6, P ? 1.55 : 0.6, -1.2, 0.2], [panels.today, P ? 0.7 : 1.6, P ? 1.15 : 0.3, -0.7, 2.2], [panels.stats, P ? -0.2 : 1.05, P ? 2.15 : -0.3, -1.9, 4.0]];
      cards.forEach(([m, x, y, z, at]) => { const a = easeOut(prog(t, at, at + 1.0)); setOpacity(m, a * 0.95); m.position.set(x + (1 - a) * 0.6, y + Math.sin(t * 0.8 + at) * 0.04, z); m.rotation.set(0, -0.22, 0); m.scale.setScalar(P ? 0.9 : 1); });
      cam(lerp(0.3, -0.1, u), 0.15, (P ? 6.4 : 4.6) - u * 0.5, P ? 0 : -0.1, P ? 0.35 : 0, 0);
      studio.userData.arc.visible = false; driftDust(studio.userData.dust, t, 0.05);
      bloom.strength = 0.45;
    },
    // S4a: into the progress screen
    progressScreen(t, d) {
      hideAll(); lightsDefault();
      const a = easeInOut(prog(t, 0, d));
      s1.update({ a: 'exercise-bench', sa: 0 });
      phonePose(iphone, 0, 0, 0, lerp(-0.35, 0, a), 0.05 * (1 - a));
      cam(0, lerp(0.25, 0.52, a), lerp(P ? 5.2 : 3.6, 0.75, easeOut(a)), 0, lerp(0.0, 0.48, a), 0);
      bloom.strength = 0.5;
    },
    // S4b: immersive data environment — 3D chart from the same data + real panels
    data(t, d) {
      hideAll(); lightsDefault(); data.visible = true; scene.fog = new THREE.FogExp2(0x000000, 0.06);
      const n = BENCH.length;
      data.userData.bars.forEach((b, i) => {
        const g = easeOut(prog(t, 0.2 + i * 0.16, 1.0 + i * 0.16));
        const h = Math.max(0.001, b.userData.h * g); b.scale.y = h; b.position.y = h / 2; b.userData.cap.position.set(b.position.x, h + 0.015, 0);
        b.material.opacity = 0.85 * g; b.visible = g > 0; b.userData.cap.visible = g > 0;
      });
      const draw = easeInOut(prog(t, 0.8, 3.6));
      const tube = data.userData.tube; tube.geometry.setDrawRange(0, Math.floor(tube.geometry.index.count * draw / 6) * 6);
      const cur = data.userData.curve; const hp = cur.getPoint(clamp(draw, 0.001, 1));
      data.userData.head.position.copy(hp); data.userData.head.visible = draw > 0;
      data.userData.trail.forEach((s, i) => { const u = draw - (i + 1) * 0.008; s.visible = u > 0; if (u > 0) { s.position.copy(cur.getPoint(u)); s.scale.setScalar(0.6 * (1 - i / 26)); s.material.opacity = 0.7 * (1 - i / 26); } });
      driftDust(data.userData.dust, t, 0.08);
      // real UI panels: KPI (best weight / 1RM), record card
      const show = (m, at, x, y, z, ry, s = 1) => { const a = easeOut(prog(t, at, at + 0.9)); setOpacity(m, a); m.position.set(x, y + (1 - a) * -0.3, z); m.rotation.set(0, ry, 0); m.scale.setScalar(s); };
      if (P) { show(panels.kpi, 3.4, 0, 5.4, 0.8, 0, 2.5); show(panels.record, 4.8, 0, -1.2, 1.6, 0, 1.9); }
      else { show(panels.kpi, 3.4, 1.45, 3.55, 1.2, -0.25, 1.75); show(panels.record, 4.8, -1.9, 1.85, 1.8, 0.35, 1.6); }
      const u = t / d, ang = lerp(-0.55, 0.42, easeInOut(u));
      const R = P ? 13 : lerp(9.5, 8.0, u);
      cam(Math.sin(ang) * R, lerp(1.4, 3.2, u) + (P ? 1.2 : 0), Math.cos(ang) * R, 0, P ? 2.3 : 1.9, 0);
      bloom.strength = 0.9;
    },
    // S5: privacy & offline — data flows into the device and stays there
    vault(t, d) {
      hideAll(); lightsDefault(); vault.visible = true; amb.intensity = 0.03;
      s1.update({ a: 'home', sa: 0 });
      phonePose(iphone, 0, 0, 0, Math.sin(t * 0.35) * 0.45, 0.05, 0, 0.95);
      vault.userData.shell.rotation.set(t * 0.05, t * 0.08, 0);
      vault.userData.shell.material.opacity = 0.12 + 0.18 * easeOut(prog(t, 2.0, 4.0));
      vault.userData.rings.forEach((r, i) => { r.rotation.set(Math.PI / 2 + Math.sin(t * 0.3 + i) * 0.5, t * (0.2 + i * 0.1), i); r.material.opacity = 0.55 * easeOut(prog(t, 0.5 + i * 0.4, 1.5 + i * 0.4)); });
      const f = vault.userData.flow, pos = f.geometry.attributes.position, meta = f.userData.meta;
      const target = new THREE.Vector3();
      meta.forEach((m, i) => {
        const u = clamp((t - m.d) / 2.6);
        if (u < 1) { const e = easeInOut(u); target.set(0, m.h * 0.5, 0); const p = m.s.clone().lerp(target, e); p.y += Math.sin(u * Math.PI) * 0.6; pos.setXYZ(i, p.x, p.y, p.z); }
        else { const a = m.o + (t - m.d - 2.6) * (1.2 / m.rr); pos.setXYZ(i, Math.cos(a) * m.rr * 1.3, m.h * 0.75, Math.sin(a) * m.rr * 1.3); }
      });
      pos.needsUpdate = true; f.material.opacity = 0.85;
      const u = t / d;
      cam(Math.sin(u * 0.8 - 0.4) * (P ? 7.5 : 5.8), 0.6 - u * 0.4, Math.cos(u * 0.8 - 0.4) * (P ? 7.5 : 5.8), 0, 0, 0);
      bloom.strength = 0.85;
    },
    // S6: three platforms in a dark studio; S7 convergence handled with o.converge
    trio(t, d, o = {}) {
      hideAll(); lightsDefault(); studio.visible = true; studio.userData.arc.visible = true;
      s2.update({ a: 'home', sa: 0 }); s1.update({ a: 'exercise-bench', sa: 0 }); sd.update({ a: 'home', b: 'exercise-bench', mix: prog(t, 4.5, 5.3) });
      const c = easeInOut(prog(t, o.convergeAt ?? 99, (o.convergeAt ?? 99) + 1.4));
      const intro = i => easeOut(prog(t, 0.2 + i * 0.5, 1.6 + i * 0.5));
      const L = P ? { a: [-0.85, -1.05, 1.4], l: [0, 0.65, -0.6], i: [0.85, -1.05, 1.4], ls: 0.62 } : { a: [-2.55, -0.05, 0.6], l: [0, -0.75, -0.7], i: [2.55, -0.05, 0.6], ls: 0.85 };
      const ia = intro(0), il = intro(1), ii = intro(2);
      phonePose(android, L.a[0] * (1 - c), L.a[1] + (1 - ia) * -2.5 + Math.sin(t * 0.8) * 0.04, L.a[2] * (1 - c), 0.42 + Math.sin(t * 0.45) * 0.18 + (1 - ia) * 1.6, 0, 0, (P ? 0.85 : 1) * (1 - c * 0.6));
      phonePose(iphone, L.i[0] * (1 - c), L.i[1] + (1 - ii) * -2.5 + Math.sin(t * 0.8 + 1) * 0.04, L.i[2] * (1 - c), -0.42 - Math.sin(t * 0.45 + 1) * 0.18 - (1 - ii) * 1.6, 0, 0, (P ? 0.85 : 1) * (1 - c * 0.6));
      laptop.visible = true; laptop.position.set(L.l[0], L.l[1] + (1 - il) * -3, L.l[2] * (1 - c)); laptop.rotation.set(0.0, Math.sin(t * 0.3) * 0.12, 0); laptop.scale.setScalar(L.ls * (1 - c * 0.5));
      driftDust(studio.userData.dust, t, 0.05);
      const u = t / d;
      cam(Math.sin(u * 0.6 - 0.3) * 0.5, lerp(0.9, 0.5, u), (P ? 9.6 : 8.2) - u * 0.6 + c * 1.5, 0, P ? 0.1 : 0.05, 0);
      bloom.strength = 0.5;
    },
    // Hero still: single phone on a plate (thumbnails / covers / demo)
    hero(t, d, o = {}) {
      hideAll(); lightsDefault(); studio.visible = true; studio.userData.arc.visible = true;
      s1.update(o.state ? o.state(t) : { a: o.screen || 'home', sa: o.scroll || 0 });
      const ry = (o.ry ?? -0.3) + Math.sin(t * 0.5) * 0.06;
      phonePose(iphone, o.x ?? 0, (o.y ?? 0) + Math.sin(t * 0.8) * 0.02, 0, ry, -0.03, 0, o.s ?? 1);
      heroPlate.visible = !!o.plate; heroPlate.position.set((o.x ?? 0) + 0.15, -1.25, -0.6); heroPlate.rotation.set(Math.PI / 2 - 0.25, 0, t * 0.1); heroPlate.scale.setScalar(2.6);
      driftDust(studio.userData.dust, t, 0.05);
      cam(o.cx ?? 0.25, o.cy ?? 0.1, (o.dist ?? (P ? 5.6 : 4.0)) - t * (o.push ?? 0.06), o.lx ?? 0, o.ly ?? 0, 0);
      bloom.strength = 0.45;
    },
    black() { hideAll(); camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0); },
  };
  function driftDust(p, t, speed) {
    const pos = p.geometry.attributes.position, b = p.userData.base;
    for (let i = 0; i < pos.count; i++) { pos.setY(i, b[i * 3 + 1] + ((t * speed + i * 0.0137) % 1) * 0.8); pos.setX(i, b[i * 3] + Math.sin(t * 0.3 + i) * 0.1); }
    pos.needsUpdate = true;
  }
  function render() { composer.render(); }
  return { shots, render, renderer, camera, P, maxScroll };
}
