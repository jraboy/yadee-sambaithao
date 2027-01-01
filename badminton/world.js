// สนามและฉาก 3 แบบ สร้างด้วยโค้ดทั้งหมด
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {NET} from './physics.js';
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const L = (c, o = {}) => new T.MeshLambertMaterial({color: c, ...o});
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
const tint = (g, c) => { const k = new T.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g = g.index ? g.toNonIndexed() : g; const m = g.attributes.position.count, b = new Float32Array(m * 3); for (let i = 0; i < m; i++) b.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new T.BufferAttribute(b, 3)); g.deleteAttribute('uv'); return g; };
const merged = list => new T.Mesh(mergeGeometries(list), new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}));
const box = (w, h, d, x, y, z, c, ry = 0) => tint(new T.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
const cyl = (a, b, h, x, y, z, c, n = 8) => tint(new T.CylinderGeometry(a, b, h, n).translate(x, y, z), c);

export const SCENES = [
  {id: 'farm', name: 'ไร่ใบยายามเย็น', court: '#2c6fa8', out: '#173f6b', css: 'linear-gradient(#5b3a86,#e8705a 45%,#ffc46b 62%,#4f7d35 63%,#2f5a2a)'},
  {id: 'sea', name: 'อ่าวริมทะเล', court: '#cf5a3c', out: '#8c3327', css: 'linear-gradient(#3c9fe0,#bfe9f5 50%,#1fa6b8 51%,#35c3c0 66%,#f0d79c 67%)'},
  {id: 'toat', name: 'การยาสูบแห่งประเทศไทย', court: '#2f7d4a', out: '#8a3b34'},
  {id: 'gym', name: 'โรงยิมกลางคืน', court: '#1d8a5b', out: '#0d4a3a', css: 'linear-gradient(#0f1630,#26335f 55%,#8a5a34 56%,#b57a45)'}];

function court(S) {
  const g = new T.Group(), W = 9.4, H = 17.6, px = 110, tex = cv(W * px, H * px, (c, w, h) => {
    c.fillStyle = S.out; c.fillRect(0, 0, w, h); const X = x => (x + W / 2) * px, Z = z => (z + H / 2) * px;
    c.fillStyle = S.court; c.fillRect(X(-3.05), Z(-6.7), 6.1 * px, 13.4 * px);
    for (let i = 0; i < 2600; i++) { c.fillStyle = i % 2 ? '#ffffff08' : '#00000010'; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    c.fillStyle = '#fff'; const l = .055, H1 = (z, a = -3.05, b = 3.05) => c.fillRect(X(a), Z(z) - l * px / 2, (b - a) * px, l * px), V1 = (x, a, b) => c.fillRect(X(x) - l * px / 2, Z(a), l * px, (b - a) * px);
    [-6.7, 6.7, -5.94, 5.94, -1.98, 1.98].forEach(z => H1(z)); [-3.05, 3.05, -2.59, 2.59].forEach(x => V1(x, -6.7, 6.7)); V1(0, -6.7, -1.98); V1(0, 1.98, 6.7);
  });
  const f = new T.Mesh(new T.PlaneGeometry(W, H).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({map: tex})); f.position.y = .012; f.receiveShadow = true; g.add(f);
  const nt = cv(512, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#ffffffb0'; c.lineWidth = 1.3; for (let x = 0; x <= w; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
  const net = new T.Mesh(new T.PlaneGeometry(6.1, .76), new T.MeshBasicMaterial({map: nt, color: '#e9f2ff', transparent: true, side: T.DoubleSide, depthWrite: false})); net.position.y = NET - .4; g.add(net);
  const tape = new T.Mesh(new T.BoxGeometry(6.1, .075, .03), L('#ffffff')); tape.position.y = NET - .037; g.add(tape);
  const post = merged([-3.1, 3.1].flatMap(x => [cyl(.04, .04, NET, x, NET / 2, 0, '#f2b632'), box(.34, .1, .6, x + Math.sign(x) * .1, .06, 0, '#26303f')])); post.castShadow = true; g.add(post); return g;
}
const sky = (...st) => new T.Mesh(new T.SphereGeometry(140, 24, 16), new T.MeshBasicMaterial({side: T.BackSide, fog: false, map: cv(8, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); st.forEach(([p, k]) => g.addColorStop(p, k)); c.fillStyle = g; c.fillRect(0, 0, w, h); })}));
const ground = (c, y = 0) => { const m = new T.Mesh(new T.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), L(c)); m.position.y = y; return m; };
function ridge(z, h, c, n = 40, w = 220, jag = .5) { const s = new T.Shape(); s.moveTo(-w / 2, -2); for (let i = 0; i <= n; i++) s.lineTo(-w / 2 + w * i / n, h * (.45 + .35 * Math.sin(i * .55 + z) + jag * .4 * rnd())); s.lineTo(w / 2, -2); const m = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({color: c, fog: false})); m.position.z = z; return m; }
function clouds(c, n, y, op) { const g = new T.Group(), t = cv(256, 96, (x, w, h) => { for (let i = 0; i < 16; i++) { const a = rr(40, w - 40), b = rr(38, 66), r = rr(16, 30), q = x.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, '#ffffffcc'); q.addColorStop(1, '#ffffff00'); x.fillStyle = q; x.fillRect(0, 0, w, h); } }); for (let i = 0; i < n; i++) { const m = new T.Mesh(new T.PlaneGeometry(rr(24, 44), rr(7, 12)), new T.MeshBasicMaterial({map: t, color: c, transparent: true, opacity: op, fog: false, depthWrite: false})); m.position.set(rr(-90, 90), rr(y, y + 24), -105); g.add(m); } return g; }

function plantGeo() {   // ต้นยาสูบ: ใบกว้างเรียงเวียน ยอดดอกชมพู
  const a = [cyl(.03, .045, 1.25, 0, .62, 0, '#6f9a3c', 6)], greens = ['#3f8a34', '#4f9d3a', '#68b045', '#86c257'];
  for (let i = 0; i < 13; i++) { const len = .78 - i * .035, g = new T.PlaneGeometry(.34 - i * .012, len, 2, 4), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getY(k) / len + .5, e = Math.sin(Math.PI * (.12 + u * .88)); p.setXYZ(k, p.getX(k) * e, .28 * Math.sin(u * 2.4) * len - Math.abs(p.getX(k)) * .2, u * len); } g.computeVertexNormals(); g.rotateY(i * 2.4); g.translate(0, .15 + i * .078, 0); a.push(tint(g, greens[Math.min(3, i / 3.4 | 0)])); }
  for (let i = 0; i < 6; i++) a.push(tint(new T.ConeGeometry(.055, .15, 5).rotateX(Math.PI).translate(Math.cos(i) * .09, 1.34 + (i % 2) * .06, Math.sin(i) * .09), i % 2 ? '#f59ab4' : '#fbd0dc')); return mergeGeometries(a);
}
function farm(g) {
  g.add(sky([0, '#41307a'], [.28, '#8b4a8c'], [.4, '#ea6f5c'], [.48, '#ffb765'], [.51, '#ffe0a0'], [1, '#ffe0a0']), ground('#7d5a40'), clouds('#ffc0a0', 9, 16, .75), ridge(-95, 20, '#8d5a86', 30), ridge(-80, 13, '#6a4a78', 36), ridge(-62, 7, '#3f4d4a', 50));
  const sun = new T.Mesh(new T.CircleGeometry(7, 40), new T.MeshBasicMaterial({color: '#fff0b8', fog: false})); sun.position.set(-20, 13, -98); g.add(sun);
  const pos = []; for (let x = -34; x <= 34; x += 1.35) for (let z = -46; z <= 14; z += 1.05) if (Math.abs(x) > 6.9 || z < -12.5) { if (Math.abs(x - 13) < 4.6 && z < -15 && z > -27) continue; if (Math.abs(x + 17) < 4.6 && z < -18 && z > -30) continue; pos.push([x + rr(-.1, .1), z + rr(-.15, .15)]); }
  const im = new T.InstancedMesh(plantGeo(), new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}), pos.length), m = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color();
  pos.forEach(([x, z], i) => { q.setFromAxisAngle(new T.Vector3(0, 1, 0), rr(0, 6)); const s = rr(.85, 1.2); im.setMatrixAt(i, m.compose(new T.Vector3(x, 0, z), q, new T.Vector3(s, s, s))); im.setColorAt(i, c.setScalar(rr(.8, 1.1))); }); im.frustumCulled = false; g.add(im);
  const B = []; for (const [x, z] of [[13, -21], [-17, -24]]) {   // โรงบ่มใบยา
    B.push(box(6, 4.4, 5, x, 2.2, z, '#a8683c'), box(1.4, 2.4, .1, x, 1.2, z + 2.53, '#5b3320')); for (let i = -2; i <= 2; i++) B.push(box(.1, 4.4, .08, x + i * 1.35, 2.2, z + 2.54, '#7d4a2a'));
    for (const s of [-1, 1]) B.push(tint(new T.BoxGeometry(4.1, .18, 5.8).rotateZ(-s * .62).translate(x + s * 1.6, 5.5, z), '#6d3b34')); B.push(tint(new T.ConeGeometry(3.1, 2.2, 4, 1).rotateY(Math.PI / 4).scale(1.35, 1, 1.1).translate(x, 5.3, z), '#a8683c'), box(1.2, .8, 3, x, 6.9, z, '#7d4a2a'), box(1.7, .14, 3.5, x, 7.35, z, '#6d3b34')); }
  for (const x of [-6, 6]) for (const z of [-10, -3, 4]) B.push(cyl(.05, .07, 4.4, x, 2.2, z, '#5b3a24')); g.add(merged(B));
  const bulbs = []; for (const x of [-6, 6]) for (let k = 0; k < 2; k++) for (let i = 0; i <= 10; i++) bulbs.push(new T.SphereGeometry(.085, 8, 6).translate(x, 4.35 - Math.sin(i / 10 * Math.PI) * .7, -10 + k * 7 + i * .7)); for (let i = 0; i <= 18; i++) bulbs.push(new T.SphereGeometry(.085, 8, 6).translate(-6 + i * 12 / 18, 4.35 - Math.sin(i / 18 * Math.PI) * .9, -10));
  g.add(new T.Mesh(mergeGeometries(bulbs), new T.MeshBasicMaterial({color: '#ffe9a8'}))); return {sun: ['#ffd0a0', 2.6, -6, 9, 5], hemi: ['#ffd9d0', '#6a5a4a', 1.5], fog: ['#d98a70', 30, 120]};
}
function palm(x, z, h, B) {
  const bend = rr(-.9, .9); for (let i = 0; i < 9; i++) { const u = i / 9; B.push(tint(new T.CylinderGeometry(.13 - u * .04, .17 - u * .04, h / 9 + .04, 7).translate(x + bend * u * u, h * (u + 1 / 18), z), i % 2 ? '#9a7048' : '#85603c')); }
  for (let i = 0; i < 10; i++) { const l = rr(2, 2.7), g = new T.PlaneGeometry(.62, l, 2, 7), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getY(k) / l + .5; p.setXYZ(k, p.getX(k) * Math.sin(Math.PI * (.1 + u * .88)), .55 * Math.sin(u * 2) - u * u * 1.35 - Math.abs(p.getX(k)) * .5, u * l); } g.computeVertexNormals(); g.rotateY(i * .63 + rr(-.1, .1)); g.translate(x + bend, h, z); B.push(tint(g, i % 2 ? '#3f9a45' : '#2f8040')); }
  for (let i = 0; i < 3; i++) B.push(tint(new T.SphereGeometry(.15, 8, 6).translate(x + bend + Math.cos(i * 2) * .2, h - .15, z + Math.sin(i * 2) * .2), '#7a9a3a'));
}
function sea(g) {
  g.add(sky([0, '#2f86d6'], [.35, '#6cc3ee'], [.5, '#d8f3f6'], [1, '#d8f3f6']), ground('#efd6a0'), clouds('#ffffff', 9, 20, .9));
  const wt = cv(64, 512, (c, w, h) => { const k = c.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#1b7fa8'); k.addColorStop(.6, '#1fb0b8'); k.addColorStop(.93, '#62d8cf'); k.addColorStop(.97, '#ffffff'); k.addColorStop(1, '#f6e6bd'); c.fillStyle = k; c.fillRect(0, 0, w, h); });
  const w = new T.Mesh(new T.PlaneGeometry(260, 90).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({map: wt})); w.position.set(0, .02, -64); g.add(w);
  const isl = []; for (const [x, z, s] of [[-46, -84, 9], [-31, -92, 12], [34, -88, 13], [52, -82, 8], [8, -98, 7]]) { const k = new T.IcosahedronGeometry(s, 2), p = k.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + .16 * Math.sin(p.getX(i) * 1.1 + p.getY(i) * .7); p.setXYZ(i, p.getX(i) * f * .8, Math.max(-.5, p.getY(i)) * 1.15, p.getZ(i) * .5); } k.computeVertexNormals(); k.translate(x, 0, z); const n = tint(k, '#4f9a5c'), a = n.attributes; for (let i = 0; i < a.position.count; i++) if (a.position.getY(i) < s * .35) { const q = new T.Color('#b9b3a0'); a.color.setXYZ(i, q.r, q.g, q.b); } isl.push(n); } g.add(merged(isl));
  const B = []; for (const [x, z, h] of [[-8, -12, 4.2], [-10.5, -9, 3.8], [8.6, -13, 4.4], [11, -10, 3.9], [-15, -19, 5], [15, -20, 5.2], [-4.5, -20, 4.4], [5.5, -21, 4.8], [-10, 0, 4.6], [10, -2, 4.6]]) palm(x, z, h, B);
  const um = (x, z, a, b) => { B.push(cyl(.04, .04, 2.3, x, 1.15, z, '#ffffff', 6)); for (let i = 0; i < 8; i++) B.push(tint(new T.ConeGeometry(1.4, .6, 2, 1, true, i * Math.PI / 4, Math.PI / 4).translate(x, 2.3, z), i % 2 ? a : b)); B.push(box(.7, .1, 1.7, x + 1.2, .35, z + .2, '#ffffff')); };
  um(-5.2, -14.5, '#f2b632', '#ffffff'); um(4, -15.5, '#2f7fd0', '#ffffff'); um(8, -13.5, '#e85a8a', '#ffe9c0');
  B.push(box(3.4, 2.4, 2.6, -11, 1.5, -15, '#d9a566'), box(3.6, .9, .2, -11, 1.1, -13.65, '#8a5a34')); for (const s of [-1, 1]) B.push(tint(new T.BoxGeometry(2.6, .2, 3.6).rotateZ(-s * .55).translate(-11 + s * 1.05, 3.3, -15), '#b98a4a'));   // ซุ้มหลังคาจาก
  g.add(merged(B)); return {sun: ['#fff3d8', 2.8, 6, 11, 4], hemi: ['#e8f8ff', '#c9a878', 1.7], fog: ['#cdeef2', 60, 170], tick: t => { w.position.z = -64 + Math.sin(t * .7) * .5; }};
}
function gym(g) {
  const fl = cv(512, 512, (c, w, h) => { for (let y = 0; y < 16; y++) for (let x = -1; x < 4; x++) { c.fillStyle = `hsl(28,${44 + rnd() * 8}%,${36 + rnd() * 9}%)`; c.fillRect(x * 128 + (y % 2) * 64, y * 32, 127, 31); } }); fl.wrapS = fl.wrapT = T.RepeatWrapping; fl.repeat.set(10, 10);
  const f = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({map: fl})); g.add(f);
  const B = [box(46, 16, .5, 0, 8, -19, '#26335f'), box(.5, 16, 50, -17, 8, 0, '#1d284d'), box(.5, 16, 50, 17, 8, 0, '#1d284d'), box(46, .4, 50, 0, 14, 0, '#131a33')];
  for (let i = 0; i < 5; i++) { B.push(box(30, .6, 1.2, 0, .3 + i * .6, -11.6 - i * 1.2, i % 2 ? '#3a4a85' : '#31407a')); for (const s of [-1, 1]) B.push(box(1.2, .6, 20, s * (8.6 + i * 1.2), .3 + i * .6, -1, i % 2 ? '#3a4a85' : '#31407a')); }
  for (let i = -3; i <= 3; i++) B.push(box(.25, .5, 50, i * 5, 13.2, 0, '#46568f')); for (let i = 0; i < 6; i++) B.push(box(2.2, 3.4, .1, -12.5 + i * 5, 9, -18.6, ['#f2b632', '#2fa866', '#e85a8a', '#2f9fd0', '#f2b632', '#2fa866'][i])); g.add(merged(B));
  const la = []; for (let x = -2; x <= 2; x++) for (let z = -2; z <= 1; z++) la.push(new T.BoxGeometry(2, .1, .7).translate(x * 5, 12.7, z * 6)); g.add(new T.Mesh(mergeGeometries(la), new T.MeshBasicMaterial({color: '#f4f8ff'})));
  const seats = []; for (let i = 0; i < 5; i++) { for (let x = -14; x <= 14; x += .78) if (rnd() > .18) seats.push([x + rr(-.1, .1), .6 + i * .6, -11.6 - i * 1.2]); for (const s of [-1, 1]) for (let z = -10; z < 8; z += .78) if (rnd() > .2) seats.push([s * (8.6 + i * 1.2), .6 + i * .6, z]); }
  const pg = mergeGeometries([new T.CapsuleGeometry(.2, .35, 3, 8).translate(0, .35, 0), new T.SphereGeometry(.17, 10, 8).translate(0, .88, 0)]), im = new T.InstancedMesh(pg, new T.MeshLambertMaterial(), seats.length), m = new T.Matrix4(), c = new T.Color(), pal = ['#f2b632', '#5cc07a', '#ef7fa2', '#62b4e6', '#f4efe0', '#e8784a'];
  seats.forEach((p, i) => { im.setColorAt(i, c.set(pal[i * 7 % 6])); im.setMatrixAt(i, m.makeTranslation(...p)); }); im.frustumCulled = false; g.add(im);
  return {sun: ['#ffffff', 2.4, 3, 12, 5], hemi: ['#dfe8ff', '#6a5a50', 1.7], fog: ['#131a33', 40, 110], tick: (t, ex) => { for (let i = 0; i < seats.length; i++) { const p = seats[i]; im.setMatrixAt(i, m.makeTranslation(p[0], p[1] + Math.max(0, Math.sin(t * (3 + ex * 8) + i * 1.7)) * (.03 + ex * .28), p[2])); } im.instanceMatrix.needsUpdate = true; }};
}
function office(g) {
  const fl = new T.Mesh(new T.PlaneGeometry(16, 12).rotateX(-Math.PI / 2), L('#c8a57c')); fl.receiveShadow = true; g.add(fl); const B = [];
  B.push(box(16, 5, .2, 0, 2.5, -4, '#f3e7cf'), box(.2, 5, 12, -7, 2.5, 0, '#e9dabd'), box(.2, 5, 12, 7, 2.5, 0, '#e9dabd'), box(16, .25, .1, 0, .12, -3.86, '#8a5f3c'));
  B.push(box(5.2, 2.6, .08, .6, 2.6, -3.87, '#8a5f3c')); for (let i = 0; i < 9; i++) B.push(box(13.8, .012, .012, 0, .008, -3.6 + i * 1.1, '#a98458'));
  // โต๊ะ จอ แป้นพิมพ์ เก้าอี้
  B.push(box(2.3, .1, 1, -2.1, 1.02, -1.5, '#a46a3e'), box(.1, 1, .9, -3.15, .5, -1.5, '#7d4d2c'), box(.1, 1, .9, -1.05, .5, -1.5, '#7d4d2c'), box(1.05, .66, .06, -2.3, 1.62, -1.75, '#22303a'), box(.95, .56, .02, -2.3, 1.62, -1.71, '#7fd0e6'), box(.1, .25, .1, -2.3, 1.2, -1.78, '#22303a'), box(.5, .03, .3, -2.3, 1.08, -1.75, '#22303a'), box(.72, .03, .24, -2.3, 1.085, -1.3, '#eef2f2'), box(.34, .24, .28, -1.35, 1.19, -1.6, '#e85a7a'), box(.3, .16, .26, -1.35, 1.38, -1.6, '#f4efe0'));
  B.push(cyl(.07, .06, .14, -1.75, 1.14, -1.25, '#ffffff', 12), box(.62, .1, .6, -2.3, .58, -.55, '#2e7d3a'), box(.62, .7, .1, -2.3, 1, -.25, '#2e7d3a'), cyl(.05, .05, .5, -2.3, .3, -.55, '#444c52'), cyl(.35, .38, .05, -2.3, .05, -.55, '#444c52', 12));
  B.push(box(1.5, 2.3, .5, 4.6, 1.15, -3.5, '#a46a3e')); for (let r = 0; r < 3; r++) { B.push(box(1.36, .58, .06, 4.6, .48 + r * .72, -3.24, '#7d4d2c')); for (let i = 0; i < 7; i++) B.push(box(.13, .44, .08, 4.1 + i * .165, .44 + r * .72, -3.19, ['#d9412f', '#2c6fa8', '#ffc93c', '#2e7d3a'][(i + r) % 4])); }
  for (const [x, z] of [[3.1, -3.1], [-4.9, -3]]) { B.push(cyl(.3, .22, .5, x, .25, z, '#d98a5a', 12)); for (let i = 0; i < 11; i++) { const a = i * 2.4, k = new T.PlaneGeometry(.26, 1.15, 2, 4), p = k.attributes.position; for (let q = 0; q < p.count; q++) { const u = p.getY(q) / 1.15 + .5; p.setXYZ(q, p.getX(q) * Math.sin(Math.PI * (.1 + u * .88)), u * (1.25 - i * .05), u * u * .7); } k.computeVertexNormals(); k.rotateY(a); k.translate(x, .45, z); B.push(tint(k, i % 2 ? '#3f8a45' : '#5aa850')); } }
  g.add(merged(B)); const win = new T.Mesh(new T.PlaneGeometry(4.9, 2.3), new T.MeshBasicMaterial({map: cv(512, 240, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#7cc8ee'); q.addColorStop(.7, '#dff3f4'); c.fillStyle = q; c.fillRect(0, 0, w, h); for (let k = 0; k < 2; k++) { c.fillStyle = ['#8fb9a0', '#5f9a5c'][k]; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * (.62 + k * .16) + Math.sin(x * .018 + k * 2) * 18); c.lineTo(w, h); c.fill(); } c.fillStyle = '#8a5f3c'; c.fillRect(w / 3 - 4, 0, 8, h); c.fillRect(w * 2 / 3 - 4, 0, 8, h); })})); win.position.set(.6, 2.6, -3.82); g.add(win);
  const mat = new T.Mesh(new T.CircleGeometry(1.25, 48).rotateX(-Math.PI / 2), L('#4f9a6a')); mat.position.set(.4, .01, .6); mat.receiveShadow = true; g.add(mat); return {sun: ['#fff0d8', 2.5, 4, 8, 7], hemi: ['#fff8ec', '#b89a78', 1.7], fog: ['#f3e7cf', 30, 80]};
}
let TOAT = null; export const setToat = m => { TOAT = m; };
function toat(g) {   // ลานหน้าอาคารการยาสูบแห่งประเทศไทย ใช้โมเดลตึกจากเกมผู้พิทักษ์ไร่ใบยา
  g.add(sky([0, '#2f86d6'], [.36, '#7cc8ee'], [.5, '#e4f4f4'], [1, '#e4f4f4']), ground('#7fa35c'), clouds('#ffffff', 10, 22, .95), ridge(-118, 9, '#a9c4cf', 60, 260, .9));
  const pv = cv(512, 512, (c, w, h) => { c.fillStyle = '#d9cdb6'; c.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = `hsl(38,${22 + rnd() * 10}%,${74 + rnd() * 8}%)`; c.fillRect(x * 64 + 1, y * 64 + 1, 62, 62); } }); pv.wrapS = pv.wrapT = T.RepeatWrapping; pv.repeat.set(6, 9); const pl = new T.Mesh(new T.PlaneGeometry(24, 36).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({map: pv})); pl.position.set(0, .006, -4); pl.receiveShadow = true; g.add(pl);
  if (TOAT) { const b = TOAT.clone(true), k = 128; b.scale.multiplyScalar(k); b.position.set(0, -.02, -.1776 * k - 21); g.add(b); }
  const B = []; for (const s of [-1, 1]) { B.push(box(.9, .5, 17, s * 8.4, .25, -1, '#c9b795'), box(.7, .55, 16.8, s * 8.4, .68, -1, '#3f8a45')); for (let i = 0; i < 9; i++) { B.push(tint(new T.SphereGeometry(.2, 8, 6).translate(s * 8.4, .98, -8.6 + i * 1.9), ['#f5a3bd', '#ffd34d', '#ffffff'][i % 3])); } for (const z of [-9.8, 8.2]) { B.push(cyl(.1, .16, 1.9, s * 10.6, .95, z, '#7a5236')); for (let i = 0; i < 5; i++) B.push(tint(new T.IcosahedronGeometry(1.05 - (i % 2) * .2, 1).translate(s * 10.6 + Math.cos(i * 1.3) * .6, 2.5 + (i % 3) * .5, z + Math.sin(i * 1.3) * .6), i % 2 ? '#3f8a45' : '#57a552')); } for (const z of [-7, 0, 7]) B.push(cyl(.035, .05, 3.4, s * 7.2, 1.7, z, '#e9e4d6'), box(.06, 1.5, .62, s * 7.2, 2.5, z + .36, z ? '#2e7d3a' : '#f2b632')); } g.add(merged(B));
  return {sun: ['#fff4dc', 2.8, 5, 11, 6], hemi: ['#eef8ff', '#a8a07a', 1.7], fog: ['#dff0f2', 70, 190]};
}
export function makeWorld(id) { seed = 7; if (id === 'office') { const g = new T.Group(); return {g, info: office(g)}; } const S = SCENES.find(s => s.id === id), g = new T.Group(), info = {farm, sea, gym, toat}[id](g); g.add(court(S)); return {g, info}; }
export function makeShuttle() {
  const g = new T.Group(), cork = new T.Mesh(new T.SphereGeometry(.05, 14, 10), L('#fff6df')), band = new T.Mesh(new T.CylinderGeometry(.052, .05, .03, 14), L('#1d8a5b')); cork.position.y = 0; band.position.y = -.04; g.add(cork, band);
  const sk = new T.Mesh(new T.CylinderGeometry(.05, .125, .2, 16, 1, true).translate(0, -.15, 0), new T.MeshBasicMaterial({color: '#ffffff', side: T.DoubleSide, transparent: true, opacity: .92})); g.add(sk); g.scale.setScalar(1.45); return g;
}
