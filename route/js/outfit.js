// ชุดของตัวละคร: ชิ้นส่วนเสริมที่เกาะกับหัวและลำตัวของโมเดลจริง
import * as T from 'three';
import { Builder, matStd, matGlow, leafGeo } from './models.js';
import { prepare, dressUp } from './cloth.js';

// ตำแหน่งบนตัวละครในท่ายืน (หน่วยเดียวกับฉาก): e ตา, g ระยะห่างตา, b หลัง, c อก, w รัศมีลำตัว, top ยอดหัว
const FITP = {
  yadi: { e: [0, 1.605, .43], g: .17, s: .8, b: -.36, c: 1.12, w: .4, d: .34, top: 2.95, back: -.62 },
  virginia: { e: [0, 1.41, .66], g: .255, r: .235, s: 1.12, b: -.5, c: .98, w: .66, d: .6, top: 2.75, back: -.62 },
  burley: { e: [-.01, 1.675, .79], g: .3, r: .28, s: 1.3, b: -.6, c: 1.16, w: .78, d: .7, top: 3.2, back: -.72 },
  turkish: { e: [-.06, 1.13, .43], g: .2, r: .15, s: .92, b: -.42, c: .8, w: .55, d: .5, top: 2.25, back: -.52 }
};
// จุดเกาะ: สร้างตอนท่าเริ่มต้น ลูกของจุดนี้จึงใช้พิกัดฉากได้ตรง ๆ
export function anchors(h, id) {
  h.g.updateMatrixWorld(true); const mk = bone => { const o = new T.Object3D(); o.matrixAutoUpdate = false; bone.updateWorldMatrix(true, false); o.matrix.copy(bone.matrixWorld).invert(); bone.add(o); return o; };
  h.an = h.B ? { head: mk(h.B.head || h.B.chest), chest: mk(h.B.chest), hips: mk(h.B.hips) } : { head: mk(h.J.Head), chest: mk(h.J.Body), hips: mk(h.J.Body) }; h.fid = id; h.fit = 0; h.parts = []; h.base = h.mat.color.clone(); prepare(h, id);
}
const COL = { yadi: ['#ff6f9f', '#ffb3cc', '#ff8fc0', '#ffd23e', '#fff0c8'], virginia: ['#d8332a', '#f7b52a', '#ffb01e', '#ff7a2a', '#fff2a0'], burley: ['#2f6fb3', '#b34a24', '#ff7a2a', '#c4501e', '#ffd88a'], turkish: ['#12a08c', '#1c3a52', '#1fc8b0', '#2a8fd8', '#c8fff2'] };
const TINT = { yadi: [null, null, '#ffe6f0', '#ffeeb8'], virginia: [null, null, '#fff0c8', '#ffdf90'], burley: [null, null, '#ffd9c0', '#ffc890'], turkish: [null, null, '#c4e4ff', '#b8fff0'] };
function glasses(b, p) { const [x, y, z] = p.e; for (const k of [-1, 1]) { b.cyl(p.r, p.r, .05, '#15181c', x + k * p.g, y - .025, z, 18, { rx: Math.PI / 2, ry: k * .3 }); b.box(.09 * p.s, .025, .02, '#8fd0ff', x + k * p.g - .05 * p.s, y + .05 * p.s, z + .045, { rz: .6 }); b.box(.03, .03, .34 * p.s, '#15181c', x + k * (p.g + .16 * p.s), y + .02, z - .17 * p.s, { ry: k * -.28 }); } b.box(p.g * .9, .035, .04, '#15181c', x, y + .02, z + .02); }
function scarf(b, p, c) { const y = p.c, n = 22; for (let i = 0; i < n; i++) { const a = i / n * 6.283; b.sph(.125 * p.s, i % 2 ? c : '#fff3dc', Math.sin(a) * p.w * 1.02, y + Math.cos(a) * -.05, Math.cos(a) * p.d * 1.04, { s: [1.15, .75, 1.15], seg: 7, seg2: 5 }); } for (const k of [0, 1]) for (let i = 0; i < 4; i++) b.box(.17 * p.s, .13 * p.s, .05, (i + k) % 2 ? c : '#fff3dc', p.w * .42 + k * .13 * p.s, y - .2 * p.s - i * .125 * p.s, p.d * 1.02 + .03, { rz: .15 + k * .2 }); }
function capeGeo(p, len) { const g = new T.PlaneGeometry(1, 1, 10, 8), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i) * 2, v = .5 - a.getY(i), w = p.w * (.95 + v * .75), q = x * 1.15; a.setXYZ(i, Math.sin(q) * w * 1.08, p.c + .22 * p.s - v * len, -Math.cos(q) * p.d * 1.02 - .1 - v * v * .34 - Math.cos(x * 7) * .045 * v); } g.computeVertexNormals(); return g; }
export function wear(h, n) {
  if (!h.an || h.fit === n) return; h.fit = n; for (const m of h.parts) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } h.parts = []; h.fx3 = null; const id = h.fid, p = FITP[id], C = COL[id], t = TINT[id][n]; h.mat.color.copy(h.base); if (t) h.mat.color.multiply(new T.Color(t));
  const add = (o, m) => { m.castShadow = true; m.frustumCulled = false; o.add(m); h.parts.push(m); return m; }, std = (b, o) => add(o, b.mesh(matStd({ side: T.DoubleSide, roughness: .55 }), true));
  dressUp(h, n, add);
  if (n === 1) { const a = new Builder(), b = new Builder(); if (id !== 'yadi') glasses(a, p); else { for (let i = 0; i < 3; i++) { const q = -.5 + i * .5; for (let k = 0; k < 5; k++) a.sph(.055, ['#ffd23e', '#ff7fae', '#ffffff'][i], Math.sin(q) * .43 + Math.cos(k * 1.256) * .07, 1.86 + Math.sin(k * 1.256) * .07, Math.cos(q) * .42 + .02, { seg: 6, seg2: 5 }); a.sph(.045, '#ff9a2a', Math.sin(q) * .43, 1.86, Math.cos(q) * .42 + .07, { seg: 6, seg2: 5 }); } } if (a.parts.length) std(a, h.an.head); scarf(b, p, id === 'yadi' ? '#d8332a' : C[0]); std(b, h.an.chest); }
  if (n === 2) {
    const b = new Builder(); b.add(capeGeo(p, p.c * .92), C[1], 0, 0, 0, { top: C[0] }); for (const k of [-1, 1]) { b.sph(.27 * p.s, '#f5c542', k * p.w * .92, p.c + .2 * p.s, .02, { s: [1.05, .7, 1.05], top: '#fff0a8' }); b.sph(.075 * p.s, C[0], k * p.w * .98, p.c + .4 * p.s, .06, { seg: 8, seg2: 6 }); } std(b, h.an.chest);
    const a = new Builder(); if (id === 'turkish') { for (let i = 0; i < 24; i++) { const q = i / 24 * 6.283; a.box(.17, .13, .05, '#16324a', Math.sin(q) * .5 - .05, 1.31, Math.cos(q) * .47, { ry: q }); } a.box(.24, .12, .05, '#c8d6de', -.05, 1.315, .5); for (const k of [-1, 1]) a.box(.09, .62, .03, '#1fb8a0', -.05 + k * .08, .82, -.58, { rz: k * .22, rx: -.25 }); } else if (id === 'yadi') { const y = 1.93, r = .43; for (let i = -3; i <= 3; i++) { const q = i * .26; a.cone(.07, (i ? .24 : .4) - Math.abs(i) * .03, '#f7c93a', Math.sin(q) * r, y, Math.cos(q) * r + .03, 5, { top: '#fff2a8' }); a.sph(.045, i % 2 ? C[0] : '#ffffff', Math.sin(q) * r, y + .02, Math.cos(q) * r + .09, { seg: 6, seg2: 5 }); } }
    else { const y = p.e[1] + .62 * p.s, z = p.w * .62; a.cyl(.17 * p.s, .17 * p.s, .07, '#f7c93a', 0, y, z, 16, { rx: Math.PI / 2 }); a.cyl(.11 * p.s, .11 * p.s, .1, C[0], 0, y, z, 5, { rx: Math.PI / 2 }); for (let i = 0; i < 3; i++) a.add(leafGeo((1.15 - i * .2) * p.s, .3 * p.s, .5), i % 2 ? '#fff0a0' : C[0], .27 * p.s, y - .2, .1, { rz: -.35 - i * .38, ry: .5, top: '#fffbe0' }); } std(a, h.an.head);
  }
  if (n === 3) {
    const L = []; for (const k of [-1, 1]) { const b = new Builder(); for (let i = 0; i < 4; i++) b.add(leafGeo((1.75 - i * .3) * p.s, .52 * p.s, .35), i % 2 ? C[3] : C[2], 0, 0, 0, { rz: -(.45 + i * .42), top: C[4] }); const m = add(h.an.chest, b.mesh(matGlow(.86, { side: T.DoubleSide }), false)); m.castShadow = false; m.position.set(k * .12, p.c + .05, p.back); m.scale.x = k; L.push([m, k]); }
    const b = new Builder(); b.add(new T.TorusGeometry(.42 * p.s, .045 * p.s, 8, 30).rotateX(Math.PI / 2 - .12), '#ffe27a', 0, p.top, -.08); const halo = add(h.an.head, b.mesh(matGlow(1.7), false)); halo.castShadow = false; h.fx3 = t => { const f = Math.sin(t * 4 + h.g.id) * .22; for (const [m, k] of L) m.rotation.y = k * (.35 + f); halo.position.y = Math.sin(t * 2.2) * .05; };
  }
}
