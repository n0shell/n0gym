// Procedural 3D devices: generic premium smartphones (iOS-style / Android-style) and a laptop.
// Unbranded hardware: no manufacturer logos. Screens are mapped with exact UVs onto rounded rectangles.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function roundedRectShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
export function screenGeometry(w, h, r) {
  const g = new THREE.ShapeGeometry(roundedRectShape(w, h, r), 24);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}

export function makePhone(screenTexture, kind = 'ios', frameColor = 0x2a2c2e) {
  const g = new THREE.Group();
  const W = 0.78, H = 0.78 * (888 / 390) * 0.99 + 0.06, D = 0.085;
  const sw = 0.72, sh = sw * (888 / 390);
  const H2 = sh + 0.075;
  const frame = new THREE.Mesh(new RoundedBoxGeometry(W, H2, D, 8, 0.1),
    new THREE.MeshPhysicalMaterial({ color: frameColor, metalness: 1, roughness: kind === 'ios' ? 0.3 : 0.38, clearcoat: 0.15, clearcoatRoughness: 0.4 }));
  frame.material.envMapIntensity = 0.35;
  g.add(frame);
  const glass = new THREE.Mesh(screenGeometry(W - 0.02, H2 - 0.02, 0.095),
    new THREE.MeshBasicMaterial({ color: 0x020203 }));
  glass.position.z = D / 2 + 0.0005; g.add(glass);
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false, transparent: true });
  const screen = new THREE.Mesh(screenGeometry(sw, sh, 0.075), screenMat);
  screen.position.z = D / 2 + 0.0015; g.add(screen);
  // front camera: island (ios) or punch-hole (android)
  const blk = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const cam = kind === 'ios'
    ? new THREE.Mesh(screenGeometry(0.2, 0.055, 0.0275), blk)
    : new THREE.Mesh(new THREE.CircleGeometry(0.018, 24), blk);
  cam.position.set(0, sh / 2 - (kind === 'ios' ? 0.045 : 0.04), D / 2 + 0.002); g.add(cam);
  // back: camera module
  const back = new THREE.Group();
  const modMat = new THREE.MeshPhysicalMaterial({ color: frameColor, metalness: 0.9, roughness: 0.25, clearcoat: 0.3, envMapIntensity: 0.4 });
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x05060a, metalness: 0.2, roughness: 0.05, clearcoat: 1 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 1, roughness: 0.25 });
  if (kind === 'ios') {
    const mod = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.32, 0.03, 6, 0.07), modMat); mod.position.set(-0.18, H2 / 2 - 0.22, -D / 2 - 0.01); back.add(mod);
    [[-0.25, 0.07], [-0.11, 0.07], [-0.18, -0.07]].forEach(([x, y]) => addLens(back, x, H2 / 2 - 0.22 + y, -D / 2 - 0.03, 0.05));
  } else {
    const mod = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.14, 0.03, 6, 0.06), modMat); mod.position.set(0, H2 / 2 - 0.2, -D / 2 - 0.01); back.add(mod);
    [-0.17, 0, 0.17].forEach(x => addLens(back, x, H2 / 2 - 0.2, -D / 2 - 0.03, 0.045));
  }
  function addLens(parent, x, y, z, r) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.02, 32), ringMat); ring.rotation.x = Math.PI / 2; ring.position.set(x, y, z); parent.add(ring);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.022, 32), lensMat); lens.rotation.x = Math.PI / 2; lens.position.set(x, y, z - 0.002); parent.add(lens);
  }
  g.add(back);
  // side buttons
  const btnMat = frame.material;
  const b1 = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.16, 0.03, 2, 0.005), btnMat); b1.position.set(W / 2 + 0.004, 0.3, 0); g.add(b1);
  const b2 = b1.clone(); b2.position.set(kind === 'ios' ? -W / 2 - 0.004 : W / 2 + 0.004, kind === 'ios' ? 0.35 : 0.08, 0); g.add(b2);
  g.userData = { screen, screenMat, width: W, height: H2 };
  return g;
}

export function makeLaptop(screenTexture) {
  const g = new THREE.Group();
  const alu = new THREE.MeshPhysicalMaterial({ color: 0x3a3d41, metalness: 1, roughness: 0.3, clearcoat: 0.3 });
  const W = 3.0, Dp = 2.05;
  const base = new THREE.Mesh(new RoundedBoxGeometry(W, 0.07, Dp, 6, 0.03), alu); base.position.set(0, 0.035, Dp / 2); g.add(base);
  // keyboard well + trackpad
  const kb = document.createElement('canvas'); kb.width = 1024; kb.height = 420; const c = kb.getContext('2d');
  c.fillStyle = '#16171a'; c.fillRect(0, 0, 1024, 420);
  for (let r = 0; r < 6; r++) for (let k = 0; k < 14; k++) { c.fillStyle = '#0a0a0b'; c.fillRect(10 + k * 72.4, 10 + r * 68, 64, 60); }
  const kt = new THREE.CanvasTexture(kb); kt.colorSpace = THREE.SRGBColorSpace;
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.07), new THREE.MeshStandardMaterial({ map: kt, roughness: 0.7 }));
  keys.rotation.x = -Math.PI / 2; keys.position.set(0, 0.0705, 0.62); g.add(keys);
  const pad = new THREE.Mesh(screenGeometry(1.1, 0.68, 0.04), new THREE.MeshPhysicalMaterial({ color: 0x34373b, metalness: 0.9, roughness: 0.35 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.0706, 1.6); g.add(pad);
  // lid (hinged at z=0)
  const lid = new THREE.Group(); g.add(lid);
  const LH = 1.95;
  const shell = new THREE.Mesh(new RoundedBoxGeometry(W, LH, 0.05, 6, 0.025), alu); shell.position.set(0, LH / 2, -0.025); lid.add(shell);
  const bezel = new THREE.Mesh(screenGeometry(W - 0.03, LH - 0.03, 0.06), new THREE.MeshPhysicalMaterial({ color: 0x030303, roughness: 0.05, clearcoat: 1 }));
  bezel.position.set(0, LH / 2, 0.0015); lid.add(bezel);
  const sw = W - 0.14, sh = sw / 1.6;
  const screen = new THREE.Mesh(screenGeometry(sw, sh, 0.02), new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false }));
  screen.position.set(0, LH / 2 + 0.035, 0.003); lid.add(screen);
  lid.rotation.x = -0.2; // opened ~ 101°
  g.userData = { lid, screen };
  return g;
}
