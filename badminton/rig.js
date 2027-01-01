// น้องยาดี 3 มิติ: สร้างโครงกระดูกจากโมเดลเดิม (nyd-model.js) ให้มีหลายตัวในฉากเดียว
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {prepare, wear} from './cloth.js';
const DEG = Math.PI / 180, V = a => new T.Vector3(...a);
const J = {
  R: {sh: [.44, 1.76, -.04], el: [.55, 1.45, -.04], wr: [.63, 1.17, -.04]},
  L: {sh: [-.44, 1.76, -.04], el: [-.55, 1.45, -.04], wr: [-.63, 1.17, -.04]}, hip: .95, neck: 1.9, flower: [0, 2.95, .05]};
export const SIZE = .55;
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const GROUPS = {body: ['Leaf hood', 'Leaf playsuit', 'Leaf binding'], leaf: ['Spring leaf', 'Tea leaf'], flower: ['Sakura blush', 'Sakura hems'], boot: ['Boots', 'Boot edge']};
const MID = .6, lum = c => .2126 * c.r + .7152 * c.g + .0722 * c.b;
let model;
export async function loadModel() {
  const bin = atob(window.NYD_GLB), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  window.NYD_GLB = null;
  model = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buf.buffer, '')).scene;
  model.scale.setScalar(19.5); model.updateMatrixWorld(true);
}
const nCache = new Map();
function neutral(tex) {   // เก็บลายเส้นใบไม้ไว้ แต่ตัดสีออก เพื่อย้อมสีชุดใหม่
  if (nCache.has(tex.source)) return nCache.get(tex.source);
  const im = tex.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), px = d.data, L = new Float32Array(px.length / 4), col = new T.Color(); let sum = 0;
  for (let i = 0; i < L.length; i++) { L[i] = lum(col.setRGB(px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255, T.SRGBColorSpace)); sum += L[i]; }
  const k = MID * L.length / sum;
  for (let i = 0; i < L.length; i++) { const v = Math.min(1, L[i] * k); col.setRGB(v, v, v).convertLinearToSRGB(); px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = col.r * 255; }
  g.putImageData(d, 0, 0); const t = tex.clone(); t.source = new T.Source(c); t.needsUpdate = true; nCache.set(tex.source, t); return t;
}
function worldGeometry(m) {
  const g = new T.BufferGeometry();
  for (const [name, a] of Object.entries(m.geometry.attributes)) { const out = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c); g.setAttribute(name, new T.BufferAttribute(out, a.itemSize)); }
  g.setIndex(Array.from(m.geometry.index.array)); g.applyMatrix4(m.matrixWorld); return g;
}
function splitX(g) {
  const idx = g.index.array, pos = g.attributes.position, out = {L: [], R: []};
  for (let i = 0; i < idx.length; i += 3) out[pos.getX(idx[i]) + pos.getX(idx[i + 1]) + pos.getX(idx[i + 2]) < 0 ? 'L' : 'R'].push(idx[i], idx[i + 1], idx[i + 2]);
  return ['L', 'R'].map(s => { const h = g.clone(); h.setIndex(out[s]); return h.toNonIndexed(); });
}
const std = (c, o = {}) => new T.MeshStandardMaterial({color: c, roughness: .4, ...o});
export function racket(col) {
  const g = new T.Group(), add = (geo, m, y) => { const o = new T.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); return o; };
  add(new T.CylinderGeometry(.05, .055, .42, 12), std('#f4f1e6', {roughness: .8}), .1);
  add(new T.CylinderGeometry(.018, .022, .72, 8), std('#2a2f3a', {metalness: .5}), .64);
  const rim = add(new T.TorusGeometry(.31, .026, 10, 40), std(col, {metalness: .3, roughness: .25}), 1.36); rim.scale.y = 1.22;
  const q = []; for (let i = -5; i <= 5; i++) { const k = i / 6, w = .31 * Math.sqrt(1 - k * k); q.push(k * .31, 1.36 - w * 1.22, 0, k * .31, 1.36 + w * 1.22, 0, -w, 1.36 + k * .378, 0, w, 1.36 + k * .378, 0); }
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(q, 3)); g.add(new T.LineSegments(lg, new T.LineBasicMaterial({color: '#ffffff', transparent: true, opacity: .8})));
  g.userData.rim = rim.material; return g;
}
export const KEY = (K, t) => { if (t <= K[0][0]) return K[0].slice(1); for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const a = K[i - 1], b = K[i], q = ss(a[0], b[0], t); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * q); } return K[K.length - 1].slice(1); };
  // เวลา 0.10 วินาที = จังหวะกระทบลูก : [เวลา, แกว่ง, งอ, กาง, บิดตัว, กระโดด, ก้ม]
export const SWING = {
    over: [[0, 75, 60, 30, 0, 0, 0], [.05, 205, 50, 30, -28, .12, -6], [.1, 168, 6, 8, 6, .3, 4], [.19, 70, 10, -8, 26, .2, 14], [.3, 30, 20, 0, 14, 0, 8], [.42, 75, 60, 30, 0, 0, 0]],
    under: [[0, 75, 60, 30, 0, 0, 0], [.05, -35, 10, 35, -20, 0, 8], [.1, 48, 12, 30, 4, 0, 14], [.2, 135, 20, 10, 20, 0, 4], [.42, 75, 60, 30, 0, 0, 0]],
    side: [[0, 75, 60, 30, 0, 0, 0], [.05, 70, 8, 95, -35, 0, 4], [.1, 82, 4, 50, 4, 0, 6], [.19, 92, 6, -30, 32, 0, 6], [.42, 75, 60, 30, 0, 0, 0]],
    back: [[0, 75, 60, 30, 0, 0, 0], [.05, 80, 20, -50, 40, 0, 4], [.1, 88, 4, -20, 20, 0, 6], [.2, 95, 4, 60, -18, 0, 2], [.42, 75, 60, 30, 0, 0, 0]],
    win: [[0, 75, 60, 30, 0, 0, 0], [.2, 175, 0, 15, 0, 0, -6], [9, 175, 0, 15, 0, 0, -6]], sad: [[0, 75, 60, 30, 0, 0, 0], [.3, 12, 12, 12, 0, 0, 22], [9, 12, 12, 12, 0, 0, 22]]};
// กรองท่าให้ต่อเนื่อง ไม้แบดจึงไม่กระตุกตอนเปลี่ยนท่า
export function smoother() { let v = null, lt = 0; return (k, t) => { const dt = t - lt; lt = t; if (!v || dt < 0 || dt > .5) return v = k.slice(); const a = 1 - Math.exp(-dt / .026); for (let i = 0; i < k.length; i++) v[i] += (k[i] - v[i]) * a; return v; }; }
export function makeRig(sc) {
  const sm = smoother();
  const root = new T.Group(), yawG = new T.Group(), leanG = new T.Group(), bowG = new T.Group(), skins = [];
  sc.add(root); root.add(yawG); leanG.position.y = J.hip; yawG.add(leanG); leanG.add(bowG); root.updateMatrixWorld(true);
  const mk = (p, w) => { const o = new T.Object3D(); p.add(o); p.updateMatrixWorld(true); o.position.copy(p.worldToLocal(w.clone())); o.updateMatrixWorld(true); return o; };
  const neck = mk(bowG, new T.Vector3(0, J.neck, 0)), flower = mk(neck, V(J.flower)), sh = {}, el = {}, hips = {}, rest = {}, mats = {}, eyes = [], mouthParts = [];
  for (const s of ['L', 'R']) {
    sh[s] = mk(bowG, V(J[s].sh)); el[s] = mk(bowG, V(J[s].el)); hips[s] = mk(leanG, new T.Vector3(s === 'L' ? -.235 : .235, J.hip, 0));
    rest[s] = {u: V(J[s].el).sub(V(J[s].sh)).normalize(), f: V(J[s].wr).sub(V(J[s].el)).normalize(), L1: V(J[s].el).distanceTo(V(J[s].sh))};
  }
  const mat = m => { if (!mats[m.name]) { const c = m.clone(); mats[m.name] = {m: c, col: c.color.clone(), map: c.map}; } return mats[m.name].m; };
  const centre = m => { m.geometry.computeBoundingBox(); const c = m.geometry.boundingBox.getCenter(new T.Vector3()); m.geometry.translate(-c.x, -c.y, -c.z); m.position.add(c); };
  const add = (to, g, mm) => { const m = new T.Mesh(g, mm); m.castShadow = true; sc.add(m); to.attach(m); m.updateMatrix(); g.applyMatrix4(m.matrix); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); g.boundingBox = g.boundingSphere = null; return m; };
  const skin = (g, mm, bones, weigh) => {
    const pos = g.attributes.position, si = new Uint16Array(pos.count * 4), sw = new Float32Array(pos.count * 4), v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) weigh(v.fromBufferAttribute(pos, i)).forEach((w, k) => { si[i * 4 + k] = k; sw[i * 4 + k] = w; });
    g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
    const m = new T.SkinnedMesh(g, mm); m.castShadow = true; m.frustumCulled = false; sc.add(m); sc.updateMatrixWorld(true); m.bind(new T.Skeleton(bones), new T.Matrix4()); skins.push(m);
  };
  const cl = []; let suitM = null;
  const meshes = [], nameOf = o => o.userData.name || o.name; model.traverse(m => m.isMesh && meshes.push(m));
  for (const m of meshes) {
    const n = nameOf(m), grp = nameOf(m.parent); if (/Backpack|Garden|Handbasket/.test(grp)) continue;
    const mm = mat(m.material), g = worldGeometry(m); g.computeBoundingBox(); const side = g.boundingBox.getCenter(new T.Vector3()).x < 0 ? 'L' : 'R';
    if (n === 'Leaf romper') { suitM = mm; cl.push({geo: g, f: 1}); } if (/^Sleeve/.test(n)) cl.push({geo: g, arm: 1, sh: V(J[side].sh), f: 1});
    if (n === 'Leaf romper') skin(g, mm, [bowG, hips.L, hips.R], v => { const leg = 1 - ss(.6, 1.02, v.y), r = ss(-.1, .1, v.x); return [1 - leg, leg * (1 - r), leg * r]; });
    else if (/^Sleeve/.test(n)) { const A = V(J[side].sh), ax = V(J[side].wr).sub(A).normalize(), a = rest[side].L1; skin(g, mm, [sh[side], el[side]], v => { const w = ss(a - .13, a + .13, v.sub(A).dot(ax)); return [1 - w, w]; }); }
    else if (['Cuffs', 'Rolled tops', 'Welt'].includes(n)) splitX(g).forEach((h, i) => { const s = i ? 'R' : 'L'; add(n === 'Cuffs' ? el[s] : hips[s], h, mm); });
    else {
      const to = /^Mitten/.test(n) ? el[side] : /Rain boots/.test(grp) ? hips[side] : /Blossom/.test(grp) ? flower : /Face|Bonnet/.test(grp) ? neck : bowG, p = add(to, g, mm);
      if (/^Eye [LR]$/.test(n)) { centre(p); eyes.push(p); } if (/smile|Tongue/i.test(n)) mouthParts.push(p);
    }
  }
  const mb = new T.Box3(); mouthParts.forEach(m => mb.expandByObject(m)); const mouth = mk(neck, mb.getCenter(new T.Vector3())); mouthParts.forEach(m => mouth.attach(m));
  // ผ้าคาดศีรษะ
  const hb = new T.Box3(); neck.traverse(o => { if (o.isMesh && o.material.name === 'Leaf hood') hb.expandByObject(o); });
  const hc = hb.getCenter(new T.Vector3()), by = 2.72, k = Math.sqrt(Math.max(.2, 1 - ((by - hc.y) / ((hb.max.y - hb.min.y) / 2)) ** 2));
  const band = mk(neck, new T.Vector3(0, by, hc.z)), bandM = std('#e23d4b', {roughness: .8}), ring = new T.Mesh(new T.TorusGeometry(1, .085, 10, 56), bandM); ring.rotation.x = Math.PI / 2; band.rotation.x = .1; band.scale.set((hb.max.x - hb.min.x) / 2 * k * .96, 1, (hb.max.z - hb.min.z) / 2 * k * .96); band.add(ring);
  // ไม้แบด ถือด้านขวาของตัวละคร (แกน -x ของโมเดล)
  const grip = mk(el.L, V(J.L.wr).add(rest.L.f.clone().multiplyScalar(.06))), rk = racket('#e23d4b'); grip.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), rest.L.f); grip.add(rk);
  // จุดเกาะเสื้อผ้า: ใช้หน่วยเดียวกับระบบชุดของเกมผู้พิทักษ์ไร่ใบยา
  root.updateMatrixWorld(true); const F = 1.605 / eyes[0].getWorldPosition(new T.Vector3()).y, an = (b, w) => { const o = new T.Object3D(); o.matrixAutoUpdate = false; o.matrix.copy(b.matrixWorld).invert().multiply(w || new T.Matrix4().makeScale(1 / F, 1 / F, 1 / F)); b.add(o); return o; };
  const up = s => { const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), rest[s].u), p = V(J[s].sh).addScaledVector(rest[s].u, .17); return new T.Matrix4().compose(p, q, new T.Vector3(1 / F, 1 / F, 1 / F)); };
  cl.forEach(c => c.f = F); const H = {g: root, cl, mat: suitM, parts: [], fid: 'yadi', fit: 0, armR: .15 * F, an: {head: an(neck), chest: an(bowG), hips: an(leanG), armL: an(sh.L, up('L')), armR: an(sh.R, up('R'))}}; prepare(H, 'yadi');
  root.scale.setScalar(SIZE);

  const qd = (s, t, o) => { const sg = s === 'L' ? -1 : 1; return new T.Vector3(sg * Math.sin(o * DEG), -Math.cos(t * DEG) * Math.cos(o * DEG), Math.sin(t * DEG) * Math.cos(o * DEG)).normalize(); };
  const arm = (s, th, bend, out, out2 = out * .6) => { const r = rest[s], S = V(J[s].sh), a = qd(s, th, out), b = qd(s, th + bend, out2), E = S.addScaledVector(a, r.L1); sh[s].quaternion.setFromUnitVectors(r.u, a); el[s].position.set(E.x, E.y - J.hip, E.z); el[s].quaternion.setFromUnitVectors(r.f, b); };
  const key = KEY, SW = SWING;
  const rig = {root, band, id: 'yadi', h: 2.15, H,
    wear(n) { wear(H, n); band.visible = n === 0 || n === 6; },
    free() { sc.remove(root, ...skins); root.traverse(o => o.geometry?.dispose()); skins.forEach(m => m.geometry.dispose()); },
    show(v) { root.visible = v; skins.forEach(m => m.visible = v); },
    // s: {x,z,yaw,run,ph,sw,st,t}
    pose(s) {
      const t = s.t, k = sm(s.sw ? key(SW[s.sw], s.st) : [75 + Math.sin(t * 3) * 3, 60, 30, 0, 0, 0], t), r = s.run, c = Math.sin(s.ph), hop = s.sw === 'win' ? Math.abs(Math.sin(t * 7)) * .35 : 0;
      root.position.set(s.x, (k[4] + Math.abs(Math.cos(s.ph)) * .07 * r + hop) , s.z);
      yawG.rotation.y = s.yaw + k[3] * DEG; yawG.scale.y = 1 + Math.sin(t * 3.2) * .008 * (1 - r);
      leanG.rotation.x = (k[5] + 7 * r + 5) * DEG; neck.rotation.x = -(k[5] * .6 + 5) * DEG; leanG.rotation.z = c * .03 * r; flower.rotation.z = Math.sin(t * 4 + s.ph) * .05;
      arm('L', k[0] + (s.sw ? 0 : c * 14 * r), k[1], k[2]);
      if (s.sw === 'win') arm('R', 170, 0, 18); else if (s.sw === 'over') arm('R', 120 - Math.min(1, s.st * 6) * 90, 20, 25); else arm('R', 40 - c * 32 * r, 50, 24);
      const spread = s.sw === 'sad' || s.sw === 'win' ? 4 : 11; hips.L.rotation.set(-c * 38 * r * DEG, 0, -spread * DEG); hips.R.rotation.set(c * 38 * r * DEG, 0, spread * DEG);
      const bl = s.sw === 'win' ? .25 : (t * .31 % 1) < .035 ? .08 : 1; eyes.forEach(e => e.scale.y = bl); mouth.scale.set(s.sw === 'sad' ? .5 : 1, s.sw === 'win' || s.sw === 'over' ? 1.15 : s.sw === 'sad' ? .25 : .72, 1);
    },
    // k: ท่า, u: เวลาในท่า (วินาที), side: 1 หรือ -1
    stretch(k, u, side, t, x = 0, z = 0) {
      const e = ss(0, 1.1, u), L = side > 0 ? 'L' : 'R', Rr = side > 0 ? 'R' : 'L', br = Math.sin(t * 1.7) * .012; rk.visible = false;
      root.position.set(x, 0, z); yawG.rotation.y = 0; yawG.scale.y = 1 + br; leanG.rotation.set(0, 0, 0); bowG.rotation.set(0, 0, 0); neck.rotation.set(0, 0, 0); neck.position.y = J.neck - J.hip; hips.L.rotation.set(0, 0, -11 * DEG); hips.R.rotation.set(0, 0, 11 * DEG); leanG.position.y = J.hip;
      const arms = (a, b) => { arm(L, ...a); arm(Rr, ...b); }, mix = (a, b) => a.map((v, i) => v + (b[i] - v) * e), idle = [8, 14, 16, 8], waist = [-10, 65, 52, -38];
      yawG.rotation.y = ({neck: 38, wrist: 52 * side, calf: 62, tri: -14 * side}[k] || 0) * DEG * e;
      if (k === 'neck') { neck.rotation.x = 30 * DEG * e; arms(mix(idle, waist), mix(idle, waist)); }
      if (k === 'side') { neck.rotation.z = side * 22 * DEG * e; arms(mix(idle, [172, 4, 46, 22]), mix(idle, waist)); }
      if (k === 'shrug') { const q = Math.max(0, Math.sin(u * Math.PI / 1.5)); arms(idle, idle); for (const s of ['L', 'R']) { sh[s].position.y = J[s].sh[1] - J.hip + q * .17; el[s].position.y += q * .17; } neck.position.y -= q * .05; }
      if (k === 'twist') { bowG.rotation.y = side * 42 * DEG * e; neck.rotation.y = side * 16 * DEG * e; arms(mix(idle, [70, 40, 8, -40]), mix(idle, [70, 40, 8, -40])); }
      if (k === 'tri') { arms(mix(idle, [176, 4, 52, -28]), mix(idle, [158, 14, 50, 18])); neck.rotation.x = 6 * DEG * e; }
      if (k === 'wrist') { arms(mix(idle, [88, 2, 4, 2]), mix(idle, [72, 16, -8, -58])); }
      if (k === 'lean') { arms(mix(idle, [178, 0, 44, 20]), mix(idle, [178, 0, 44, 20])); leanG.rotation.z = side * 19 * DEG * e; neck.rotation.z = side * 5 * DEG * e; }
      if (k === 'calf') { hips[L].rotation.x = -34 * DEG * e; hips[Rr].rotation.x = 30 * DEG * e; leanG.position.y = J.hip - .07 * e; leanG.rotation.x = 8 * DEG * e; arms(mix(idle, waist), mix(idle, waist)); }
      flower.rotation.z = Math.sin(t * 2) * .03; const bl = (t * .31 % 1) < .035 ? .08 : 1; eyes.forEach(q => q.scale.y = bl); mouth.scale.set(1, .72, 1);
    },
    hold(v) { rk.visible = v; },
    dress(o) {   // o: {body,leaf,flower,boot,band}
      for (const g in GROUPS) for (const n of GROUPS[g]) { const M = mats[n]; if (!M) continue; const c = o[g];
        if (!c) { M.m.map = M.map; M.m.color.copy(M.col); } else if (M.map) { M.m.map = neutral(M.map); M.m.color.set(c).multiplyScalar(1 / MID); } else M.m.color.set(c); }
      bandM.color.set(o.band); rk.userData.rim.color.set(o.band);
    }};
  return rig;
}
