// ตัวช่วยสร้างโมเดล ตัวละคร และศัตรู
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { anchors } from './outfit.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const M4 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), V = new T.Vector3(), SC = new T.Vector3();
// Builder รวมชิ้นส่วนหลายชิ้นเป็นเมชเดียว (สีอยู่ที่จุดยอด) เพื่อให้มือถือวาดเร็ว
export class Builder {
  constructor() { this.parts = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const s = o.s ?? 1; Array.isArray(s) ? SC.set(...s) : SC.setScalar(s);
    M4.compose(V.set(x, y, z), Q.setFromEuler(EU.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), SC); g.applyMatrix4(M4);
    const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new T.Color(color), c2 = o.top != null ? new T.Color(o.top) : null, p = g.attributes.position;
    let lo = 1e9, hi = -1e9; if (c2) for (let i = 0; i < n; i++) { const v = p.getY(i); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const m = new T.Color(); for (let i = 0; i < n; i++) { m.copy(c); if (c2) m.lerp(c2, (p.getY(i) - lo) / (hi - lo || 1)); m.toArray(a, i * 3); }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); this.parts.push(g); return this;
  }
  box(w, h, d, c, x, y, z, o) { return this.add(new T.BoxGeometry(w, h, d), c, x, y + h / 2, z, o); }
  cyl(r0, r1, h, c, x, y, z, seg = 8, o) { return this.add(new T.CylinderGeometry(r0, r1, h, seg), c, x, y + h / 2, z, o); }
  cone(r, h, c, x, y, z, seg = 8, o) { return this.cyl(0, r, h, c, x, y, z, seg, o); }
  sph(r, c, x, y, z, o = {}) { return this.add(new T.SphereGeometry(r, o.seg || 10, o.seg2 || 8), c, x, y, z, o); }
  lathe(pts, c, x, y, z, seg = 16, o) { let g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg); if (seg < 13) { g = g.toNonIndexed(); g.computeVertexNormals(); } return this.add(g, c, x, y, z, o); }
  // หลังคาจั่วทรงไทย ซ้อนชั้น
  roof(w, d, h, c, x, y, z, o = {}) {
    const s = new T.Shape(); s.moveTo(-w / 2, 0); s.quadraticCurveTo(-w * .2, h * .3, 0, h); s.quadraticCurveTo(w * .2, h * .3, w / 2, 0); s.lineTo(w / 2 - .25, -.05); s.quadraticCurveTo(w * .17, h * .2, 0, h * .82); s.quadraticCurveTo(-w * .17, h * .2, -w / 2 + .25, -.05);
    const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 5 }); g.translate(0, 0, -d / 2); return this.add(g, c, x, y, z, o);
  }
  gable(w, h, c, x, y, z, o) { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.quadraticCurveTo(-w * .2, h * .3, 0, h); s.quadraticCurveTo(w * .2, h * .3, w / 2, 0); return this.add(new T.ShapeGeometry(s, 5), c, x, y, z, o); }
  geo() { const g = mergeGeometries(this.parts); this.parts.forEach(p => p.dispose()); this.parts = []; return g; }
  mesh(mat, shadow) { const m = new T.Mesh(this.geo(), mat); m.castShadow = !!shadow; m.receiveShadow = !!shadow; return m; }
}
export const matStd = (o = {}) => new T.MeshStandardMaterial({ vertexColors: true, roughness: .75, ...o });
export const matGlow = (k = 1.6, o = {}) => { const m = new T.MeshBasicMaterial({ vertexColors: true, ...o }); m.color.setScalar(k); return m; };

// ใบยาสูบแบบโค้ง ใช้กับต้นยา ทรงผมเพื่อน ๆ และเอฟเฟกต์
export function leafGeo(l, w, bend = 1, sx = 3, sy = 6) {
  const g = new T.PlaneGeometry(w, l, sx, sy), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w, v = p.getY(i) / l + .5, ww = Math.pow(Math.sin(Math.PI * Math.min(1, v * .9 + .07)), .75) * w; p.setXYZ(i, x * ww, v * l * (1 - .38 * bend) - v * v * l * .3 * bend + Math.abs(x) * .22 * w, v * l * .85 * bend); }
  g.computeVertexNormals(); return g;
}
export function plantGeo() {
  const b = new Builder(); b.cyl(.05, .08, 1.7, '#6f9a3a', 0, 0, 0, 5);
  for (let i = 0; i < 11; i++) { const t = i / 10, g = leafGeo(1.5 - t * .75, .98 - t * .5); b.add(g, i % 2 ? '#5f9f2a' : '#4f8f24', 0, .22 + t * 1.45, 0, { ry: i * 2.4, rx: -t * .5, top: '#a4cf4c' }); }
  for (let i = 0; i < 5; i++) b.cone(.09, .3, '#ffc2d4', Math.cos(i * 1.26) * .12, 1.75, Math.sin(i * 1.26) * .12, 5, { rx: .4 * Math.sin(i * 1.26), rz: -.4 * Math.cos(i * 1.26) });
  return b.geo();
}

// ---------- ฮีโร่ ----------
export const HEROES = [
  { id: 'yadi', name: 'น้องยาดี', role: 'กลีบดอกติดตามเป้าหมาย', hp: 120, spd: 6.6, dmg: 13, cd: .5, range: 12, kind: 'petal', color: '#ff9dbb', scale: .78, sk: 'กลีบดอกบาน' },
  { id: 'virginia', name: 'เวอร์จิเนีย', role: 'ลำแสงแดดทะลุแถว', hp: 95, spd: 6.4, dmg: 22, cd: .78, range: 14, kind: 'sun', color: '#ffd23e', scale: .78, sk: 'ลำแสงตะวัน', rig: 1 },
  { id: 'burley', name: 'เบอร์เลย์', role: 'ตัวอึด ทุบพื้นเป็นวงกว้าง', hp: 210, spd: 5.5, dmg: 27, cd: .9, range: 3.4, kind: 'slam', color: '#ff9a4a', scale: .92, sk: 'แผ่นดินไหว', rig: 1 },
  { id: 'turkish', name: 'เตอร์กิช', role: 'ตัวเล็ก ว่องไว ฟันรอบตัว', hp: 100, spd: 7.9, dmg: 14, cd: .34, range: 3.1, kind: 'slash', color: '#4fe3c8', scale: .64, sk: 'วายุหมุน', rig: 1 }
];
const E1 = new T.Euler(), Q1 = new T.Quaternion(), Q2 = new T.Quaternion();
export function makeHero(gltf, def) {
  if (def.rig) return makeFriend(gltf, def);
  const g = new T.Group(), m = gltf.scene.clone(true); g.add(m); m.scale.setScalar(def.scale); const J = {}; let mat;
  m.traverse(o => { J[o.name] = o; if (o.isMesh) { o.castShadow = true; if (!mat) { mat = o.material.clone(); mat.roughness = .65; mat.metalness = 0; } o.material = mat; } });
  const h = { g, m, J, mat, rest: { Body: J.Body.position.y }, phase: 0, atk: 0, hop: 0, spin: 0, blink: 2 + Math.random() * 3 }; anchors(h, def.id); return h;
}
// เพื่อนใบยา: ใช้กระดูกและท่าเดิน โบกมือ จากไฟล์โมเดลจริง แล้วเติมท่าโจมตีทับ
function makeFriend(gltf, def) {
  const g = new T.Group(), m = cloneSkinned(gltf.scene), B = {}; g.add(m); let mat; const box = new T.Box3();
  m.updateMatrixWorld(true); m.traverse(o => { if (o.isBone) B[o.name] = o; if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; mat = o.material = o.material.clone(); mat.roughness = .6; mat.metalness = 0; o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox); } });
  const pq = {}; for (const [k, b] of Object.entries(B)) pq[k] = b.parent.getWorldQuaternion(new T.Quaternion());
  m.scale.setScalar(def.scale * 3.2 / box.max.y); const h = { g, m, B, pq, mat, wv: 0, phase: 0, atk: 0, hop: 0, spin: 0, blink: 9 }; anchors(h, def.id); const mx = new T.AnimationMixer(m), act = {};
  for (const c of gltf.animations) { const a = act[c.name] = mx.clipAction(c); a.play(); a.setEffectiveWeight(0); }
  h.mx = mx; h.act = act; return h;
}
// หมุนกระดูกตามแกนของตัวละคร (x ก้มเงย, y หันซ้ายขวา, z กางแขน)
function turn(h, k, x, y, z) { const b = h.B[k]; if (!b) return; Q1.setFromEuler(E1.set(x, y, z)); Q2.copy(h.pq[k]); b.quaternion.premultiply(Q2).premultiply(Q1).premultiply(Q2.invert()); }
const mixf = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
function poseFriend(h, dt, sp, t, mood) {
  const A = h.act, w = mood ? 0 : Math.min(1, sp / 3.5), id = h.def?.id; h.wv += ((mood === 'wave' ? 1 : 0) - h.wv) * Math.min(1, dt * 9 + (dt ? 0 : 1)); if (h.snap) { h.wv = mood === 'wave' ? 1 : 0; h.snap = 0; }
  A.Walk?.setEffectiveWeight(w); if (A.Walk) A.Walk.timeScale = .9 + sp * .24; A.Wave?.setEffectiveWeight(h.wv * (1 - w)); A.Idle?.setEffectiveWeight((1 - h.wv) * (1 - w)); h.mx.update(dt);
  h.atk = Math.max(0, h.atk - dt * (id === 'burley' ? 2.7 : 3.6)); const u = 1 - h.atk, on = h.atk > 0 ? 1 : 0, br = Math.sin(t * 2.6 + h.g.id) * .03;
  h.m.rotation.set(0, 0, 0); h.m.position.y = 0; let sq = 1 + br * .4;
  if (on && !mood) {
    if (id === 'virginia') { const f = Math.sin(Math.min(1, u * 1.15) * Math.PI); turn(h, 'upper_armL', -1.95 * f, 0, .25 * f); turn(h, 'upper_armR', .7 * f, 0, -.3 * f); h.m.rotation.y = -.35 * f; h.m.rotation.x = .1 * f; }
    if (id === 'burley') { const up = u < .32 ? u / .32 : mixf(1, 0, (u - .32) / .16), dn = u > .48 ? mixf(1, 0, (u - .62) / .38) : 0; for (const [k, s] of [['upper_armL', 1], ['upper_armR', -1]]) turn(h, k, -2.7 * up - 1.05 * dn, 0, s * (.35 * up - .3 * dn)); h.m.rotation.x = -.14 * up + .34 * dn; h.m.position.y = .4 * up * h.def.scale; sq = 1 + .08 * up - .14 * dn; }
    if (id === 'turkish') { const f = Math.sin(u * Math.PI), d = h.flip ? -1 : 1; turn(h, 'upper_armL', -.5 * f, 0, 1.25 * f); turn(h, 'upper_armR', -.5 * f, 0, -1.25 * f); h.m.rotation.y = d * (mixf(-1.1, 1.5, u * 1.5) * f); h.m.rotation.z = -d * .16 * f; }
  }
  if (mood === 'dance') { const k = t * 7 + h.g.id; turn(h, 'upper_armL', 0, 0, 2 + Math.sin(k) * .4); turn(h, 'upper_armR', 0, 0, -2 + Math.sin(k) * .4); for (const [q, s] of [['L', 1], ['R', -1]]) turn(h, (h.B.thighL ? 'thigh' : 'leg') + q, s * Math.sin(k) * .45, 0, 0); h.m.position.y = Math.abs(Math.sin(k)) * .5; h.m.rotation.y = Math.sin(k * .25) * .6; h.m.rotation.z = Math.sin(k) * .1; }
  if (mood === 'down') { h.m.rotation.x = -1.4; h.m.position.y = .5 * h.def.scale; }
  if (h.spin > 0) { h.spin -= dt; h.m.rotation.y = t * 26; h.m.rotation.x = 0; turn(h, 'upper_armL', 0, 0, 1.05); turn(h, 'upper_armR', 0, 0, -1.05); h.m.position.y = .25; }
  if (h.hop > 0) { h.hop = Math.max(0, h.hop - dt * 1.6); const q = Math.sin(h.hop * Math.PI); h.m.position.y += q * 2.4; turn(h, 'upper_armL', -2.4 * q, 0, .3 * q); turn(h, 'upper_armR', -2.4 * q, 0, -.3 * q); }
  const k = h.m.userData.k ??= h.m.scale.x; h.m.scale.set(k * (1.5 - sq * .5), k * sq, k * (1.5 - sq * .5));
}
// ท่าทาง: เดิน ยืนหายใจ โจมตี เต้นฉลอง ล้ม
export function poseHero(h, dt, sp, t, mood) {
  h.fx3?.(t);
  if (h.B) return poseFriend(h, dt, sp, t, mood);
  const J = h.J, w = Math.min(1, sp / 5); h.phase += dt * (4 + sp * 1.55) * (w > .05 ? 1 : 0); const s = Math.sin(h.phase), c = Math.abs(Math.cos(h.phase));
  h.atk = Math.max(0, h.atk - dt * 4.2); const a = Math.sin(Math.min(1, h.atk) * Math.PI), br = Math.sin(t * 2.6 + h.phase) * .03;
  J.HipL.rotation.x = s * .75 * w; J.HipR.rotation.x = -s * .75 * w;
  J.ShoulderL.rotation.set(-s * .7 * w - a * .5, 0, -.1 - br - a * .35); J.ShoulderR.rotation.set(s * .7 * w - a * 1.9, 0, .1 + br + a * .25); J.Bag.rotation.set(s * .16 * w, 0, -br - c * .1 * w - a * .15);
  J.Body.position.y = h.rest.Body + c * .09 * w; J.Body.rotation.set(.13 * w + a * .1, 0, s * .05 * w); J.Body.scale.set(1 - br * .5, 1 + br, 1 - br * .5);
  J.Head.rotation.set(-.08 * w - a * .1, 0, -s * .05 * w + br); J.Flower.rotation.set(s * .05 * w + br * 1.6 + a * .22, 0, br * 2); J.Leaves.rotation.set(-c * .1 * w, 0, s * .06 * w);
  h.blink -= dt; if (h.blink < 0) h.blink = 2 + Math.random() * 3; J.Eyes.scale.y = h.blink < .12 ? .12 : 1;
  h.m.rotation.set(0, 0, 0); h.m.position.y = 0;
  if (mood === 'dance') { const k = t * 7; J.ShoulderL.rotation.set(0, 0, -2.2 + Math.sin(k) * .35); J.ShoulderR.rotation.set(0, 0, 2.2 + Math.sin(k) * .35); h.m.position.y = Math.abs(Math.sin(k)) * .5; J.HipL.rotation.x = Math.sin(k) * .5; J.HipR.rotation.x = -Math.sin(k) * .5; J.Head.rotation.z = Math.sin(k) * .16; h.m.rotation.y = Math.sin(k * .25) * .6; }
  if (mood === 'wave') { J.ShoulderR.rotation.set(-.35, 0, 1.75 + Math.sin(t * 8) * .3); J.Head.rotation.z = Math.sin(t * 2) * .1; }
  if (mood === 'down') { h.m.rotation.x = -1.45; h.m.position.y = .35; J.Eyes.scale.y = .12; }
  if (h.spin > 0) { h.spin -= dt; h.m.rotation.y = t * 26; J.ShoulderL.rotation.set(0, 0, -1.5); J.ShoulderR.rotation.set(0, 0, 1.5); }
  if (h.hop > 0) { h.hop = Math.max(0, h.hop - dt * 1.6); h.m.position.y += Math.sin(h.hop * Math.PI) * 2.4; }
}

// ---------- ศัตรู ----------
function face(b, y, z, s, gap = .3, brow = '#2a1808') {
  for (const k of [-1, 1]) { b.sph(.24 * s, '#fffbe8', k * gap * s, y, z, { s: [1, 1.1, .6] }); b.sph(.12 * s, '#c51f1f', k * (gap - .05) * s, y - .02 * s, z + .1 * s, { s: [1, 1, .6] }); b.sph(.055 * s, '#160404', k * (gap - .05) * s, y - .02 * s, z + .17 * s, { s: [1, 1, .6] }); b.box(.42 * s, .1 * s, .14 * s, brow, k * gap * s, y + .16 * s, z + .08 * s, { rz: k * .42 }); }
}
const cache = {};
function proto(kind) {
  if (cache[kind]) return cache[kind]; const P = cache[kind] = {};
  if (kind === 'worm' || kind === 'cutworm') {
    const dk = kind === 'cutworm', c = dk ? '#4a3a33' : '#7ac52e', top = dk ? '#7a6250' : '#b6ea57';
    let b = new Builder(); b.sph(.62, c, 0, .6, 0, { top }); face(b, .78, .5, 1); for (const k of [-1, 1]) b.cone(.1, .34, '#5b2a10', k * .17, .2, .56, 5, { rx: 1.5, rz: k * .5 }); P.head = b.geo();
    b = new Builder(); b.sph(.58, c, 0, .56, 0, { top }); for (const k of [-1, 1]) { b.box(.07, .62, .13, dk ? '#c9a27c' : '#ffffff', k * .5, .3, 0, { rx: .6, rz: k * -.32 }); b.sph(.07, '#e2403a', k * .55, .4, .2, { seg: 6, seg2: 5 }); b.cyl(.09, .13, .22, dk ? '#2e231e' : '#4d8a1a', k * .26, -.04, 0, 6); } P.seg = b.geo();
    b = new Builder(); b.sph(.46, c, 0, .5, 0, { top }); b.cone(.14, .95, dk ? '#1c1411' : '#e24a2f', 0, .75, -.18, 7, { rx: -.7 }); P.tail = b.geo();
  }
  if (kind === 'fly') {
    let b = new Builder(); b.sph(.36, '#e8bf55', 0, 0, -.12, { s: [1, .95, 1.5], top: '#f3e0a0' }); b.sph(.32, '#ecd28a', 0, .1, .42); face(b, .18, .62, .72, .24); for (const k of [-1, 1]) { b.cyl(.02, .02, .42, '#5b4a22', k * .13, .34, .5, 4, { rz: k * -.5, rx: .4 }); b.cyl(.02, .02, .4, '#8a7436', k * .2, -.55, 0, 4, { rz: k * .4 }); } P.body = b.geo();
    b = new Builder(); b.sph(.62, '#cfd6e8', .62, 0, -.05, { s: [1, .05, .62], top: '#b9c6e6' }); b.sph(.42, '#c3cde6', .46, -.02, -.5, { s: [1, .05, .7] }); P.wing = b.geo();
  }
  if (kind === 'beetle') { const b = new Builder(); b.sph(.62, '#1c2350', 0, .52, -.1, { s: [1, .8, 1.25], top: '#4f63d6' }); b.box(.05, .06, 1.3, '#f1c64a', 0, .98, -.12); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { b.sph(.09, '#ffcf4d', k * .36, .85, -.5 + i * .36, { seg: 6, seg2: 5 }); b.cyl(.05, .05, .6, '#10142e', k * .62, .05, -.4 + i * .4, 5, { rz: k * .7 }); } b.sph(.36, '#222a5e', 0, .46, .66); face(b, .56, .92, .85, .25, '#f1c64a'); P.body = b.geo(); }
  if (kind === 'mold' || kind === 'soot') { const s = kind === 'soot', b = new Builder(), c = s ? '#1f1d24' : '#5f7fa6', top = s ? '#57505f' : '#c4dcf0'; b.sph(.72, c, 0, .75, 0, { top, s: [1, .92, 1] }); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - (i + .5) / 13, r = Math.sqrt(1 - y * y); if (y < -.55 || (Math.sin(a) * r > .55 && y > -.3 && y < .7)) continue; b.cone(.13, .42, top, Math.cos(a) * r * .7, .75 + y * .62, Math.sin(a) * r * .7, 5, { rx: Math.acos(y) * Math.sin(a), rz: -Math.acos(y) * Math.cos(a) }); b.sph(.12, s ? '#8d3fd0' : '#7ff0ff', Math.cos(a) * r * 1.05, .75 + y * .98, Math.sin(a) * r * 1.05, { seg: 6, seg2: 5 }); } face(b, .88, .6, 1.05, .28, s ? '#8d3fd0' : '#27405f'); b.sph(.17, '#1a1020', 0, .5, .64, { s: [1.5, .8, .5] }); P.body = b.geo(); }
  if (kind === 'virus') { const b = new Builder(); for (let i = 0; i < 40; i++) { const a = i * .9, y = .3 + i * .045; b.sph(.2, i % 3 ? '#b3224f' : '#ff7a3c', Math.cos(a) * .42, y, Math.sin(a) * .42, { seg: 6, seg2: 5 }); } b.cyl(.42, .42, 1.9, '#6e1236', 0, .25, 0, 10); for (let i = 0; i < 12; i++) { const a = i * 2.1; b.cyl(.03, .03, .5, '#ffd23e', Math.cos(a) * .72, .35 + i * .14, Math.sin(a) * .72, 4, { ry: -a, rz: 1.57 }); b.sph(.09, '#ffe680', Math.cos(a) * .98, .6 + i * .14, Math.sin(a) * .98, { seg: 6, seg2: 5 }); } face(b, 1.35, .6, 1.1, .28, '#2a0412'); P.body = b.geo(); }
  return P;
}
export const KINDS = {
  aphid: { name: 'เพลี้ยอ่อน', hp: 42, spd: 2.7, dmg: 8, r: .75, xp: 1, eat: 1, scale: .4, col: '#c6f25a' },
  worm: { name: 'หนอนเขาสัตว์', hp: 110, spd: 1.9, dmg: 13, r: .9, xp: 3, eat: 2.2, scale: .82, col: '#a8ee4a' },
  cutworm: { name: 'หนอนกระทู้ดำ', hp: 120, spd: 2.3, dmg: 13, r: .9, xp: 3, eat: 2.2, scale: .82, col: '#b8906c' },
  fly: { name: 'แมลงหวี่ขาว', hp: 26, spd: 3.6, dmg: 7, r: .6, xp: 1, eat: 0, scale: .95, col: '#fff2b0', fly: 1.5 },
  beetle: { name: 'ด้วงหมัดผัก', hp: 58, spd: 3.4, dmg: 10, r: .75, xp: 2, eat: 1.3, scale: .9, col: '#7f94ff', hop: 1 },
  mold: { name: 'ราน้ำค้าง', hp: 85, spd: 1.8, dmg: 9, r: .85, xp: 2, eat: 1.6, scale: .95, col: '#a8e4ff', cloud: '#8fd8ff' },
  soot: { name: 'ราดำ', hp: 85, spd: 1.8, dmg: 9, r: .85, xp: 2, eat: 1.6, scale: .95, col: '#c48aff', cloud: '#8d3fd0' },
  virus: { name: 'ไวรัสใบด่าง', hp: 70, spd: 2.8, dmg: 11, r: .7, xp: 2, eat: 1.5, scale: .82, col: '#ff8a5a' }
};
const baseMat = matStd({ roughness: .55 });
// โมเดลจริงของศัตรู: ไฟล์ตัวธรรมดา ไฟล์บอส ขนาด ระดับความสูง และชื่อท่า
const RIG = {
  aphid: { f: 'aphid', k: 'aphidking', s: 1, y: 0, c: { walk: 'Walk', idle: 'Idle', atk: 'Attack', laugh: 'Laugh' } },
  worm: { f: 'horn', k: 'hornking', s: .5, y: 0, c: { walk: 'Crawl', idle: 'Idle', atk: 'Punch', laugh: 'Laugh' } },
  fly: { f: 'wf', k: 'wfking', s: .92, y: -.75, c: { walk: 'Fly', idle: 'Fly', atk: 'Point', laugh: 'Laugh' } }
};
export function makeEnemy(kind, A, boss) {
  const g = new T.Group(), e = { kind, g, mats: [], boss: !!boss, t: Math.random() * 9 };
  const mesh = geo => { const m = new T.Mesh(geo, e.mats[0]); m.castShadow = true; return m; };
  const Q = RIG[kind]; if (Q) {
    const src = boss && A[Q.k] || A[Q.f], m = cloneSkinned(src.scene), map = new Map();
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (!map.has(o.material)) { const c = o.material.clone(); map.set(o.material, c); e.mats.push(c); } o.material = map.get(o.material); } });
    m.scale.multiplyScalar(Q.s); m.position.y += Q.y; g.add(m); e.mx = new T.AnimationMixer(m); e.act = {}; for (const c of src.animations) { const a = e.act[c.name] = e.mx.clipAction(c); if (c.name === 'Defeat') { a.setLoop(T.LoopOnce); a.clampWhenFinished = true; } }
    e.play = (n, sp = 1) => { n = { Walk: Q.c.walk }[n] || n; if (!e.act[n]) n = Q.c.walk; if (e.cur === n) return; const a = e.act[n], b = e.act[e.cur]; a.reset().setEffectiveTimeScale(sp).fadeIn(.15).play(); b?.fadeOut(.15); e.cur = n; }; e.play('Walk', 1.5);
    e.anim = (dt, st) => { e.play(Q.c[st] || Q.c.walk, 1.5); e.mx.update(dt); };
  } else {
    e.mats.push(baseMat.clone()); const P = proto(kind);
    if (P.head) { const n = boss ? 8 : 4, segs = [mesh(P.head)]; for (let i = 1; i < n; i++) segs.push(mesh(i === n - 1 ? P.tail : P.seg)); segs.forEach(s => g.add(s)); e.anim = (dt, st) => { e.t += dt * (st === 'idle' ? 2 : 6); segs.forEach((s, i) => { s.position.set(Math.sin(e.t * .6 - i * .8) * .16 * i * .5, Math.max(0, Math.sin(e.t - i * 1.1)) * .3, (n * .33) - i * .74); s.rotation.y = Math.cos(e.t * .6 - i * .8) * .14; }); if (st === 'atk' || st === 'laugh') { segs[0].position.y += .5 + Math.sin(e.t * 2) * .25; segs[1].position.y += .25; } }; }
    else if (P.wing) { const b = mesh(P.body), w = [mesh(P.wing), mesh(P.wing)]; w[1].scale.x = -1; w.forEach(x => { x.position.y = .25; b.add(x); }); g.add(b); e.anim = dt => { e.t += dt; const f = Math.sin(e.t * (boss ? 22 : 38)) * .8; w[0].rotation.z = f; w[1].rotation.z = -f; b.position.y = Math.sin(e.t * 3) * .25; }; }
    else { const b = mesh(P.body); g.add(b); e.anim = (dt, st) => { e.t += dt; const k = kind === 'beetle' ? 0 : Math.sin(e.t * 5) * .07; b.scale.set(1 - k, 1 + k, 1 - k); b.rotation.z = Math.sin(e.t * 6) * .08; if (kind === 'virus') b.rotation.y = st === 'atk' ? Math.sin(e.t * 9) * .3 : Math.sin(e.t * 2) * .35; }; }
  }
  for (const m of e.mats) m.userData = { c: m.emissive.clone(), i: m.emissiveIntensity };
  e.flash = v => { for (const m of e.mats) if (v > 0) { m.emissive.setRGB(v, v * .75, v * .55); m.emissiveIntensity = .5; } else { m.emissive.copy(m.userData.c); m.emissiveIntensity = m.userData.i; } };
  return e;
}
