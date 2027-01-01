// ตัวละครทั้งหมด: โหลดเมื่อจำเป็น และทำให้ทุกตัวถือไม้แบดด้วยท่าชุดเดียวกัน
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {makeRig, KEY, SWING, SIZE, racket, smoother} from './rig.js';
import {prepare, wear} from './cloth.js';
// sp ความเร็ว, pw แรงตบ, st ความอึด, rc ระยะเอื้อม, h ส่วนสูงในสนาม
export const CH = [
  {id: 'yadi', n: 'น้องยาดี', t: 'yadi', h: 2.15, sp: 1, pw: 1, st: 1, rc: 0, c: '#2e7d3a', d: 'ครบเครื่อง เล่นง่าย เหมาะกับทุกคน'},
  {id: 'virginia', n: 'เวอร์จิเนีย', t: 'kid', cs: .78, h: 1.95, sp: .98, pw: 1.12, st: .9, rc: .05, c: '#c98a12', d: 'ใบยาเวอร์จิเนีย ตบแรง แต่เหนื่อยง่าย'},
  {id: 'burley', n: 'เบอร์เลย์', t: 'kid', cs: .92, h: 2.15, sp: .88, pw: 1.15, st: 1.35, rc: .15, c: '#b3542a', d: 'ใบยาเบอร์เลย์ ตัวใหญ่ อึด เอื้อมไกล วิ่งช้า'},
  {id: 'turkish', n: 'เตอร์กิช', t: 'kid', cs: .64, h: 1.7, sp: 1.17, pw: .88, st: 1.1, rc: -.05, c: '#128a7a', d: 'ใบยาเตอร์กิช ตัวเล็ก ว่องไว ตบเบากว่าเพื่อน'},
  {id: 'ally', n: 'น้องฟื้น', t: 'plant', h: 2.1, sp: .95, pw: .95, st: 1.6, rc: .12, c: '#3f8f3a', d: 'ต้นใบยา กระโดดไปทั้งกระถางดิน แรงไม่ค่อยหมด'},
  {id: 'wf', n: 'แมลงหวี่ขาว', t: 'bug', h: 1.75, fly: .3, sp: 1.12, pw: .9, st: 1, rc: 0, c: '#7a6bb0', d: 'ตัวร้ายสายบิน ว่องไวไปทั่วคอร์ต', walk: 'Fly', idle: 'Fly'},
  {id: 'aphid', n: 'เพลี้ยอ่อน', t: 'bug', h: 1.75, sp: 1.05, pw: .95, st: 1.1, rc: 0, c: '#6f8f1f', d: 'ตัวร้ายจอมกวน ชอบหยอดหน้าเน็ต', walk: 'Walk', idle: 'Idle'},
  {id: 'horn', n: 'หนอนเขาสัตว์', t: 'bug', h: 1.95, sp: .9, pw: 1.1, st: 1.2, rc: .1, c: '#4f8a2a', d: 'ตัวร้ายหมัดหนัก ตบเต็มแรง', walk: 'Crawl', idle: 'Idle'},
  {id: 'wfking', n: 'ราชาหวี่ขาว', t: 'bug', h: 2.05, fly: .3, sp: 1.15, pw: 1, st: 1.3, rc: .1, c: '#5a3f9a', d: 'หัวหน้าสายบิน เร็วและแม่น', walk: 'Fly', idle: 'Fly'},
  {id: 'aphidking', n: 'ราชาเพลี้ย', t: 'bug', h: 2.05, sp: 1.08, pw: 1.06, st: 1.3, rc: .1, c: '#8a2f5a', d: 'หัวหน้าจอมเจ้าเล่ห์ หลอกทุกทิศ', walk: 'Walk', idle: 'Idle'},
  {id: 'hornking', n: 'จอมราชันหนอน', t: 'bug', h: 2.35, sp: 1, pw: 1.18, st: 1.6, rc: .2, c: '#a82f3a', d: 'บอสใหญ่ เจ้าของลูกตบหนักที่สุด', walk: 'Crawl', idle: 'Idle'}];
export const byId = id => CH.find(c => c.id === id) || CH[0];
const files = new Map();
export async function file(id) {
  if (files.has(id)) return files.get(id);
  const p = (async () => { const r = await fetch(`a/${id}.js`); if (!r.ok) throw Error(id); const m = (await r.text()).match(/[A-Za-z0-9+/=]{2000,}/), bin = atob(m[0]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const old = self.createImageBitmap; try { self.createImageBitmap = undefined; } catch {} try { return await new GLTFLoader().parseAsync(buf.buffer, ''); } finally { try { self.createImageBitmap = old; } catch {} } })();
  files.set(id, p); p.catch(() => files.delete(id)); return p;
}
const DEG = Math.PI / 180, V = () => new T.Vector3(), Qa = new T.Quaternion(), Qb = new T.Quaternion(), Qc = new T.Quaternion(), D1 = V(), D2 = V(), ONE = V().set(1, 1, 1);
const dir = (o, sg, t, a) => o.set(sg * Math.sin(a * DEG), -Math.cos(t * DEG) * Math.cos(a * DEG), Math.sin(t * DEG) * Math.cos(a * DEG)).normalize();
const CHAIN = {kid: s => ['upper_arm' + s, 'forearm' + s, 'hand' + s], bug: s => ['UpperArm' + s, 'LowerArm' + s, 'Hand' + s], wf: s => ['UpperArm_' + s, 'ForeArm_' + s, 'Hand_' + s], plant: s => [`Arm_${s}_1`, `Arm_${s}_3`, `Arm_${s}_5`]};
function makeChar(gltf, def, sc) {
  const root = new T.Group(), sq = new T.Group(), g = new T.Group(), m = clone(gltf.scene), B = {}, mats = new Map(); sc.add(root); root.add(sq); sq.add(g); g.add(m);
  m.traverse(o => { if (o.isBone) B[o.name] = o; if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (!mats.has(o.material)) { const c = o.material.clone(); if (def.t === 'kid') { c.roughness = .6; c.metalness = 0; } mats.set(o.material, c); } o.material = mats.get(o.material); } });
  const box = new T.Box3(); let H = null;
  if (def.t === 'kid') { m.traverse(o => { if (o.isMesh) { o.geometry = o.geometry.clone(); o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox); } }); m.scale.setScalar(def.cs * 3.2 / box.max.y); }
  root.updateMatrixWorld(true);
  const pos = b => b.getWorldPosition(V()), kind = def.t === 'bug' ? /^wf/.test(def.id) ? 'wf' : 'bug' : def.t, ch = {};
  for (const s of ['L', 'R']) { const b = CHAIN[kind](s).map(n => B[n]), p = b.map(pos); if (kind === 'plant') p[2] = pos(B[`Arm_${s}_5`]); const key = p[1].x < p[0].x ? 'r' : 'l'; ch[key] = {b, sg: key === 'r' ? -1 : 1, d: [p[1].clone().sub(p[0]).normalize(), p[2].clone().sub(p[1]).normalize()], q: b.map(x => x.getWorldQuaternion(new T.Quaternion())), p}; }
  if (def.t === 'kid') {
    const an = b => { const o = new T.Object3D(); o.matrixAutoUpdate = false; o.matrix.copy(b.matrixWorld).invert(); b.add(o); return o; }, arm = c => { const o = new T.Object3D(); o.matrixAutoUpdate = false; o.matrix.copy(c.b[0].matrixWorld).invert().multiply(new T.Matrix4().compose(c.p[0].clone().lerp(c.p[1], .62), new T.Quaternion().setFromUnitVectors(V().set(0, -1, 0), c.d[0]), ONE)); c.b[0].add(o); return o; };
    H = {g, B, mat: [...mats.values()][0], parts: [], fid: def.id, fit: 0, armR: {virginia: .15, burley: .2, turkish: .125}[def.id], an: {head: an(B.head || B.chest), chest: an(B.chest), hips: an(B.hips), armL: arm(ch.r), armR: arm(ch.l)}}; prepare(H, def.id);
  }
  box.makeEmpty(); m.traverse(o => { if (o.isSkinnedMesh) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
  const K = def.h / (box.max.y - box.min.y); const y0 = -box.min.y * K + (def.fly || 0);
  // ไม้แบดในมือ
  const gr = new T.Object3D(), rk = racket(def.t === 'bug' ? '#8d3fd0' : '#e23d4b'), rs = SIZE / K; gr.matrixAutoUpdate = false; gr.matrix.copy(ch.r.b[2].matrixWorld).invert().multiply(new T.Matrix4().compose(ch.r.p[2].clone().addScaledVector(ch.r.d[1], .04 / K), new T.Quaternion().setFromUnitVectors(V().set(0, 1, 0), ch.r.d[1]), V().set(rs, rs, rs))); ch.r.b[2].add(gr); gr.add(rk);
  sq.scale.setScalar(K); sq.position.y = y0;
  const sm = smoother(), mx = new T.AnimationMixer(m), act = {}; for (const c of gltf.animations) { const a = act[c.name] = mx.clipAction(c); a.play(); a.setEffectiveWeight(0); }
  const walk = act[def.walk || 'Walk'], idle = act[def.idle || 'Idle'], glad = act.Laugh || act.Cheer; let lt = 0, gv = 0;
  const aim = (c, th, bend, out, w = 1) => {
    root.getWorldQuaternion(Qc); sq.getWorldQuaternion(Qc); dir(D1, c.sg, th, out); dir(D2, c.sg, th + bend, out * .6);
    [[0, D1], [1, D2]].forEach(([i, d]) => { const b = c.b[i]; b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(Qa).invert(); Qb.setFromUnitVectors(c.d[i], d).multiply(c.q[i]); Qa.multiply(Qc).multiply(Qb); w >= 1 ? b.quaternion.copy(Qa) : b.quaternion.slerp(Qa, w); b.updateMatrixWorld(true); });
    if (kind === 'plant') { for (const k of [2, 4]) { const b = B[c.b[0].name.replace(/1$/, k)]; b.quaternion.slerp(Qa.identity(), .5); } }
  };
  return {root, id: def.id, h: def.h, H, def,
    show(v) { root.visible = v; }, hold(v) { rk.visible = v; }, wear(n) { if (H) wear(H, n); }, dress() {},
    free() { sc.remove(root); mx.stopAllAction(); root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); mats.forEach(c => { for (const k in c) if (c[k]?.isTexture) c[k].dispose(); c.dispose(); }); H?.cu?.cMap.value?.dispose(); },
    pose(s) {
      const t = s.t, dt = Math.min(.1, Math.max(0, t - lt)); lt = t; const r = s.run, win = s.sw === 'win', sad = s.sw === 'sad', k = sm(s.sw ? KEY(SWING[s.sw], s.st) : [75 + Math.sin(t * 3) * 3, 60, 30, 0, 0, 0], t);
      gv += ((win && glad ? 1 : 0) - gv) * (1 - Math.exp(-dt / .09)); const gl = gv < .01 ? 0 : gv > .99 ? 1 : gv; glad?.setEffectiveWeight(gl); if (walk === idle) walk?.setEffectiveWeight(1 - gl); else { walk?.setEffectiveWeight(r * (1 - gl)); idle?.setEffectiveWeight((1 - r) * (1 - gl)); } if (walk) walk.timeScale = walk === idle ? 1.2 + r : 1 + r * 1.1; mx.update(dt);
      const hop = win ? Math.abs(Math.sin(t * 7)) * .3 : def.t === 'plant' ? Math.abs(Math.sin(s.ph * .8)) * .3 * r : def.fly ? Math.sin(t * 3) * .07 : 0;
      root.position.set(s.x, k[4] + hop, s.z); root.rotation.y = s.yaw + k[3] * DEG; sq.rotation.x = (k[5] * .7 + 6 * r) * DEG; const sy = 1 + Math.sin(t * 3.2) * .008; sq.scale.set(K / Math.sqrt(sy), K * sy, K / Math.sqrt(sy)); root.updateMatrixWorld(true);
      if (gl < 1) { aim(ch.r, k[0], k[1], k[2], 1 - gl); if (win && !glad) aim(ch.l, 168, 4, 18); else if (s.sw === 'over') aim(ch.l, 120 - Math.min(1, s.st * 6) * 90, 20, 25, .8); }
    },
    talk(t, on) { }};
}
const live = new Map();
// slot: 'p' ผู้เล่น 'o' คู่แข่ง 'c1' 'c2' ในคัตซีน
export async function getChar(id, slot, sc) {
  const key = id + ':' + slot; if (live.has(key)) { const c = live.get(key); live.delete(key); live.set(key, c); return c; }
  const def = byId(id); let c; if (def.t === 'yadi') c = makeRig(sc); else c = makeChar(await file(id), def, sc); c.def = def; live.set(key, c); return c;
}
export function hideAll() { live.forEach(c => c.show(false)); }
export function evict(keep) { for (const [k, c] of [...live]) { if (live.size <= 5) break; if (keep.includes(c)) continue; if (c.id === 'yadi' && k === 'yadi:p') continue; const id = c.id; c.free(); live.delete(k); if (id !== 'toat' && ![...live.keys()].some(x => x.startsWith(id + ':'))) files.delete(id); } }
