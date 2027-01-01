// ชุดที่วาดลงบนผิวตัวละครจริง (ชุดไทย และชุดพนักงาน ยสท.) เสื้อผ้าจึงขยับตามแขนขาพอดี
import * as T from 'three';
import { Builder, matStd } from './builder.js';

// n คอเสื้อด้านหน้า, s คอเสื้อด้านข้าง, b เอว, w ครึ่งความกว้าง, h ปลายขากางเกง, f รองเท้า, k ขนาดลวดลาย, a โคนแขน, nm ชื่อบนป้าย
const D = {
  yadi: { n: 1.2, s: 1.34, b: .66, w: .56, h: .36, f: .36, k: .62, zb: -.3, a: [.36, 1.335], nm: 'น้องยาดี' },
  virginia: { n: .98, s: 1.26, b: .42, w: .8, h: .2, f: .17, k: 1, a: [.76, 1.2], nm: 'เวอร์จิเนีย' },
  burley: { n: 1.17, s: 1.48, b: .52, w: .95, h: .24, f: .2, k: 1.2, a: [.91, 1.42], nm: 'เบอร์เลย์' },
  turkish: { n: .78, s: 1.0, b: .33, w: .66, h: .18, f: .15, k: .8, a: [.6, .97], nm: 'เตอร์กิช' }
};
const GOLD = '#f2b92e', GOLD2 = '#fff0a6';
// สีชุดไทย: เสื้อ ขอบ ผ้านุ่ง ลายผ้า สไบ ลายสไบ
const THAI = {
  yadi: { top: '#f6e6cc', low: '#c2286a', pat: '#ffd76a', sash: '#ff8fb8', sp: '#fff0c0' },
  virginia: { top: '#f4ecda', low: '#6a2fa0', pat: '#ffd45a', sash: '#ffb52e', sp: '#fff3c0' },
  burley: { top: '#a81e2c', low: '#1d2f6e', pat: '#ffcf52', sash: '#f0b22c', sp: '#8a1420' },
  turkish: { top: '#0d8a80', low: '#7a1f3d', pat: '#ffd45a', sash: '#fff0d0', sp: '#d89a1c' }
};

// เตรียมพิกัดผิวในท่ายืน และแยกส่วนแขน มือ ตัว ออกจากหน้าและหมวก
export function prepare(h, id) {
  const d = D[id], v = new T.Vector3(), prof = Array.from({ length: 40 }, () => new Float32Array(48)), nb = Array.from({ length: 40 * 48 }, () => new T.Vector3()), nq = new T.Vector3(), jobs = []; h.g.updateMatrixWorld(true);
  const own = h.cl; (own ? f => own.forEach(f) : f => h.g.traverse(f))(m => {
    if (own) return ownMesh(m); if (!m.isMesh) return; const p = m.geometry.attributes.position, n = p.count, rp = new Float32Array(n * 3), zn = new Float32Array(n * 3), si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    const nm = m.name, arm = /^Shoulder/.test(nm), part = !m.isSkinnedMesh && (nm === 'Body' || arm || /^Hip/.test(nm)); const j = arm ? m.getWorldPosition(new T.Vector3()) : null;
    const cls = m.isSkinnedMesh ? m.skeleton.bones.map(b => /^(hand|fingers|thumb|index|middle|ring)/.test(b.name) ? 2 : /^(upper_arm|forearm)/.test(b.name) ? 1 : /^(hat|stem|brow|eye|lid)/.test(b.name) ? 3 : 0) : null;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(p, i); if (m.isSkinnedMesh) m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); v.toArray(rp, i * 3); let a = 0, q = 0, o = 0;
      if (cls) for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), c = cls[si.getComponent(i, k)]; if (c === 1 || c === 2) a += w; if (c === 2) q += w; if (c === 3) o += w; }
      else { o = part && !(nm === 'Body' && v.z < d.zb) ? 0 : 1; if (arm) { a = 1; q = T.MathUtils.smoothstep(v.distanceTo(j), .4, .52); } }
      zn[i * 3] = a; zn[i * 3 + 1] = q; zn[i * 3 + 2] = o;
      if (a < .3 && o < .1 && (!part || nm === 'Body') && Math.hypot(v.x, v.z) < d.w * 1.05) { const y = Math.min(39, Math.max(0, v.y / d.s * 34 | 0)), t = Math.floor((Math.atan2(v.x, v.z) / 6.28319 + 1) * 48) % 48; prof[y][t] = Math.max(prof[y][t], Math.hypot(v.x, v.z)); nb[y * 48 + t].add(nq.fromBufferAttribute(m.geometry.attributes.normal, i)); }
    }
    if (m.isSkinnedMesh || nm === 'Body') jobs.push([m.geometry, rp, zn]);
    m.geometry.setAttribute('rn', m.geometry.attributes.normal); m.geometry.setAttribute('rp', new T.BufferAttribute(rp, 3)); m.geometry.setAttribute('zn', new T.BufferAttribute(zn, 3));
  });
  function ownMesh({ geo, arm, sh, f }) {
    const p = geo.attributes.position, n = p.count, rp = new Float32Array(n * 3), zn = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); if (arm) { const q = v.distanceTo(sh); zn[i * 3] = 1; zn[i * 3 + 1] = T.MathUtils.smoothstep(q, .5, .54) * .3; } v.multiplyScalar(f); v.toArray(rp, i * 3);
      if (!arm) { const y = Math.min(39, Math.max(0, v.y / d.s * 34 | 0)), t = Math.floor((Math.atan2(v.x, v.z) / 6.28319 + 1) * 48) % 48; prof[y][t] = Math.max(prof[y][t], Math.hypot(v.x, v.z)); nb[y * 48 + t].add(nq.fromBufferAttribute(geo.attributes.normal, i)); } }
    if (!arm) jobs.push([geo, rp, zn]); geo.setAttribute('rn', geo.attributes.normal); geo.setAttribute('rp', new T.BufferAttribute(rp, 3)); geo.setAttribute('zn', new T.BufferAttribute(zn, 3));
  }
  for (const r of prof) { const c = r.slice(); for (let i = 0; i < 48; i++) { let s = 0, n = 0; for (let k = -3; k <= 3; k++) { const q = c[(i + k + 48) % 48]; if (q) { s += q; n++; } } r[i] = Math.max(c[i], n ? s / n : 0); } }
  // ผิวเรียบใต้ผ้า: เฉลี่ยทิศผิวเพื่อซ่อนรอยนูนของสายเอี๊ยมและตัวอักษรเดิม
  const sm = nb.map((_, i) => { const y = i / 48 | 0, t = i % 48, o = new T.Vector3(); for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const q = nb[Math.min(39, Math.max(0, y + a)) * 48 + (t + b + 48) % 48]; if (q.lengthSq()) o.addScaledVector(nq.copy(q).normalize(), 1 / (1 + a * a + b * b)); } return o.normalize(); });
  for (const [g, rp, zn] of jobs) { const N = g.attributes.normal, n = N.count, out = new Float32Array(n * 3); for (let i = 0; i < n; i++) { nq.fromBufferAttribute(N, i); const y = rp[i * 3 + 1], x = rp[i * 3], z = rp[i * 3 + 2], w = T.MathUtils.smoothstep(y, d.b - .06 * d.k, d.b) * (1 - T.MathUtils.smoothstep(zn[i * 3], .2, .5)) * (zn[i * 3 + 2] > .3 ? 0 : 1); if (w) { const fy = Math.min(38.99, Math.max(0, y / d.s * 34 - .5)), ft = ((Math.atan2(x, z) / 6.28319 + 1) % 1) * 48 - .5 + 48, a = fy | 0, b = ft | 0; v.set(0, 0, 0); for (const [i, u] of [[a, 1 - fy + a], [a + 1, fy - a]]) for (const [k, q] of [[b, 1 - ft + b], [b + 1, ft - b]]) v.addScaledVector(sm[i * 48 + k % 48], u * q); if (v.lengthSq() > .1) nq.lerp(v.normalize(), w * .94).normalize(); } nq.toArray(out, i * 3); } g.setAttribute('rn', new T.BufferAttribute(out, 3)); }
  h.rad = (a, y) => { const t = ((a / 6.28319 + 2) % 1) * 48 - .5, i = Math.floor(t), f = t - i, q = Math.min(38, Math.max(0, y / d.s * 34 - .5)), r = Math.floor(q), g = q - r, P = (y, x) => prof[y][(x + 48) % 48] || d.w * .7; return (P(r, i) * (1 - f) + P(r, i + 1) * f) * (1 - g) + (P(r + 1, i) * (1 - f) + P(r + 1, i + 1) * f) * g; };
  const U = h.cu = { cOn: { value: 0 }, cMap: { value: null }, cBox: { value: new T.Vector2(d.w, d.s + .12) }, cArm: { value: new T.Color() }, cCuf: { value: new T.Color() }, cBare: { value: 0 } };
  h.mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rn;uniform float cOn;attribute vec3 rp;attribute vec3 zn;varying vec3 vR;varying vec3 vZ;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif(cOn>.5)objectNormal=rn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rp;vZ=zn;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;varying vec3 vZ;uniform float cOn;uniform sampler2D cMap;uniform vec2 cBox;uniform vec3 cArm;uniform vec3 cCuf;uniform float cBare;float cA=0.;')
      .replace('#include <map_fragment>', `#include <map_fragment>
if(cOn>.5){vec2 q=vec2(vR.x/cBox.x*.25,vR.y/cBox.y);vec4 A=texture2D(cMap,vec2(.25+q.x,q.y)),B=texture2D(cMap,vec2(.75-q.x,q.y));vec4 c=vR.z>0.?A:B;if(vR.y>cBox.y)c.a=0.;
c.rgb/=max(c.a,.001);float a=smoothstep(.42,.58,vZ.x);vec4 s=vec4(mix(cArm,cCuf,smoothstep(.2,.26,vZ.y)),(1.-smoothstep(.46,.52,vZ.y))*mix(1.,smoothstep(.2,.26,vZ.y),cBare));c=mix(c,s,a);c.a*=1.-smoothstep(.3,.5,vZ.z);cA=c.a;diffuseColor.rgb=mix(diffuseColor.rgb,c.rgb,cA);}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,cA));');
  };
}

// ---------- วาดผ้า (หน่วยเดียวกับฉาก y ขึ้นบน) ----------
function sheet(d, front, back) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'), H = d.s + .12;
  [front, back].forEach((f, i) => { x.save(); x.beginPath(); x.rect(i * 1024, 0, 1024, 1024); x.clip(); x.translate(i * 1024 + 512, 1024); x.scale(512 / d.w, -1024 / H); f(x); x.restore(); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = true; return t;
}
const poly = (x, P, c) => { x.fillStyle = c; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.fill(); };
const line = (x, P, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); };
const dot = (x, a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
// คอเสื้อ: หน้าต่ำ ข้างสูง (e = จุดที่คอเสื้อชนด้านข้าง)
const neck = (d, a) => { const q = Math.min(1, Math.abs(a) / 1.35); return d.n + (d.s - d.n) * q * q * (3 - 2 * q); };
function bodice(x, h, d, c, back) { const P = []; for (let i = 0; i <= 40; i++) { const a = (i / 40 - .5) * Math.PI, y = back ? d.s : neck(d, a); P.push([Math.sin(a) * h.rad(back ? Math.PI - a : a, y) * 1.04, y]); } P[0][0] = -d.w; P[40][0] = d.w; P.push([d.w, d.b], [-d.w, d.b]); poly(x, P, c); return P.slice(0, 41); }
// ลายประจำยามเรียงแถว และกรวยเชิง
function kanok(x, d, y0, y1, c, st) { const s = .115 * d.k; let r = 0; for (let y = y0 + s * .6; y < y1; y += s * .75, r++) for (let i = -9; i <= 9; i++) { const a = (i + (r % 2) / 2) * s * 1.15, q = s * .3; poly(x, [[a, y + q], [a + q * .3, y + q * .3], [a + q, y], [a + q * .3, y - q * .3], [a, y - q], [a - q * .3, y - q * .3], [a - q, y], [a - q * .3, y + q * .3]], c); dot(x, a, y, q * .28, st); } }
function hem(x, d, y, hh, c, g) { x.fillStyle = g; x.fillRect(-d.w, y, d.w * 2, hh * .28); x.fillStyle = c; x.fillRect(-d.w, y + hh * .08, d.w * 2, hh * .1); const s = .1 * d.k; for (let i = -12; i <= 12; i++) poly(x, [[i * s - s * .42, y + hh * .28], [i * s, y + hh], [i * s + s * .42, y + hh * .28]], g); }
function thaiPaint(h, d, C, id) {
  const skirt = x => { const g = x.createLinearGradient(0, d.h, 0, d.b); g.addColorStop(0, C.low); g.addColorStop(1, C.low); x.fillStyle = g; x.fillRect(-d.w, d.h, d.w * 2, d.b - d.h + .01); if (id !== 'yadi') { kanok(x, d, d.h + .05, d.b, C.pat, C.low); x.fillStyle = GOLD; x.fillRect(-d.w, d.h, d.w * 2, .035 * d.k); x.fillStyle = '#fff8ee'; x.fillRect(-d.w, d.f - .02, d.w * 2, d.h - d.f + .02); } };
  const sash = (x, dir) => { const a = [-d.w * .95 * dir, d.b - .02], b = [d.w * .62 * dir, d.s + .1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, W = .17 * d.k, at = (t, o) => [a[0] + ux * t - uy * o, a[1] + uy * t + ux * o]; for (const [w, c] of [[W, GOLD], [W * .86, C.sash]]) poly(x, [at(0, w), at(l, w), at(l, -w), at(0, -w)], c); for (let t = .03; t < l; t += .1 * d.k) { for (const o of [-1, 1]) { const p = at(t, o * W * .62); dot(x, ...p, .016 * d.k, C.sp); } const q = .04 * d.k; poly(x, [at(t + q, 0), at(t, q), at(t - q, 0), at(t, -q)], C.sp); } for (const o of [-.35, .35]) line(x, [at(0, W * o), at(l, W * o)], '#0000001c', .008); };
  const F = x => { x.save(); const P = bodice(x, h, d, C.top); x.globalCompositeOperation = 'source-atop'; if (id === 'yadi') { for (let y = d.b; y < d.s; y += .07) for (let i = -9; i < 9; i++) dot(x, (i + (Math.round(y / .07) % 2) / 2) * .07, y, .011, '#e9c98a'); } sash(x, 1); if (id !== 'yadi') for (let i = 0; i < 5; i++) { const y = d.b + .07 * d.k + i * (d.n - d.b - .12 * d.k) / 4; dot(x, 0, y, .03 * d.k, '#a86c10'); dot(x, 0, y + .004, .025 * d.k, GOLD); dot(x, -.006, y + .01, .01 * d.k, GOLD2); } x.restore(); skirt(x); line(x, P, GOLD, .05 * d.k); line(x, P, GOLD2, .012 * d.k); };
  const B = x => { x.save(); const P = bodice(x, h, d, C.top, 1); x.globalCompositeOperation = 'source-atop'; sash(x, -1); x.restore(); skirt(x); line(x, P, GOLD, .05 * d.k); };
  return sheet(d, F, B);
}
const BK = '#24262d', ED = '#5a5e6c';
function toatPaint(h, d) {
  const low = x => { x.fillStyle = '#1d1f25'; x.fillRect(-d.w, d.f, d.w * 2, d.b - d.f + .01); x.globalAlpha = .86; x.fillStyle = '#0c0c0e'; x.fillRect(-d.w, 0, d.w * 2, d.f); x.globalAlpha = 1; line(x, [[0, d.b - .06], [0, d.f]], '#2a2b32', .01); };
  const k = d.k, py = d.b + (d.n - d.b) * .6, px = .3 * k, pw = .145 * k, ph = Math.min(.24 * k, py - d.b - .05);
  const F = x => {
    const P = bodice(x, h, d, BK); low(x);
    // สาบเสื้อ กระดุม
    line(x, [[.045 * k, d.b], [.045 * k, d.n]], ED, .007 * k); for (let i = 0; i < 4; i++) { const y = d.b + .06 * k + i * (d.n - d.b - .14 * k) / 3.4; dot(x, 0, y, .019 * k, '#50535f'); dot(x, 0, y, .013 * k, '#0d0d10'); }
    // กระเป๋ามีฝา 2 ข้าง
    for (const s of [-1, 1]) { const a = s * px; x.fillStyle = '#292b33'; x.fillRect(a - pw, py - ph, pw * 2, ph); line(x, [[a - pw, py], [a - pw, py - ph], [a + pw, py - ph], [a + pw, py]], ED, .008 * k); const f = [[a - pw * 1.06, py], [a + pw * 1.06, py], [a + pw * 1.06, py - ph * .36], [a, py - ph * .56], [a - pw * 1.06, py - ph * .36]]; poly(x, f, '#2f323b'); line(x, [...f, f[0]], '#6d7182', .009 * k); dot(x, a, py - ph * .38, .02 * k, '#5b5e6b'); dot(x, a, py - ph * .38, .013 * k, '#0d0d10'); }
    // เข็มกลมบนกระเป๋าซ้ายของผู้สวม
    dot(x, px, py - ph * .16, .03 * k, '#a8740f'); dot(x, px, py - ph * .16, .025 * k, GOLD); dot(x, px, py - ph * .16, .012 * k, GOLD2);
    line(x, P, '#4a4d5a', .02 * k);
  };
  const B = x => { const P = bodice(x, h, d, BK, 1); low(x); line(x, [[-d.w, d.s - .2 * k], [d.w, d.s - .2 * k]], ED, .008 * k); line(x, P, '#4a4d5a', .02 * k); };
  return sheet(d, F, B);
}

// ---------- ชิ้นส่วนนูน ----------
// แถบผ้ารอบตัว: lo/hi คือ [ความสูงตามมุม, ระยะห่างผิว]
function band(h, lo, hi, a0 = -Math.PI, a1 = Math.PI, n = 56) { const p = [], ix = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; for (const [y, o] of [lo, hi]) { const yy = typeof y === 'function' ? y(a) : y, r = h.rad(a, yy) + (typeof o === 'function' ? o(a) : o); p.push(Math.sin(a) * r, yy, Math.cos(a) * r); } if (i < n) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
const at = (h, a, y, o) => { const r = h.rad(a, y) + o; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
function belt(b, h, d, c, buckle) { const k = d.k, y = d.b; b.add(band(h, [y - .04 * k, .02], [y + .04 * k, .02]), c); b.add(band(h, [y + .04 * k, .02], [y + .045 * k, -.03]), c); b.add(band(h, [y - .045 * k, -.03], [y - .04 * k, .02]), c); const [x, yy, z] = at(h, 0, y, .035); buckle(b, x, yy, z, k); }
export function dressUp(h, n, add) {
  const id = h.fid, d = D[id], U = h.cu, k = d.k; U.cMap.value?.dispose(); U.cMap.value = null; U.cOn.value = 0; U.cBare.value = 0; if (n < 4) return; if (n > 5) return sporty(h, d, n, add);
  const std = (b, o) => add(o, b.mesh(matStd({ side: T.DoubleSide, roughness: n === 5 ? .8 : .5 }), true)), ne = a => neck(d, a > Math.PI / 2 ? Math.PI - a : a < -Math.PI / 2 ? -Math.PI - a : a), nk = a => Math.abs(a) > 1.35 ? d.s : ne(a);
  U.cOn.value = 1; const b = new Builder(), q = new Builder();
  if (n === 4) {
    const C = THAI[id]; U.cMap.value = thaiPaint(h, d, C, id); U.cArm.value.set(C.top); U.cCuf.value.set(GOLD);
    belt(q, h, d, GOLD, (b, x, y, z, k) => { b.cyl(.085 * k, .085 * k, .04, '#d8940f', x, y - .02, z, 8, { rx: Math.PI / 2 }); b.cyl(.06 * k, .06 * k, .06, GOLD2, x, y - .03, z, 8, { rx: Math.PI / 2 }); b.sph(.03 * k, '#e02f4a', x, y, z + .035); });
    if (id === 'yadi') { const L = [], f = y => 1 + (d.b - y) * .42; for (let i = 0; i <= 8; i++) { const y = d.b - i * .052; L.push([y, i]); } for (let i = 0; i < 8; i++) { const [y0] = L[i], [y1] = L[i + 1], r = (a, y) => { const w = .335 * f(y), z = .27 * f(y) + (Math.abs(a) < .28 ? .02 : 0); return [Math.sin(a) * w, y, Math.cos(a) * z]; }, p = [], ix = [], N = 48; for (let s = 0; s <= N; s++) { const a = s / N * 6.28319 - Math.PI; p.push(...r(a, y0), ...r(a, y1)); if (s < N) { const q = s * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); q.add(g, [C.low, C.low, C.low, C.low, C.low, C.low, GOLD, C.low][i]); if (i === 1 || i === 3 || i === 5) for (let s = 0; s < 18; s++) { const a = (s + (i % 4 === 1 ? .5 : 0)) / 18 * 6.28319, [x, yy, z] = r(a, (y0 + y1) / 2); q.box(.032, .032, .012, C.pat, x, yy - .016, z, { ry: a, rz: .785 }); } }
      // จีบหน้านาง
      for (let i = -1; i <= 1; i++) q.box(.035, .34, .02, GOLD, i * .045, .27, .335, { rx: -.2 }); }
    else { // ชายพกห้อยหน้า
      const [x, y, z] = at(h, 0, d.b - .1 * k, .03); q.box(.15 * k, .2 * k, .025, GOLD, x, y - .1 * k, z); q.box(.11 * k, .17 * k, .035, C.sash, x, y - .085 * k, z); q.box(.045 * k, .045 * k, .045, C.sp, x, y - .02 * k, z, { rz: .785 }); }
    // สร้อยคอและพวงมาลัย
    const m = id === 'yadi' ? 15 : 25; for (let i = 0; i < m; i++) { const a = (i / (m - 1) - .5) * 2.5, [x, y, z] = at(h, a, nk(a) - .035 * k, .02); b.sph(.042 * k, i % 4 === 2 ? '#ff5a86' : i % 2 ? '#fffdf2' : '#ffe9a8', x, y, z, { seg: 8, seg2: 6 }); } { const [x, y, z] = at(h, 0, d.n - .11 * k, .03); b.sph(.05 * k, GOLD, x, y, z, { s: [1, 1.3, .6] }); b.sph(.025 * k, '#e02f4a', x, y, z + .03 * k); }
    // ดอกไม้ประดับหัว
    const a = new Builder(), fl = (x, y, z, r, c, m) => { for (let i = 0; i < 5; i++) a.sph(r * .55, c, x + Math.cos(i * 1.2566) * r * .62, y + Math.sin(i * 1.2566) * r * .62, z, { s: [1, 1, .55], seg: 7, seg2: 5 }); a.sph(r * .36, m, x, y, z + r * .22, { seg: 7, seg2: 5 }); };
    if (id === 'yadi') { for (let i = -4; i <= 4; i++) { const t = i * .2; a.sph(.042, i % 2 ? '#fffdf2' : GOLD, Math.sin(t) * .45, 1.87 - Math.abs(i) * .012, Math.cos(t) * .42 + .02, { seg: 8, seg2: 6 }); } fl(-.4, 1.78, .3, .1, '#ff5a86', GOLD); fl(.4, 1.78, .3, .1, '#ffffff', GOLD); for (const s of [-1, 1]) { a.sph(.03, GOLD, s * .43, 1.44, .24); a.cone(.03, .09, GOLD, s * .43, 1.33, .24, 6, { rx: Math.PI }); } }
    else { const e = { virginia: [.42, 1.84, .5], burley: [.5, 2.2, .6], turkish: [.27, 1.48, .43] }[id]; fl(...e, .16 * k, '#ffffff', GOLD); fl(e[0] - .19 * k, e[1] - .02 * k, e[2] + .07 * k, .11 * k, '#ff5a86', GOLD); fl(e[0] + .15 * k, e[1] + .03 * k, e[2] - .12 * k, .1 * k, GOLD, '#fff6d0'); }
    std(a, h.an.head);
  } else {
    U.cMap.value = toatPaint(h, d); U.cArm.value.set(BK); U.cCuf.value.set('#3b3e49');
    belt(q, h, d, '#0b0b0d', (b, x, y, z, k) => { b.box(.13 * k, .1 * k, .03, GOLD, x, y - .05 * k, z); b.box(.085 * k, .06 * k, .04, '#c98d17', x, y - .03 * k, z); });
    // ปกเสื้อพับ
    b.add(band(h, [a => nk(a) - .02 * k, .012], [a => nk(a) + .045 * k, .035], -Math.PI + .0, Math.PI), '#31343d');
    for (const s of [-1, 1]) { const g = new T.BufferGeometry(), P = [], w = [0, .22, .5, .85, 1.2, 1.5], L = [.14, .2, .12, .09, .075, .06]; for (let i = 0; i < 6; i++) { const a = s * w[i]; P.push(...at(h, a, nk(a) + .04 * k, .045), ...at(h, a * 1.02 + s * .02, nk(a) - L[i] * k, .03)); } const ix = []; for (let i = 0; i < 5; i++) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); b.add(g, '#363943'); }
    // ป้ายชื่อ (ขวาของผู้สวม) และแถบแพร (ซ้ายของผู้สวม) เป็นแผ่นนูนบนอก
    const ty = d.b + (d.n - d.b) * .6 + .055 * k, put = (m, s) => { const a = Math.asin(Math.min(.9, .3 * k / h.rad(s * .45, ty))) * s, e = .06, o = .045 * k, q = at(h, a, ty, o), l = at(h, a - e, ty, o), r = at(h, a + e, ty, o), u = at(h, a, ty + e, o), X = new T.Vector3(r[0] - l[0], 0, r[2] - l[2]).normalize(), Y = new T.Vector3(u[0] - q[0], u[1] - q[1], u[2] - q[2]).normalize(), Z = X.clone().cross(Y).normalize(); m.matrixAutoUpdate = false; m.matrix.makeBasis(X, Z.clone().cross(X), Z).setPosition(...q); };
    const c = document.createElement('canvas'); c.width = 512; c.height = 144; const x = c.getContext('2d'); x.fillStyle = '#ececee'; x.fillRect(0, 0, 512, 144); x.fillStyle = '#08080a'; x.fillRect(9, 9, 494, 126); x.font = '600 84px Mitr, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(d.nm, 256, 80, 460);
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const tm = new T.MeshStandardMaterial({ map: tx, roughness: .6 }); tm.addEventListener('dispose', () => tx.dispose()); put(add(h.an.chest, new T.Mesh(new T.BoxGeometry(.36 * k, .1 * k, .02 * k), tm)), -1);
    const rb = new Builder(); rb.box(.29 * k, .075 * k, .02 * k, GOLD, 0, -.0375 * k, 0); ['#f4e27a', '#ffffff', '#d8455a', '#ffe9a0', '#f6b13c', '#ffffff', '#3f78c8', '#a9d2f2', '#ffffff', '#f0c93c', '#fff2b0'].forEach((q, i) => rb.box(.0246 * k, .058 * k, .03 * k, q, (i - 5) * .0246 * k, -.029 * k, 0)); put(std(rb, h.an.chest), 1);
    // อินทรธนู: ขีดทอง 3 ขีดและดอกทอง
    for (const s of [-1, 1]) { const e = new Builder(), L = .3 * k, w = .19 * k; e.box(L * 1.06, .02 * k, w * 1.1, '#5a5e6c', 0, 0, 0); e.box(L, .032 * k, w, '#0e0e11', 0, 0, 0); for (let i = 0; i < 3; i++) e.box(.022 * k, .012 * k, w * 1.01, GOLD, s * (L * .44 - i * .042 * k), .025 * k, 0); e.cyl(.034 * k, .034 * k, .02 * k, GOLD, -s * L * .12, .025 * k, 0, 8); e.sph(.016 * k, GOLD2, -s * L * .12, .048 * k, 0, { seg: 6, seg2: 5 }); e.cyl(.02 * k, .02 * k, .018 * k, GOLD, -s * L * .32, .025 * k, 0, 8); const m = std(e, h.an.chest); m.position.set(s * d.a[0], d.a[1], 0); m.rotation.set(.55, 0, -s * .5); }
  }
  std(b, h.an.chest); std(q, h.an.hips);
}

// ---------- ชุดกีฬา (6) และชุดมวยไทย (7) ----------
const TEAM = { yadi: ['#e8447a', '#ffffff', '#7d1f45', '1'], virginia: ['#f2b21e', '#1d4f9a', '#1d4f9a', '7'], burley: ['#d5502a', '#ffffff', '#3a2a24', '9'], turkish: ['#12a08c', '#ffe27a', '#173a4a', '5'] };
const MUAY = { yadi: ['#d4213a', '#fff0c8'], virginia: ['#1f4fb0', '#fff0c8'], burley: ['#a5162a', '#fff0c8'], turkish: ['#5a2a9a', '#fff0c8'] };
const txt = (x, s, a, y, h, c, st) => { x.save(); x.translate(a, y); x.scale(h / 100, -h / 100); x.font = 'italic 800 100px Kanit, Mitr, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; if (st) { x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = st; x.strokeText(s, 0, 0); } x.fillStyle = c; x.fillText(s, 0, 0); x.restore(); };
function sporty(h, d, n, add) {
  const id = h.fid, U = h.cu, k = d.k, q = new Builder(), a = new Builder(), std = (b, o) => add(o, b.mesh(matStd({ side: T.DoubleSide, roughness: .6 }))); U.cOn.value = 1;
  if (n === 6) {
    const [c, c2, lo, no] = TEAM[id], legs = x => { x.fillStyle = lo; x.fillRect(-d.w, d.h, d.w * 2, d.b - d.h + .01); for (const s of [-1, 1]) { x.fillStyle = c2; x.fillRect(s > 0 ? d.w * .55 : -d.w * .55 - .05 * k, d.h, .05 * k, d.b - d.h); } x.fillStyle = c2; x.fillRect(-d.w, d.h, d.w * 2, .03 * k); };
    const body = (x, back) => { x.save(); const P = bodice(x, h, d, c, back); x.globalCompositeOperation = 'source-atop'; x.fillStyle = c2; for (const s of [-1, 1]) poly(x, [[s * d.w, d.b], [s * d.w * .5, d.b], [s * d.w, d.s]], c2); x.globalAlpha = .16; for (let i = -6; i < 7; i++) poly(x, [[i * .16 * k, d.b], [i * .16 * k + .06 * k, d.b], [i * .16 * k + .36 * k, d.s], [i * .16 * k + .3 * k, d.s]], '#fff'); x.globalAlpha = 1; x.restore(); legs(x); line(x, P, c2, .05 * k); return P; };
    U.cMap.value = sheet(d, x => { body(x); txt(x, no, 0, d.b + (d.n - d.b) * .48, Math.min(.42 * k, (d.n - d.b) * .8), '#fff', lo); }, x => { body(x, 1); txt(x, d.nm, 0, d.b + (d.s - d.b) * .72, .15 * k, '#fff', lo); txt(x, no, 0, d.b + (d.s - d.b) * .36, .36 * k, '#fff', lo); });
    U.cArm.value.set(c); U.cCuf.value.set(c2); return;
  }
  const [c, g] = MUAY[id], y0 = d.b + (id === 'yadi' ? .17 : .25) * k, shorts = (x, back) => {
    bodice(x, h, d, '#fbf6ea', back); x.save(); x.beginPath(); x.rect(-d.w, d.h, d.w * 2, y0 - d.h); x.clip(); const f = x.createLinearGradient(-d.w, 0, d.w, 0); ['0', '.2', '.38', '.5', '.66', '.82', '1'].forEach((p, i) => f.addColorStop(+p, i % 2 ? c : '#' + new T.Color(c).multiplyScalar(.72).getHexString())); x.fillStyle = f; x.fillRect(-d.w, d.h, d.w * 2, y0 - d.h); for (const s of [-1, 1]) { x.fillStyle = GOLD; x.fillRect(s > 0 ? d.w * .6 : -d.w * .6 - .09 * k, d.h, .09 * k, y0 - d.h); x.fillStyle = '#fff'; x.fillRect(s > 0 ? d.w * .6 + .03 * k : -d.w * .6 - .06 * k, d.h, .03 * k, y0 - d.h); } x.fillStyle = GOLD; x.fillRect(-d.w, d.h, d.w * 2, .045 * k); x.restore(); };
  U.cMap.value = sheet(d, x => { shorts(x); const P = []; for (let i = 0; i <= 40; i++) { const t = (i / 40 - .5) * Math.PI; P.push([Math.sin(t) * h.rad(t, neck(d, t)) * 1.04, neck(d, t)]); } line(x, P, c, .06 * k); }, x => shorts(x, 1)); U.cBare.value = 1; U.cArm.value.set('#fff'); U.cCuf.value.set('#ffffff');
  q.add(band(h, [y0 - .12 * k, .03], [y0 + .09 * k, .03]), '#fff6e0'); q.add(band(h, [y0 - .13 * k, .035], [y0 - .105 * k, .035]), GOLD); q.add(band(h, [y0 + .075 * k, .035], [y0 + .1 * k, .035]), GOLD); std(q, h.an.hips);
  { const c2 = document.createElement('canvas'); c2.width = 512; c2.height = 128; const x = c2.getContext('2d'); x.fillStyle = '#fff6e0'; x.fillRect(0, 0, 512, 128); x.font = '800 104px Kanit, Mitr, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = c; x.fillText('มวยไทย', 256, 72, 480); const t = new T.CanvasTexture(c2); t.colorSpace = T.SRGBColorSpace; const m = new T.MeshStandardMaterial({ map: t, roughness: .6, side: T.DoubleSide }); m.addEventListener('dispose', () => t.dispose());
    const A = id === 'yadi' ? .85 : .6, gg = band(h, [y0 - .1 * k, .045], [y0 + .07 * k, .045], -A, A, 16), uv = []; for (let i = 0; i <= 16; i++) uv.push(i / 16, 0, i / 16, 1); gg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); add(h.an.hips, new T.Mesh(gg, m)); }
  // มงคลคาดศีรษะ และประเจียดรัดแขน
  const H = { yadi: [0, 1.9, 0, .44, .42], virginia: [0, 2.02, .02, .52, .5], burley: [0, 2.36, .02, .62, .6], turkish: [-.03, 1.5, 0, .44, .42] }[id];
  for (let i = 0; i < 40; i++) { const t = i / 40 * 6.28319; a.sph(.05 * k, i % 2 ? c : GOLD, H[0] + Math.sin(t) * H[3], H[1] + Math.cos(t) * -.03, H[2] + Math.cos(t) * H[4], { seg: 7, seg2: 5 }); }
  for (const s of [-.06, .06]) a.cyl(.02 * k, .012 * k, .34 * k, GOLD, H[0] + s, H[1] - .3 * k, H[2] - H[4] - .03, 6, { rx: .25 }); std(a, h.an.head);
  if (h.an.armL) for (const s of ['L', 'R']) { const b = new Builder(); b.add(new T.TorusGeometry(h.armR, h.armR * .24, 8, 20).rotateX(Math.PI / 2), c); b.add(new T.TorusGeometry(h.armR * 1.02, h.armR * .1, 6, 20).rotateX(Math.PI / 2).translate(0, .03 * k, 0), GOLD); b.box(.03 * k, .14 * k, .02, GOLD, (s === 'L' ? -1 : 1) * h.armR * 1.1, -.14 * k, 0); std(b, h.an['arm' + s]); }
}
export const OUTFITS = [{ n: 0, t: 'ชุดเดิม' }, { n: 5, t: 'เครื่องแบบ ยสท.' }, { n: 6, t: 'ชุดกีฬา' }, { n: 4, t: 'ชุดไทย' }, { n: 7, t: 'ชุดมวยไทย' }];
export function wear(h, n) { if (!h.an || h.fit === n) return; h.fit = n; for (const m of h.parts) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } h.parts = []; dressUp(h, n, (o, m) => { m.castShadow = true; m.frustumCulled = false; o.add(m); h.parts.push(m); return m; }); }
