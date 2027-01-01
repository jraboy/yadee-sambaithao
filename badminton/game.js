import * as T from 'three';
import {SP, makeFx} from './fx.js';
import {makePath, bendPath, at, hitPoint, HALF_W} from './physics.js';
import {loadModel} from './rig.js';
import {CH, byId, getChar, hideAll, evict, file} from './chars.js';
import {OUTFITS} from './cloth.js';
import {PROLOGUE, PROLOGUE2, ROUNDS, FINALE, POSES, SRC, SAFE, FACTS} from './story.js';
import {SCENES, makeWorld, makeShuttle, setToat} from './world.js';
const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = (a, b) => a + Math.random() * (b - a), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const store = {get(k, d) { try { return JSON.parse(localStorage.getItem('nydbad.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('nydbad.' + k, JSON.stringify(v)); } catch {} }};

/* ---------- ข้อมูลที่ปรับได้ ---------- */
const LV = [   // ts ความเร็วลูก, run ความเร็ววิ่ง, think เวลาคิด, err โอกาสพลาด, sm โอกาสตบ, kmh ความเร็วตบ, aim ความฉลาดวางลูก, perf โอกาสตีเป๊ะ
  {n: 'ง่าย', c: '#2e8b4a', d: 'ตีช้า พลาดบ่อย เหมาะกับมือใหม่ มีตัวช่วยวิ่ง', ts: .6, run: 2.9, think: .42, err: .15, sm: .12, kmh: 180, aim: .25, perf: .08, assist: 1},
  {n: 'กลาง', c: '#2c6fa8', d: 'เริ่มวางมุม ตบเป็นครั้งคราว มีตัวช่วยวิ่ง', ts: .7, run: 3.6, think: .3, err: .09, sm: .3, kmh: 215, aim: .5, perf: .2, assist: 1},
  {n: 'ยาก', c: '#c9742a', d: 'ตบหนัก หลอกบ่อย พลาดน้อย ต้องวิ่งเอง', ts: .8, run: 4.3, think: .2, err: .05, sm: .55, kmh: 250, aim: .75, perf: .35, assist: 0},
  {n: 'โหด', c: '#a82f3a', d: 'เร็วเต็มพิกัด แทบไม่พลาด สำหรับมือเก๋าเท่านั้น', ts: .92, run: 5, think: .1, err: .025, sm: .75, kmh: 290, aim: .95, perf: .5, assist: 0}];
const SK = [{n: 'ใบยาสด', s: {band: '#e23d4b'}}, {n: 'ชมพูดอกยา', s: {band: '#ffffff', body: '#ec87a8', boot: '#b8436a'}}, {n: 'ฟ้าใส', s: {band: '#ffc93c', body: '#4a9fe0', boot: '#f4f1e6'}}, {n: 'ใบบ่มทอง', s: {band: '#8a3a1a', body: '#e0a52e', leaf: '#c98a2a', boot: '#6a3a1a'}}, {n: 'แดงเพลิง', s: {band: '#ffffff', body: '#d84a3a', boot: '#3a2222'}}, {n: 'ม่วงมงคล', s: {band: '#ffc93c', body: '#9468cf', flower: '#ffd9ec', boot: '#4a2f7a'}}];
const CAP = {7: 9, 11: 15, 21: 30};

/* ---------- เวที: หมุนเป็นแนวนอนเมื่อถือโทรศัพท์แนวตั้ง ---------- */
if (!$('tF')) { const b = document.createElement('button'); b.id = 'tF'; b.textContent = 'เต็มจอ'; $('tg').prepend(b); }   // หน้าเก่าที่เบราว์เซอร์จำไว้ยังไม่มีปุ่มนี้
const stage = $('stage'); let SW = 1, SH = 1, UI = 1, offY = 0, rot = false;
let fx = null;
const ren = new T.WebGLRenderer({canvas: $('cv'), antialias: true, alpha: true}); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.toneMapping = T.NeutralToneMapping; ren.toneMappingExposure = 1.05;
const sc = new T.Scene(), cam = new T.PerspectiveCamera(46, 1, .1, 320); let PR = Math.min(devicePixelRatio || 1, 1.75);
function fit() {   // พื้นที่ออกแบบขั้นต่ำ 700x376 แล้วย่อหรือขยายทั้งชุดปุ่มให้พอดีจอ จึงไม่มีปุ่มตกจอ
  const w = innerWidth, h = innerHeight; if (w < 2 || h < 2) return; rot = h > w && navigator.maxTouchPoints > 0; SW = rot ? h : w; SH = rot ? w : Math.min(h, h > w ? w * .6 : h); offY = rot ? 0 : (h - SH) / 2;
  stage.style.width = SW + 'px'; stage.style.height = SH + 'px'; stage.style.transform = rot ? `translateX(${w}px) rotate(90deg)` : `translateY(${offY}px)`; UI = Math.min(SW / 700, SH / 376, 1.7); const u = $('ui'); u.style.width = SW / UI + 'px'; u.style.height = SH / UI + 'px'; u.style.transform = `scale(${UI})`;
  ren.setPixelRatio(PR); ren.setSize(SW, SH, false); cam.aspect = SW / SH; cam.updateProjectionMatrix(); if (fx) fx.H.value = SH * PR * 1.15;
}
let fitT; const refit = () => { fit(); clearTimeout(fitT); fitT = setTimeout(fit, 350); }; addEventListener('orientationchange', refit); window.visualViewport?.addEventListener('resize', () => { if (document.activeElement?.tagName !== 'INPUT') refit(); });
addEventListener('resize', fit); fit();
const loc = e => (rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY - offY]).map(v => v / UI);
const sunL = new T.DirectionalLight('#fff', 2.5), hemi = new T.HemisphereLight('#fff', '#888', 1.5); sunL.castShadow = true; sunL.shadow.mapSize.set(1024, 1024); Object.assign(sunL.shadow.camera, {left: -6, right: 6, top: 9, bottom: -9, near: 1, far: 40}); sunL.shadow.bias = -.0008; sunL.shadow.normalBias = .03; sc.add(sunL, sunL.target, hemi);
let world = null, wid = '';
function setWorld(id) { if (id === wid) return; if (world) { sc.remove(world.g); world.g.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); } wid = id; world = makeWorld(id); sc.add(world.g); const i = world.info; sunL.color.set(i.sun[0]); sunL.intensity = i.sun[1]; sunL.position.set(i.sun[2], i.sun[3], i.sun[4]).multiplyScalar(1.6); hemi.color.set(i.hemi[0]); hemi.groundColor.set(i.hemi[1]); hemi.intensity = i.hemi[2]; sc.fog = new T.Fog(...i.fog); }

/* ---------- เสียงสังเคราะห์ ---------- */
let AC = null, nb = null; const opt = {snd: store.get('snd', true), cam: store.get('cam', true), assist: store.get('assist', true), rep: store.get('rep', true), spd: store.get('spd', 1.15)};
function wake() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch { return; } } if (AC.state !== 'running') AC.resume().catch(() => {}); }
addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
function noise(f, q, dur, vol, type = 'bandpass', att = .002, when = 0) { if (!AC || !opt.snd) return; const t = AC.currentTime + when, s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = nb; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(g).connect(AC.destination); s.start(t, Math.random()); s.stop(t + dur + .05); }
function tone(f, dur, vol, type = 'triangle', when = 0, f2 = f) { if (!AC || !opt.snd) return; const t = AC.currentTime + when, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur + .02); }
const sfx = {hit(p) { noise(1500 + p * 700, 1.2, .07 + p * .05, .5 + p * .6); tone(520 + p * 200, .07, .25, 'triangle', 0, 180); if (p > .8) noise(240, .8, .16, .9); }, swish() { noise(900, .8, .16, .14, 'bandpass', .06); }, land() { noise(300, 1, .08, .5); }, net() { noise(700, .6, .18, .35, 'lowpass', .01); }, cheer(v) { noise(1100, .5, 1.7, .2 * v, 'bandpass', .25); noise(1900, .7, 1.3, .1 * v, 'bandpass', .35); for (let i = 0; i < 12 * v; i++) noise(1700, 2, .05, .16, 'bandpass', .002, R(.1, 1.3)); }, perfect(n = 1) { const k = 2 ** (Math.min(7, n - 1) / 12); tone(1046 * k, .12, .12); tone(1568 * k, .2, .1, 'triangle', .07); }, sp() { tone(180, .5, .25, 'sawtooth', 0, 900); noise(500, .6, .7, .4, 'bandpass', .2); tone(1320, .35, .14, 'triangle', .35, 1980); noise(200, .7, .4, .8, 'lowpass', .01, .55); }, full() { [784, 1046, 1318].forEach((f, i) => tone(f, .16, .1, 'triangle', i * .07)); }, win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, .3, .2, 'triangle', i * .13)); }, lose() { [440, 392, 330].forEach((f, i) => tone(f, .32, .16, 'triangle', i * .18)); }, tap() { tone(700, .06, .1); }};

/* ---------- ตัวแปรเกม ---------- */
let rigP, rigO, shuttle, trail, ring, ringO, ring2, clock = 0, cheer = 0;
const mkC = (rig, side) => ({rig, side, x: 0, z: side * 3.4, vx: 0, vz: 0, st: 1, ph: 0, run: 0, sw: null, swt: 0, yaw: side > 0 ? Math.PI : 0, lock: 0, g: 0, slow: 0});
let P, O; const ball = {path: null, t: 0, ts: 1, by: 0, hp: null, pos: {x: 0, y: 1, z: 0, dx: 0, dy: 0, dz: -1}, live: false};
const G = {scr: 'load', ph: 'idle', lv: store.get('lv', 0), to: store.get('to', 7), scene: store.get('scene', 'farm'), skin: store.get('skin', 0), me: store.get('me', 'yadi'), fits: store.get('fits', {}), op: store.get('op', 'turkish'), rd: null, name: store.get('name', ''), s: [0, 0], sv: 0, t: 0, pause: false, train: false, rally: 0, pend: null, plan: null, pts: 0, best: 0};
const joy = {x: 0, y: 0, id: null}, keys = {};
let rec = [], rep = null;
const NLV = {ts: .7, run: 4, err: 0, think: .2, sm: 0, kmh: 250, aim: 0, perf: 0, assist: 1};
let ME = byId(G.me), OP = byId(G.op);
const L = () => G.net ? NLV : G.train ? {...LV[0], ts: .62, run: 5, think: .05, err: 0, sm: 0, perf: 0, aim: .2} : G.rd !== null && G.miss ? {...LV[G.lv], err: LV[G.lv].err + .03 * G.miss, run: LV[G.lv].run * (1 - .04 * G.miss), kmh: LV[G.lv].kmh * (1 - .04 * G.miss)} : LV[G.lv];
const assistOn = () => (G.train || G.net || LV[G.lv].assist) && opt.assist;

/* ---------- ข้อความบนจอ ---------- */
let msgT = 0, banT = 0, popT = 0;
const say = (t, d = 1.1) => { $('msg').textContent = t; msgT = d; }, tip = t => { $('tip').hidden = !t; $('tip').textContent = t || ''; };
const banner = (me, a, b = '') => { const e = $('ban'); e.className = me ? 'me' : ''; e.innerHTML = `<b>${a}</b>${b}`; e.hidden = false; banT = 1.15; };
const pv = new T.Vector3(); function popAt(t, x, y, z) { pv.set(x, y, z).project(cam); const e = $('pop'); e.textContent = t; e.style.left = clamp((pv.x + 1) / 2 * SW / UI, 60, SW / UI - 60) + 'px'; e.style.top = clamp((1 - pv.y) / 2 * SH / UI, 90, SH / UI) + 'px'; e.hidden = false; popT = .6; }
function hud() { $('n0').textContent = G.name || 'คุณ'; $('n1').textContent = G.train ? 'โค้ช' : G.net ? NET.name : OP.n; for (const i of [0, 1]) { $('s' + i).textContent = G.s[i]; $('s' + i).className = G.sv === i ? 'sv' : ''; }
  const q = (i, v) => $(i).querySelector('b').textContent = v; q('tC', opt.cam ? 'ตาม' : 'นิ่ง'); const can = G.train || G.net || LV[G.lv].assist; q('tA', can ? opt.assist ? 'เปิด' : 'ปิด' : 'ล็อก'); $('tA').disabled = !can; $('tR').hidden = !!G.net; q('tR', opt.rep ? 'เปิด' : 'ข้าม'); q('tS', opt.snd ? 'เปิด' : 'ปิด'); }

/* ---------- การตี ---------- */
function startSwing(c, kind) { c.sw = kind; c.swt = 0; }
const swingFor = (c, btn, b) => b.y > 1.7 ? 'over' : btn === 'D' || btn === 'H' ? 'under' : (b.x - c.x) * c.side < -.15 ? 'back' : 'side';
// q: 0 เป๊ะ 1 ดี 2 พอใช้
const gain = (c, v) => { c.g = clamp(c.g + v * (c === O && !G.net ? [.6, .75, .9, 1][G.lv] : G.train ? 1.8 : 1), 0, 100); };
function shot(by, btn, b, q, ax, serve, sp) {
  const me = by === 0 ? P : O, op = by === 0 ? O : P, C = by === 0 ? ME : OP, d = by === 0 ? -1 : 1, lv = L(), nz = [.1, .3, .75][q], g = () => R(-1, 1) * nz, X = sp && SP[C.id];
  let o, tz, tx = ax + g() * .8, name = btn, power = .3, y = b.y; if (X) { btn = X.t === 'S' || X.t === 'F' ? 'T' : X.t; if (X.t === 'S') y = Math.max(y, 2.55); }
  const high = y > 1.7;
  if (btn === 'D') { o = {theta: serve ? 56 : high ? 36 : 50, margin: .7}; tz = (serve ? 6 : [6.15, 5.7, 5.3][q]) + g() * .7; }
  else if (btn === 'H') { o = {theta: high ? -8 : 22, margin: [.06, .18, .4][q]}; tz = serve ? 2.45 + Math.abs(g()) * .5 : [1.05, 1.6, 2.4][q] + Math.abs(g()) * .5; }
  else if (high && X?.t !== 'F') { const kmh = X ? X.kmh : by === 0 ? [285, 245, 200][q] * ME.pw * (.8 + .2 * me.st) : lv.kmh * OP.pw * R(.9, 1.06); o = {speed: kmh / 3.6, margin: .04}; tz = [4.3, 4.7, 5.2][q] + g(); name = 'S'; power = 1; me.st = Math.max(0, me.st - .1); }
  else { o = {theta: 2, margin: [.1, .2, .4][q]}; tz = [5, 5, 5.2][q] + g(); name = 'F'; power = .6; }
  if (X) name = X.t;
  if (!serve && q === 2 && (name === 'S' || name === 'H') && Math.random() < .13) o.net = true;
  if (by === 1 && !serve && !X && Math.random() < lv.err * .5) { if (Math.random() < .5) o.net = true; else { tz = 7.3; } }
  const sg = Math.random() < .5 ? -1 : 1, D = {b: [b.x, y, b.z], tx: clamp(tx, -3.1, 3.1), tz: d * tz, o, name, q, power, srv: !!serve, sp: X ? C.id : '', bend: X?.bend ? X.bend * sg : 0, dx: X?.decoy ? sg * R(1.5, 2.2) : 0, dz: X?.decoy ? d * (X.t === 'H' ? 2.6 : -2.6) : 0};
  if (X) { me.g = 0; if (X.heal) me.st = 1; } else if (!serve) gain(me, [22, 9, 4][q]);
  const path = fly(by, D); if (by === 0) { if (G.net) netEv('shot', {d: D}); else planAI(); } return path;
}
// ปล่อยลูกตามข้อมูลการตี ใช้ร่วมกันทั้งเล่นคนเดียวและออนไลน์
function fly(by, D) {
  const me = by === 0 ? P : O, op = by === 0 ? O : P, d = by === 0 ? -1 : 1, lv = L(), X = D.sp && SP[D.sp], {q, name} = D, b = {x: D.b[0], y: D.b[1], z: D.b[2]}, was = ball.sp, path = makePath(b, D.tx, D.tz, D.o);
  if (D.bend) bendPath(path, D.bend);
  const ai = G.net ? .66 : [.62, .68, .76, .84][G.lv]; ball.path = path; ball.t = 0; ball.by = by; ball.live = true; ball.ts = lv.ts * (name === 'S' ? by === 0 || G.train || X ? .62 : ai : 1) * (X?.fast || 1) * (1 + Math.min(.35, Math.max(0, G.rally - 12) * .02)) * (G.net && by === 0 ? .93 : 1); ball.hp = hitPoint(path, d); ball.name = name; ball.q = q; ball.cross = false; ball.sp = D.sp; ball.hide = !!X?.hide; ball.dec = D.dx && ball.hp ? {x: clamp(ball.hp.x + D.dx * (ball.hp.x * D.dx > 0 ? -1 : 1), -2.5, 2.5), z: d * clamp(d * (ball.hp.z + D.dz), .8, 6.2)} : null; G.rally++; G.pend = null; G.plan = null; ball.hitAt = clock; G.hold = 0;
  const col = X ? X.c : q === 0 ? '#ffd84a' : '#ffffff'; trail.material.color.set(col); trail.material.opacity = X ? .9 : q === 0 ? .75 : .45; tr.length = 0;
  sfx.hit(D.power); if (name === 'S') cheer = Math.max(cheer, .4); fx.hit(b, q, col, D.power);
  const cm = path.netY ? Math.max(1, Math.round((path.netY - 1.55) * 100)) : 0, kmh = Math.round(path.kmh) + ' กม./ชม.';
  if (X) { if (X.slow) op.slow = X.slow; fx.special(me.x, me.z, X.c, D.sp); G.frz = .62; cutIn(by === 0, D.sp, X); sfx.sp(); cheer = 1; }
  else if (name === 'S') banner(by === 0, q === 0 ? 'ตบเต็มแรง' : 'ลูกตบ', kmh); else if (q === 0 && name === 'H' && !path.hitNet) banner(by === 0, 'หยอดเลียดเน็ต', `เหนือเน็ต ${cm} ซม.`); else if (q === 0 && name === 'F') banner(by === 0, 'ลูกดาด', 'เร็วและต่ำ'); else if (q === 0 && name === 'D' && !D.srv) banner(by === 0, 'โด่งท้ายคอร์ต', 'ลึกถึงเส้นหลัง');
  if (by === 0 && !D.srv) { if (q === 0) { G.best++; G.combo++; if (!X) { G.frz = Math.max(G.frz, .07); popAt(G.combo > 1 ? `เป๊ะ x${G.combo}!` : 'เป๊ะ!', b.x, b.y + .5, b.z); sfx.perfect(G.combo); try { navigator.vibrate?.(18); } catch {} } } else G.combo = 0; if (was && !X) { gain(P, 25); banner(true, 'รับไม้ตายได้!', 'พลังเพิ่มขึ้น'); } }
  return path;
}
let cutT = 0; function cutIn(me, id, X) { const e = $('sx'); e.className = me ? 'me' : ''; e.style.setProperty('--c', byId(id).c); e.querySelector('img').src = `p/${id}.webp`; e.querySelector('b').textContent = X.n; e.querySelector('small').textContent = X.d; e.hidden = true; void e.offsetWidth; e.hidden = false; cutT = .95; }
function planAI() {
  const lv = L(), hp = ball.hp; if (!hp) { G.plan = {leave: true}; return; }
  const leave = ball.path.out && Math.random() < [.3, .55, .8, .95][G.lv], fast = ball.name === 'S' ? .1 : 0;
  G.plan = {leave, wait: lv.think * R(.7, 1.3) + (ball.q === 0 ? .08 : 0), x: hp.x + .28, z: hp.z - .15, miss: Math.random() < lv.err + fast + (ball.sp ? [.5, .42, .34, .26][G.lv] : 0) + (ball.q === 0 ? lv.err : 0), done: false};
}
function aiHit() {
  const lv = L(), b = {...ball.pos}, pl = G.plan; pl.done = true;
  const d = Math.hypot(b.x - O.x, b.z - O.z); if (d > 1.5 + OP.rc || pl.miss) { startSwing(O, swingFor(O, 'D', b)); sfx.swish(); return; }
  let q = Math.random() < lv.perf ? 0 : d > 1.1 ? 2 : 1, btn;
  if (G.train) btn = G.rally % 4 < 3 ? 'D' : 'H';
  else if (b.y > 1.7 && Math.random() < lv.sm) btn = 'T';
  else if (Math.random() < lv.aim) btn = P.z > 4 ? 'H' : P.z < 2.6 ? 'D' : Math.random() < .5 ? 'D' : b.y < 1.7 && Math.random() < .5 ? 'T' : 'H';
  else btn = Math.random() < .62 ? 'D' : Math.random() < .6 ? 'H' : 'T';
  const away = P.x > 0 ? -1 : 1, ax = G.train ? R(-1.2, 1.2) : Math.random() < lv.aim ? away * R(1, 2.1) : R(-1.3, 1.3);
  const sp = !G.train && O.g >= 100 && Math.random() < [.4, .55, .75, .9][G.lv]; if (sp) q = 0;
  if (!O.sw) startSwing(O, sp ? 'over' : swingFor(O, btn, b)); O.swt = .1; shot(1, btn, b, q, ax, false, sp);
}
function press(btn) {
  if (G.scr !== 'play' || G.pause) return;
  if (G.net && !G.ready) return;
  if (btn === 'X' && P.g < 100) { if (G.ph === 'rally') popAt('พลังยังไม่เต็ม', P.x, 2.4, P.z); return; }
  if (G.ph === 'serve' && G.sv === 0 && G.t > .25) { if (btn === 'X') return tip('ใช้ไม้ตายได้ตอนรับลูก'); if (btn === 'T') { tip('เสิร์ฟด้วย โด่ง = ลึก หรือ หยอด = สั้น'); return; } startSwing(P, 'under'); G.ph = 'toss'; G.t = 0; G.srv = btn; return; }
  if (G.ph !== 'rally' || ball.by !== 1 || G.pend || P.lock > 0) return;
  const hp = ball.hp, rem = hp ? (hp.t - ball.t) / ball.ts : 9;
  if (btn === 'X') { if (rem > 1.4) return; G.pend = {btn, q: 0, sp: true, at: Math.max(.05, rem - .05)}; return; }
  if (rem > .75) { startSwing(P, 'over'); P.lock = .35; sfx.swish(); popAt('เร็วไป', P.x, 2.4, P.z); return; }
  const err = Math.abs(rem - .06); G.pend = {btn, q: err < .1 ? 0 : err < .24 ? 1 : 2, at: Math.max(.05, rem > .1 ? rem - .05 : .05)};
}
function resolvePend(dt) {
  const q = G.pend; if (!q) return; q.at -= dt; const b = ball.pos;
  if (q.at < .1 && !q.sw) { q.sw = 1; startSwing(P, q.sp && !/[HD]/.test(SP[ME.id].t) ? 'over' : swingFor(P, q.sp ? SP[ME.id].t : q.btn, b)); P.swt = .1 - q.at; }
  if (q.at > 0) return;
  G.pend = null; const d = Math.hypot(b.x - P.x, b.z - P.z), reach = (assistOn() ? 1.65 : 1.45) + ME.rc + (q.sp ? .5 : 0);
  if (d > reach || b.y > 3 || b.y < .08) { P.lock = .3; sfx.swish(); popAt(d > reach ? 'ไกลไป' : 'ไม่โดน', P.x, 2.4, P.z); return; }
  let u = q.q; if (d > 1.05 && u < 2 && !q.sp) u++;
  const jx = joyv().x; shot(0, q.btn, b, u, Math.abs(jx) > .25 ? clamp(jx * 2.3, -2.25, 2.25) : (O.x > 0 ? -1 : 1) * .8, false, q.sp);
}

/* ---------- ลำดับแต้ม ---------- */
function startServe() {
  G.ph = 'serve'; G.t = 0; G.rally = 0; G.pend = G.plan = null; G.combo = 0; G.hold = 0; P.slow = O.slow = 0; ball.sp = ''; ball.hide = false; ball.dec = null; ball.live = false; ball.path = null; rec = []; const even = G.s[G.sv] % 2 === 0;
  const sx = (G.sv === 0 ? 1 : -1) * (even ? 1 : -1) * .85; G.from = {P: [P.x, P.z], O: [O.x, O.z]}; G.home = G.sv === 0 ? {P: [sx, 2.5], O: [-sx, -3.5]} : {O: [sx, -2.5], P: [-sx, 3.5]};
  P.sw = O.sw = null; P.lock = 0; hud(); tip(G.sv === 0 ? 'ตาคุณเสิร์ฟ  โด่ง = ลึก  หยอด = สั้น' : '');
}
function serveNow(by, btn) { const c = by === 0 ? P : O; G.ph = 'rally'; tip(''); const b = {x: c.x + c.side * .35, y: 1, z: c.z - c.side * .35}; shot(by, btn, b, 1, -Math.sign(c.x) * 1.25, true); }
function endRally() {
  const p = ball.path, by = ball.by; let w, why;
  if (p.hitNet) { w = 1 - by; why = 'ติดเน็ต'; } else if (p.out) { w = 1 - by; why = 'ออก'; } else { w = by; why = 'รับไม่ทัน'; }
  if (G.net) { const s2 = G.s.slice(); s2[w]++; netEv('end', {w, s: s2, why}); } point(w, why);
}
function point(w, why, sc2) {
  const p = ball.path, e = p?.end; ball.live = false; sfx.land(); if (e) fx.land(ball.pos.x, ball.pos.z, w === 0 ? '#8be28f' : '#ff9a8a'); G.ph = 'point'; G.t = 0; G.w = w; G.why = why + (ball.name === 'S' && p ? ` ${Math.round(p.kmh)} กม./ชม.` : '');
  if (G.train) { say(w === 0 ? 'เยี่ยม!' : why); G.sv = 1; } else { if (sc2) G.s = sc2; else G.s[w]++; G.sv = w; say(w === 0 ? (why === 'รับไม่ทัน' ? 'ได้แต้ม!' : 'คู่แข่ง' + why) : why); gain(w === 0 ? P : O, 8); gain(w === 0 ? O : P, 16); if (w === 0) fx.confetti(P.x, P.z - 1); }
  cheer = 1; sfx.cheer(w === 0 ? 1 : .45); startSwing(w === 0 ? P : O, 'win'); startSwing(w === 0 ? O : P, 'sad'); hud();
  if (!G.train) { const [a, b] = G.s, m = Math.max(a, b); G.over = m >= G.to && (Math.abs(a - b) >= 2 || m >= CAP[G.to]); }
  G.wantRep = !G.train && !G.net && opt.rep && (ball.name === 'S' || ball.sp || G.rally > 7 || G.over) && rec.length > 30;
}
function startReplay() {
  const t1 = rec[rec.length - 1].t, t0 = Math.max(rec[0].t, ball.hitAt - .8), pts = rec.filter(r => r.t >= t0); rep = {pts, t: t0, t1, hit: ball.hitAt, by: ball.by, a: Math.random() < .5 ? 1 : -1}; G.ph = 'replay'; $('rp').hidden = false; $('rp').querySelector('p').textContent = G.why; $('msg').textContent = ''; $('ban').hidden = true; ctl(false); rep.boom = false; rep.q = ball.q; rep.c = '#' + trail.material.color.getHexString();
}
function stopReplay() { rep = null; $('rp').hidden = true; ctl(true); next(); }
function next() { if (G.over) finish(); else startServe(); }
function ctl(v) { for (const i of ['joy', 'bD', 'bH', 'bT', 'bX']) $(i).hidden = !v; }
function finish() {
  if (G.net) return netFinish();
  const win = G.s[0] > G.s[1], lv = G.lv + 1, pts = G.s[0] * (G.usedAssist ? 1 : lv) * (win ? 2 : 1), rk = store.get('rank', []);
  rk.push({n: G.name, p: pts, r: `${G.s[0]}-${G.s[1]}`, l: LV[G.lv].n, d: Date.now()}); rk.sort((a, b) => b.p - a.p); store.set('rank', rk.slice(0, 20)); if (win) { const s = store.get('stars', {}); s[G.lv] = Math.max(s[G.lv] || 0, G.s[1] === 0 ? 3 : G.s[1] <= G.to / 2 ? 2 : 1); store.set('stars', s); }
  G.ph = 'over'; win ? sfx.win() : sfx.lose(); startSwing(win ? P : O, 'win'); startSwing(win ? O : P, 'sad');
  const sub = `<p>คะแนนที่ได้ <b>${pts}</b> (แต้ม x ${G.usedAssist ? '1 เพราะใช้ตัวช่วยวิ่ง' : 'ระดับ ' + lv}${win ? ' x 2 โบนัสชนะ' : ''}) ตีเป๊ะ ${G.best} ครั้ง</p><p style="font-size:14px">รู้หรือไม่: ${FACTS[Math.random() * FACTS.length | 0]}</p>`;
  if (G.rd !== null) { G.miss = win ? 0 : Math.min(5, (G.miss || 0) + 1); if (win) store.set('story', Math.max(store.get('story', 0), G.rd + 1)); return dlg(`<h2>${win ? 'ผ่านรอบ ' + (G.rd + 1) + ' แล้ว!' : 'ยังไม่ผ่าน ลองใหม่ได้'}</h2><div class="big">${G.s[0]} : ${G.s[1]}</div>${win ? sub : '<p>รอบหน้าคู่แข่งจะอ่อนลงเล็กน้อย สู้ต่อได้เลย</p>' + sub}<div class="r">${win ? '<button class="b go" data-a="won">ไปต่อ</button>' : '<button class="b go" data-a="again">แข่งอีกครั้ง</button><button class="b" data-a="story">หน้าเนื้อเรื่อง</button>'}<button class="b" data-a="home">หน้าแรก</button></div>`); }
  dlg(`<h2>${win ? 'ชนะแล้ว!' : 'แพ้ไปนิดเดียว'}</h2><div class="big">${G.s[0]} : ${G.s[1]}</div>${sub}<div class="r"><button class="b go" data-a="again">แข่งอีกครั้ง</button><button class="b" data-a="opp">เปลี่ยนคู่แข่ง</button><button class="b" data-a="home">หน้าแรก</button></div>`);
}
const dressUp = (c, id, me) => { if (id === 'yadi') c.dress(SK[me ? G.skin : (G.skin + 2) % SK.length].s); c.wear(me ? G.fits[id] || 0 : id === G.me ? 6 : byId(id).t === 'kid' ? 6 : 0); c.hold(true); };
const wait = t => { $('wait').hidden = !t; $('wait').firstChild.textContent = t || ''; };
const SPD = [[1, 'สบาย'], [1.15, 'ปกติ'], [1.35, 'เร็ว']], spdSeg = () => SPD.map(([v, n]) => `<button data-i="${v}" data-s="${v}" aria-pressed="${v === opt.spd}">${n}</button>`).join('');
let toatOk = false; const prep = async id => { if (id === 'toat' && !toatOk) { setToat((await file('toat')).scene); toatOk = true; } };
async function use(list, place) {   // โหลดตัวละครที่ต้องใช้ แสดงข้อความรอเฉพาะตอนโหลดนานจริง
  const tm = setTimeout(() => wait('กำลังเรียกตัวละครลงสนาม...'), 120); try { const r = []; await prep(place); for (const [id, sl] of list) r.push(await getChar(id, sl, sc)); return r; } catch (e) { console.error(e); dlg('<h2>โหลดตัวละครไม่สำเร็จ</h2><p>โปรดตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง</p><div class="r"><button class="b go" data-a="home">หน้าแรก</button></div>'); return null; } finally { clearTimeout(tm); wait(''); }
}
async function startMatch(train) {
  if (G.busy) return; G.busy = true; ME = byId(G.me); OP = byId(train ? 'yadi' : G.op); const r = await use([[ME.id, 'p'], [OP.id, OP.id === ME.id || OP.id === 'yadi' ? 'o' : 'p']], G.place || G.scene); G.busy = false; if (!r) return; [rigP, rigO] = r; P.rig = rigP; O.rig = rigO; evict(r);
  Object.assign(G, {s: [0, 0], sv: train ? 1 : 0, train, over: false, pause: false, best: 0, combo: 0, frz: 0, net: false, usedAssist: false}); P.g = O.g = 0; fx.clear(); store.set('lv', G.lv); store.set('to', G.to); store.set('scene', G.scene); store.set('op', G.op);
  setWorld(G.place || G.scene); hideAll(); dressUp(rigP, ME.id, true); dressUp(rigO, OP.id, false); rigP.show(true); P.x = .8; P.z = 2.5; O.x = -.8; O.z = -3.5; P.st = O.st = 1; $('rp').hidden = true; ctl(true); rep = null; show('play'); startServe();
}

/* ---------- การเคลื่อนที่ ---------- */
function joyv() { let x = joy.x + (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), y = joy.y + (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } return {x, y}; }
function move(c, vx, vz, dt, max) {
  const k = 1 - Math.exp(-dt * 11); c.vx += (vx - c.vx) * k; c.vz += (vz - c.vz) * k; c.x = clamp(c.x + c.vx * dt, -3.4, 3.4); c.z = c.side * clamp(c.side * (c.z + c.vz * dt), .55, 7.5);
  const v = Math.hypot(c.vx, c.vz); c.run += (Math.min(1, v / 3) - c.run) * Math.min(1, dt * 12); c.ph += v * dt * 3.3; c.st = clamp(c.st + (v > 1.5 ? -.05 * v / max / (c === P ? ME : OP).st : .14 * (c === P ? ME : OP).st) * dt, 0, 1);
  const base = c.side > 0 ? Math.PI : 0, tw = clamp(c.vx * .13, -.6, .6) * (c.side > 0 ? -1 : 1); c.yaw += (base + tw - c.yaw) * Math.min(1, dt * 9); if (c.sw) { c.swt += dt; if (c.swt > .42 && c.sw !== 'win' && c.sw !== 'sad') c.sw = null; } c.lock -= dt;
}
function toward(c, x, z, sp, dt) { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), v = d < .05 ? 0 : Math.min(sp, d * 7); move(c, dx / (d || 1) * v, dz / (d || 1) * v, dt, sp); return d; }
function step(dt) {
  clock += dt; G.t += dt; const j = joyv(), jm = Math.hypot(j.x, j.y), ps = 5.1 * ME.sp * (.72 + .28 * P.st) * (P.slow > 0 ? .58 : 1), lv = L(), os = (lv.run || 4) * OP.sp * (O.slow > 0 ? .6 : 1); P.slow -= dt; O.slow -= dt;
  if (G.ph === 'serve' || G.ph === 'toss') {
    toward(P, ...G.home.P, 5, dt); toward(O, ...G.home.O, 5, dt); if (G.net) netTick(dt); const c = G.sv === 0 ? P : O; Object.assign(ball.pos, {x: c.x + c.side * .35, y: 1, z: c.z - c.side * .4, dx: 0, dy: -1, dz: 0});
    if (G.ph === 'toss' && G.t > .1) serveNow(0, G.srv); else if (G.ph === 'serve' && G.sv === 1 && G.t > 1.3 && !G.net) { if (!O.sw) { startSwing(O, 'under'); } else if (O.swt > .09) serveNow(1, G.train || Math.random() < .6 ? 'D' : 'H'); } return;
  }
  if (G.ph === 'point' || G.ph === 'over') { move(P, 0, 0, dt, 5); move(O, 0, 0, dt, 5); if (G.ph === 'point' && G.t > 1.25) G.wantRep ? startReplay() : next(); return; }
  // ผู้เล่น
  const inc = ball.by === 1, hp = ball.hp;
  if (jm > .15) move(P, j.x * ps, j.y * ps, dt, ps);
  else if (assistOn()) { G.usedAssist = true; if (inc && clock - ball.hitAt < .25) move(P, 0, 0, dt, ps); else if (inc && hp && !ball.path.out) toward(P, hp.x - .25, hp.z + .15, ps * .92, dt); else toward(P, 0, 3.5, ps * .6, dt); } else move(P, 0, 0, dt, ps);
  // คู่แข่ง
  const pl = G.plan; if (G.net) netTick(dt);
  if (G.net) { const q = NET.op, a = Math.min(.25, clock - q.t); toward(O, clamp(-(q.x + q.vx * a), -3.4, 3.4), Math.min(-.55, -(q.z + q.vz * a)), 9, dt); } else if (!inc && pl && !pl.leave && !pl.done) { pl.wait -= dt; if (pl.wait < 0) toward(O, pl.x, pl.z, os * (.8 + .2 * O.st), dt); else move(O, 0, 0, dt, lv.run); } else toward(O, 0, -3.5, lv.run * .7, dt);
  // ลูก
  ball.t += dt * ball.ts; const pz = ball.pos.z; at(ball.path, ball.t, ball.pos); if (ball.path.hitNet && !ball.cross && Math.abs(ball.pos.z) < .12) { ball.cross = true; sfx.net(); }
  if (!inc && pl && !pl.leave && !pl.done && hp) { const rem = (hp.t - ball.t) / ball.ts; if (rem < .1 && !O.sw && !pl.miss) { startSwing(O, swingFor(O, 'D', hp)); } if (rem <= 0) aiHit(); }
  if (inc) resolvePend(dt);
  if (ball.path && ball.t >= ball.path.T) { if (G.net && ball.by === 0) { G.hold += dt; if (G.hold > 14) netLost(); } else endRally(); }
}

/* ---------- วาดภาพ ---------- */
const snap = c => ({x: c.x, z: c.z, yaw: c.yaw, run: c.run, ph: c.ph, sw: c.sw, st: c.swt}), up = new T.Vector3(0, 1, 0), vel = new T.Vector3(), cp = new T.Vector3(0, 5, 11), ct = new T.Vector3(), tp = new T.Vector3(), tt = new T.Vector3(), tr = [];
function putBall(b, dt) { shuttle.position.set(b.x, b.y, b.z); vel.set(b.dx, b.dy, b.dz); if (vel.lengthSq() > 1e-8) shuttle.quaternion.setFromUnitVectors(up, vel.normalize());
  tr.unshift([b.x, b.y, b.z]); tr.length = Math.min(tr.length, 14); const a = trail.geometry.attributes.position; for (let i = 0; i < 14; i++) { const q = tr[Math.min(i, tr.length - 1)], w = .07 * (1 - i / 14); a.setXYZ(i * 2, q[0], q[1] + w, q[2]); a.setXYZ(i * 2 + 1, q[0], q[1] - w, q[2]); } a.needsUpdate = true; }
function rings() {
  const hp = ball.hp, on = G.scr === 'play' && G.ph === 'rally' && ball.by === 1 && hp && ball.live; ring.visible = ringO.visible = !!on; ring2.visible = false; if (!on) return;
  const dc = ball.dec; ring2.visible = !!dc; const rem = (hp.t - ball.t) / ball.ts, d = Math.hypot(hp.x - P.x, hp.z - P.z), c = ball.path.out ? '#ff5a3c' : d < 1.15 ? '#6dff5a' : '#ffe03c'; if (rem < -.25) { ring.visible = ringO.visible = false; return; }
  ring.position.set(hp.x, .03, hp.z); ringO.position.copy(ring.position); ringO.scale.setScalar(1 + clamp(rem, 0, 1.3) * 1.5); ring.material.color.set(c); ringO.material.color.set(c); ring.material.opacity = Math.abs(rem - .06) < .1 ? .85 : .4; if (dc) { ring2.visible = rem > .25; ring2.position.set(dc.x, .03, dc.z); ring2.scale.copy(ringO.scale); }
}
// แทรกภาพระหว่างเฟรมที่บันทึกไว้ เพื่อให้ภาพช้าลื่น
function mixRec(a, b, t) {
  const k = clamp((t - a.t) / (b.t - a.t || 1), 0, 1), l = (x, y) => x + (y - x) * k, c = (p, q) => ({x: l(p.x, q.x), z: l(p.z, q.z), yaw: l(p.yaw, q.yaw), run: l(p.run, q.run), ph: l(p.ph, q.ph), sw: p.sw === q.sw ? p.sw : k < .5 ? p.sw : q.sw, st: p.sw === q.sw ? l(p.st, q.st) : k < .5 ? p.st : q.st});
  return {t, p: c(a.p, b.p), o: c(a.o, b.o), b: {x: l(a.b.x, b.b.x), y: l(a.b.y, b.b.y), z: l(a.b.z, b.b.z), dx: l(a.b.dx, b.b.dx), dy: l(a.b.dy, b.b.dy), dz: l(a.b.dz, b.b.dz)}};
}
let last = 0, slow = 0, fr = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (document.hidden) return;
  if (G.scr === 'play' && !G.pause) { const avg = dt > .03; slow = avg ? slow + 1 : Math.max(0, slow - .5); if (slow > 50 && PR > .9) { PR = Math.max(.85, PR - .3); slow = 0; fit(); } }
  tick(dt); if (G.scr === 'play' && !G.pause) fx.update(dt, cam); ren.render(sc, cam);
}
function tick(dt) {
  const play = G.scr === 'play'; cheer = Math.max(0, cheer - dt * .5); world?.info.tick?.(performance.now() / 1000, cheer);
  if (msgT > 0 && (msgT -= dt) <= 0) $('msg').textContent = ''; if (cutT > 0 && (cutT -= dt) <= 0) $('sx').hidden = true; if (banT > 0 && (banT -= dt) <= 0) $('ban').hidden = true; if (popT > 0 && (popT -= dt) <= 0) $('pop').hidden = true;
  if (!play) { if (ring2) ring2.visible = false; clockM += dt; shuttle.visible = trail.visible = ring.visible = ringO.visible = false; return G.scr === 'cut' ? cutTick(dt) : G.scr === 'fit' ? fitTick(dt) : menuTick(dt); }
  if (cam.fov !== 46) { cam.fov = 46; cam.updateProjectionMatrix(); cp.set(0, 5, 11); }
  rigO.show(true); shuttle.visible = trail.visible = true;
  if (G.pause) return;
  if (G.ph === 'replay') {
    const near = Math.abs(rep.t - rep.hit) < .22; rep.t += dt * (near ? .42 : .9); let i = rep.pts.findIndex(r => r.t > rep.t); if (i < 1) i = i < 0 ? rep.pts.length - 1 : 1; const r = mixRec(rep.pts[i - 1], rep.pts[i], rep.t);
    rigP.pose({...r.p, t: r.t}); rigO.pose({...r.o, t: r.t}); putBall(r.b, dt); ring.visible = ringO.visible = false; if (!rep.boom && rep.t >= rep.hit) { rep.boom = true; fx.hit(r.b, rep.q, rep.c, 1); sfx.hit(.8); } const h = rep.by === 0 ? r.p : r.o, d = rep.by === 0 ? 1 : -1;
    if (rep.t < rep.hit + .18) { const nr = Math.abs(h.z) < 3.6; cam.position.set(h.x + rep.a * (nr ? 3.3 : 2.5), .75, h.z - d * (nr ? Math.max(0, Math.abs(h.z) - .7) : 2.9)); cam.lookAt(h.x, 1.45, h.z); } else { cam.position.set(h.x + rep.a * 1.6, 2.5, h.z + d * 3.2); cam.lookAt(r.b.x, r.b.y * .6, r.b.z); }
    if (rep.t >= rep.t1) stopReplay(); return;
  }
  if (G.frz > 0) { G.frz -= dt; rigP.pose({...snap(P), t: clock}); rigO.pose({...snap(O), t: clock}); if (ball.sp) { const c = ball.by === 0 ? P : O, k = 1 - Math.exp(-dt * 7); tp.set(c.x * .8 + 1.3, 1.9, c.z + (ball.by === 0 ? 3.9 : 3.6)); tt.set(c.x, 1.25, c.z); cp.lerp(tp, k); ct.lerp(tt, k); cam.position.copy(cp); cam.lookAt(ct); fx.tail(ball.pos, SP[ball.sp].c, 2); } return; }
  step(dt * (G.net ? NET.spd : opt.spd)); if (G.ph === 'replay' || G.scr !== 'play') return;
  const sP = snap(P), sO = snap(O); rigP.pose({...sP, t: clock}); rigO.pose({...sO, t: clock}); putBall(ball.pos, dt); rings(); const u = ball.path ? ball.t / ball.path.T : 0, inv = ball.hide && ball.live && u > .22 && u < .62; shuttle.visible = trail.visible = !inv; if (ball.sp && ball.live && !inv) fx.tail(ball.pos, SP[ball.sp].c, 2); for (const c of [P, O]) if (c.slow > 0 && Math.random() < .3) fx.p(c.x + R(-.4, .4), .1, c.z + R(-.3, .3), 0, 1, 0, '#ffb070', .2, .5, 0, 0);
  if (G.ph === 'rally' || G.ph === 'point') { rec.push({t: clock, p: sP, o: sO, b: {...ball.pos}}); if (rec.length > 420) rec.shift(); }
  $('e0').style.setProperty('--w', P.st * 100 + '%'); $('e1').style.setProperty('--w', O.st * 100 + '%'); $('g0').style.setProperty('--w', P.g + '%'); $('g1').style.setProperty('--w', O.g + '%'); const bx = $('bX'), fl = P.g >= 100; bx.style.setProperty('--g', P.g + '%'); if (bx.classList.contains('full') !== fl) { bx.classList.toggle('full', fl); if (fl) { sfx.full(); popAt('ไม้ตายพร้อม!', P.x, 2.6, P.z); } }
  const f = opt.cam; tp.set(f ? P.x * .45 : 0, f ? 3.9 + P.z * .09 : 5, f ? 6.1 + P.z * .95 : 12.6); tt.set(f ? P.x * .22 : 0, .95, f ? -2.6 + P.z * .15 : -2); const k = 1 - Math.exp(-dt * 4.5); cp.lerp(tp, k); ct.lerp(tt, k); cam.position.copy(cp); cam.lookAt(ct);
}
let clockM = 0, pz = 0;
const setCam = (f, px, py, pz, tx, ty, tz) => { if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); } cam.position.set(px, py, pz); cam.lookAt(tx, ty, tz); };
function menuTick() {
  const sk = G.scr === 'skin'; if (!rigP) return; const big = rigP.h > 2.2 || ['burley', 'aphid', 'aphidking'].includes(rigP.id) ? 1.14 : 1, u = clockM - pz;
  if (sk) { const turn = u < 1.5 ? Math.PI * 2 * (1 - (1 - u / 1.5) ** 3) : Math.sin((u - 1.5) * .7) * .75; rigP.pose({x: 0, z: 3, yaw: turn, run: 0, ph: 0, sw: null, st: 0, t: clockM}); const d = 4.75 * Math.max(.92, rigP.h / 2.15) * (/horn/.test(rigP.id) ? 1.2 : big > 1 ? 1.06 : 1); return setCam(38, -.62, 1.6, 3 + d, -.62, .689 * d / 2 - .14, 3); }
  const sw = u < 1.4 ? 'win' : clockM % 6 < 1 ? 'over' : null; rigP.pose({x: 0, z: 3, yaw: -.1 + Math.sin(clockM * .6) * .3, run: 0, ph: 0, sw, st: sw === 'win' ? u : (clockM % 6) * .42, t: clockM});
  setCam(38, -1.3, 1.5, 3 + 3.9 * big, -1.15, 1.12, 0);
}
/* ---------- คัตซีน ---------- */
let cut = null;
async function playCut(S, title, then) {
  if (G.busy) return; G.busy = true; const r = await use(S.cast.map(id => [id, 'p']), S.w); G.busy = false; if (!r) return; evict(r); setWorld(S.w); hideAll(); const half = Math.ceil(r.length / 2);
  cut = {S, r, then, i: -1, t: 0, u: 0, pos: r.map((c, i) => { const L = i < half && !(r.length === 4 && i === 2), n = r.length; const x = n === 2 ? (i ? 1.05 : -1.05) : n === 3 ? [-1.5, -.1, 1.55][i] : [-2.2, -.8, .8, 2.3][i]; return [x, S.w === 'office' ? .6 : 3 + (i % 2) * -.25, -x * .28]; }), cx: 0};
  r.forEach((c, i) => { dressUp(c, S.cast[i], S.cast[i] === G.me || S.cast[i] === 'yadi'); if (S.w === 'office') { c.hold(false); if (S.cast[i] === 'yadi') c.wear(5); } c.show(true); }); show('cut'); $('cT').textContent = title || ''; nextLine();
}
function nextLine() {
  if (!cut) return; if (cut.n < cut.full) { cut.n = cut.full; $('cX').textContent = cut.S.lines[cut.i][1]; return; }
  cut.i++; if (cut.i >= cut.S.lines.length) return endCut(); const [w, t] = cut.S.lines[cut.i], d = byId(w); cut.u = 0; cut.n = 0; cut.full = t.length; cut.who = cut.S.cast.indexOf(w); $('cB').style.setProperty('--c', d.c); $('cI').src = `p/${w}.webp`; $('cN').textContent = d.n; $('cX').textContent = ''; tone(d.t === 'bug' ? 240 : 620, .08, .12);
}
function endCut() { const f = cut?.then; cut = null; f?.(); }
function cutTick(dt) {
  if (!cut) return; cut.t += dt; cut.u += dt; const S = cut.S, L = S.lines[cut.i]; if (cut.n < cut.full) { cut.n = Math.min(cut.full, cut.n + dt * 42); $('cX').textContent = L[1].slice(0, Math.ceil(cut.n)); }
  cut.r.forEach((c, i) => { const [x, z, y] = cut.pos[i], on = i === cut.who, sw = on && L[2] ? L[2] : null, lp = sw === 'over' || sw === 'under' ? cut.u % 1.5 : cut.u; c.pose({x, z, yaw: y + (on ? 0 : (cut.pos[cut.who][0] - x) * .18), run: 0, ph: 0, sw: sw && (sw === 'win' || sw === 'sad' || lp < .42) ? sw : null, st: lp, t: cut.t + i * .7}); });
  const f = cut.pos[cut.who], k = 1 - Math.exp(-dt * 3.2), n = cut.r.length; cut.cx += (f[0] * .5 - cut.cx) * k; const d = (n > 3 ? 6.3 : n > 2 ? 5.3 : 4.7) - Math.min(.5, cut.u * .12); setCam(42, cut.cx * .8 + Math.sin(cut.t * .3) * .25, 1.75, f[1] + d, cut.cx, .74, f[1] - .5);
}
$('cut').addEventListener('click', e => { if (e.target.closest('#cS')) endCut(); else nextLine(); });
/* ---------- ยืดเหยียดกับน้องยาดี ---------- */
let fit2 = null;
async function startFit(list, then) {
  if (G.busy) return; G.busy = true; const r = await use([['yadi', 'p']]); G.busy = false; if (!r) return; setWorld('office'); hideAll(); const c = r[0]; c.wear(5); c.hold(false); c.show(true); fit2 = {c, list, i: -1, then, pause: false, ok: 0}; show('fit'); fitNext();
}
function fitNext() {
  const f = fit2; f.i++; if (f.i >= f.list.length) return fitDone(); const p = f.p = POSES[f.list[f.i]]; f.t = -3; f.side = 0; f.last = 99;
  $('fN').textContent = p.n; $('fP').textContent = 'ยืดส่วน: ' + p.p; $('fH').textContent = p.how; $('fR').textContent = SAFE + '  ' + SRC; $('fD').innerHTML = f.list.map((_, i) => `<i class="${i <= f.i ? 'on' : ''}"></i>`).join(''); $('fK').textContent = f.i === f.list.length - 1 ? 'เสร็จสิ้น' : 'ท่าถัดไป';
}
function fitTick(dt) {
  const f = fit2; if (!f) return; const p = f.p; f.w = (f.w || 0) + dt; if (!f.pause) f.t += dt; const sd = p.alt ? Math.floor(Math.max(0, f.t) / p.alt) % 2 : f.side, u = p.alt ? Math.max(0, f.t) % p.alt : Math.max(0, f.t);
  f.c.stretch(p.k, f.t < 0 ? 0 : u, sd ? -1 : 1, f.w, .4, .6); setCam(36, 1.45, 1.55, 6.3, 1.5, 1.08, .4);
  const left = f.t < 0 ? Math.ceil(-f.t) : Math.ceil(p.s - f.t); if (left !== f.last) { f.last = left; $('fT').textContent = Math.max(0, left); if (!f.pause && (f.t < 0 || left <= 3)) tone(f.t < 0 ? 440 : 660, .07, .12); }
  const nm = sd ? 'ข้างขวา' : 'ข้างซ้าย'; $('fS').textContent = f.pause ? 'พักอยู่' : f.t < 0 ? (f.side ? 'สลับข้าง เตรียมตัว' : 'เตรียมตัว') : p.rep ? `ครั้งที่ ${Math.min(p.rep, Math.floor(f.t / 3) + 1)} จาก ${p.rep}  ยกขึ้น แล้วปล่อยลง` : p.alt ? `บิด${nm} นับ 1-5` : p.sides > 1 ? `ค้าง${nm} ทำตามแบบส่องกระจก` : 'ค้างไว้ หายใจสบาย ๆ';
  if (f.t >= p.s) { sfx.perfect(); if (p.sides > 1 && !f.side) { f.side = 1; f.t = -2; f.last = 99; } else { f.ok++; fitNext(); } }
}
function fitDone() {
  const f = fit2, n = store.get('fit', 0) + (f.ok ? 1 : 0); fit2 = null; store.set('fit', n); f.c.hold(true); if (f.then) return f.then(); sfx.win(); menuTwo(); dlg(`<h2>${f.ok ? 'ยืดครบแล้ว เยี่ยมมาก!' : 'ไว้มายืดกันใหม่นะ'}</h2><p>ทำได้ ${f.ok} ท่า ยืดเหยียดกับน้องยาดีมาแล้ว ${n} รอบ</p><ul>${FACTS.slice(0, 4).map(x => `<li>${x}</li>`).join('')}</ul><div class="r"><button class="b go" data-a="home">หน้าแรก</button><button class="b" data-a="fit">ทำอีกรอบ</button></div>`);
}
const fitMenu = () => dlg(`<h2>ยืดเหยียดระหว่างทำงาน</h2><p>น้องยาดีพาทำทีละท่า มีเวลานับถอยหลัง แขนน้องสั้น โปรดยึดคำอธิบายเป็นหลัก</p><p style="font-size:14px">${SAFE}<br>${SRC}</p><div class="r"><button class="b go" data-f="1,2,3">พักสั้น 3 ท่า</button><button class="b" data-f="0,1,2,3,4,5,6,7">ชุดเต็ม 8 ท่า</button><button class="b" data-a="close">ปิด</button></div>`);
$('fX').onclick = () => { fit2.then = fit2.then ? fit2.then : null; fit2.i = 99; fitDone(); }; $('fZ').onclick = () => { fit2.pause = !fit2.pause; $('fZ').textContent = fit2.pause ? 'ทำต่อ' : 'พัก'; fit2.last = 99; }; $('fK').onclick = () => fitNext();
/* ---------- โหมดเนื้อเรื่อง ---------- */
let sel = 0;
function drawStory() { const d = Math.min(store.get('story', 0), ROUNDS.length); $('sy').innerHTML = ROUNDS.map((x, i) => `<button style="--c:${i < d ? '#2e7d3a' : i === d ? '#c9742a' : '#3c5145'}" data-i="${i}" aria-pressed="${i === sel}" ${i > d ? 'disabled' : ''}><u>${i < d ? '★' : i + 1}</u><img alt="" src="p/${x.o}.webp"><b>${i > d ? '???' : byId(x.o).n}</b><small>${LV[x.lv].n}</small></button>`).join(''); $('syD').textContent = d >= ROUNDS.length ? 'ได้ถ้วยแล้ว! เลือกรอบไหนเล่นซ้ำก็ได้' : `รอบ ${sel + 1}: ${byId(ROUNDS[sel].o).d}`; }
function playRound(i) { const x = ROUNDS[i]; playCut({w: x.w, cast: x.cast, lines: x.pre}, `รอบ ${i + 1} พบ${byId(x.o).n}`, () => { if (G.rd !== i) G.miss = 0; G.rd = i; G.op = x.o; G.lv = x.lv; G.to = 7; G.place = x.w; startMatch(false); }); }
function wonRound() { const i = G.rd, x = ROUNDS[i], back = () => { sel = Math.min(i + 1, ROUNDS.length - 1); toStory(); }; playCut({w: x.w, cast: x.cast, lines: x.post}, '', () => i === ROUNDS.length - 1 ? playCut(FINALE, 'ถ้วยไร่ใบยา', back) : startFit([i % POSES.length], back)); }
const prologue = f => playCut(PROLOGUE, 'สำนักงานไร่ เช้าวันทำงาน', () => playCut(PROLOGUE2, 'สนามกลางไร่', f));
async function toStory() { await menuTwo(); show('story'); }
// กลับเข้าเมนู: ให้ตัวละครที่เลือกไว้ยืนในฉาก
async function menuTwo() { G.net = false; G.place = null; cut = null; const r = await use([[G.me, 'p']], G.scene); if (!r) return; rigP = r[0]; ME = byId(G.me); evict([rigP]); setWorld(G.scene); hideAll(); dressUp(rigP, G.me, true); rigP.show(true); pz = clockM; }
const go = async s => { G.rd = s === 'opp' ? null : G.rd; await menuTwo(); show(s); };

/* ---------- แข่งออนไลน์: ต่างคนต่างจำลองฝั่งตัวเอง ฝั่งที่รับลูกเป็นผู้ตัดสินแต้ม ---------- */
const NET = {rm: null, code: '', j: 0, n: 0, evs: [], seen: {}, peers: [], op: {x: 0, z: 3.4, vx: 0, vz: 0, t: 0}, name: '', spd: 1.15, id: '', tx: 0, gone: 0};
const capRoom = window.claude?.use ? Promise.race([Promise.resolve().then(() => claude.use('room')).catch(() => null), new Promise(r => setTimeout(r, 15000, null))]) : import('./net.js').then(m => m.room).catch(() => null);
const num = (v, lo, hi, d = 0) => typeof v === 'number' && isFinite(v) ? clamp(v, lo, hi) : d, clean = v => String(v ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 16) || 'ผู้เล่น';
const netPut = o => NET.rm?.presence(o).catch(() => {}), netEv = (k, o = {}) => { NET.evs = [...NET.evs.slice(-3), {n: ++NET.n, k, ...o}]; netPut({evs: NET.evs}); };
const folk = () => NET.peers.filter(p => p.kind !== 'agent' && typeof p.presence.j === 'number').sort((a, b) => a.presence.j - b.presence.j || (a.peer < b.peer ? -1 : 1)).slice(0, 2), foe = () => folk().find(p => !p.sameTab), inTwo = () => folk().some(p => p.sameTab), isHost = () => !!folk()[0]?.sameTab;
const who2 = () => ({nick: G.name, me: G.me, fit: G.fits[G.me] || 0, skin: G.skin});
function netMenu() {
  if (NET.rm) return lobby();
  dlg(`<h2>แข่งออนไลน์</h2><p>เล่น 2 คน คนละเครื่อง สร้างห้องแล้วบอกรหัส 4 หลักให้เพื่อน</p><form id="nj" class="jn"><input id="nc" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="รหัสห้อง" aria-label="รหัสห้อง 4 หลัก"><button class="b">เข้าห้อง</button></form><p id="ne" role="alert" style="color:#b3202e;margin-top:6px"></p><div class="r"><button class="b go" id="nm" type="button">สร้างห้องใหม่</button><claude-share hidden><button class="b" type="button">แชร์เกมให้เพื่อน</button></claude-share><button class="b" data-a="close">ปิด</button></div><p style="font-size:13px;margin:8px 0 0">เพื่อนเปิดลิงก์เกมเดียวกันแล้วใส่รหัสห้องได้ทันที ไม่ต้องเข้าสู่ระบบ</p>`);
  $('nm').onclick = () => netJoin(String(1000 + Math.random() * 9000 | 0), true); $('nj').onsubmit = e => { e.preventDefault(); const c = $('nc').value.trim(); /^\d{4}$/.test(c) ? netJoin(c, false) : netErr('รหัสห้องต้องเป็นตัวเลข 4 หลัก'); };
}
const netErr = t => { const e = $('ne'); if (e) e.textContent = t; };
async function netJoin(code, make) {
  netErr('กำลังเชื่อมต่อ...'); $('nc')?.blur(); const room = await capRoom; if (!room) return netErr('เชื่อมต่อไม่ได้ โปรดตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง');
  try { const r = await (room.own ? room.join(code, make) : room.join('nydbad-' + code)); Object.assign(NET, {rm: r, code, j: make ? 1 : Date.now(), n: 0, evs: [], seen: {}, peers: [], id: ''}); await r.presence({j: NET.j, ...who2(), evs: [], rdy: ''}); r.onPeers(c => { if (NET.rm === r) { NET.peers = c.peers; netHear(); } }, () => { if (NET.rm === r) netLost('หลุดจากห้อง โปรดเข้าห้องใหม่'); }); lobby(); }
  catch (e) { console.warn(e); netErr(e?.thai ? e.thai : e?.code === 'not_permitted' ? 'บัญชีนี้ยังไม่มีสิทธิ์เล่นออนไลน์ โปรดให้เจ้าของเกมแชร์ให้ก่อน' : 'เข้าห้องไม่สำเร็จ โปรดลองอีกครั้ง'); }
}
function netLeave() { const r = NET.rm; NET.rm = null; NET.peers = []; G.net = false; if (r) { r.presence({j: null}).catch(() => {}); r.leave().catch(() => {}); } }
function lobby() {
  if (!NET.rm) return; netPut(who2()); const sc4 = SCENES.map(x => `<option value="${x.id}" ${x.id === G.scene ? 'selected' : ''}>${x.name}</option>`).join('');
  dlg(`<div id="lb2"><h2>ห้อง <span style="letter-spacing:5px;color:#d9412f">${NET.code}</span></h2><div class="vs"><div id="v0"></div><div id="v1"></div></div><div id="hs" hidden><label>สนาม<select id="hsc">${sc4}</select></label><label>เล่นถึง<select id="hto">${[7, 11, 21].map(n => `<option ${n === G.to ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div><p id="lw" style="margin:6px 0 0"></p><div class="r"><button class="b go" id="hg" hidden>เริ่มแข่ง</button><claude-share hidden><button class="b" type="button">แชร์เกม</button></claude-share><button class="b" data-a="leave">ออกจากห้อง</button></div></div>`);
  $('hg').onclick = () => { if (!foe()) return; G.scene = $('hsc').value; G.to = +$('hto').value; const id = Date.now().toString(36); netEv('go', {id, sc: G.scene, to: G.to, spd: opt.spd}); startNet({id, sc: G.scene, to: G.to, spd: opt.spd}, true); }; drawLobby();
}
function drawLobby() {
  if (!$('lb2') || $('dlg').hidden) return; const f = foe(), h = isHost(), card = (i, id, n, t) => { $(i).innerHTML = id ? `<img alt="" src="p/${id}.webp"><b>${esc(n)}</b><small>${t}</small>` : '<b>รอเพื่อน...</b>'; };
  card('v0', G.me, G.name, h ? 'หัวหน้าห้อง' : 'คุณ'); f ? card('v1', byId(f.presence.me).id, clean(f.presence.nick), byId(f.presence.me).n) : card('v1'); $('hs').hidden = !h; $('hg').hidden = !h; $('hg').disabled = !f; $('lw').textContent = !inTwo() && NET.peers.length > 1 ? 'ห้องนี้มีผู้เล่นครบ 2 คนแล้ว' : f ? h ? 'พร้อมแล้ว กดเริ่มแข่งได้เลย' : 'รอหัวหน้าห้องกดเริ่ม' : 'บอกรหัสห้องนี้ให้เพื่อน แล้วรอเข้าห้อง';
}
function netHear() {
  const f = foe(); drawLobby(); if (!f) { if (G.net && !NET.gone) NET.gone = Date.now(); return; } NET.gone = 0; const q = f.presence, m = Array.isArray(q.m) ? q.m : null;
  if (m) { Object.assign(NET.op, {x: num(m[0], -3.4, 3.4), z: num(m[1], .5, 7.5, 3.4), vx: num(m[2], -9, 9), vz: num(m[3], -9, 9), t: clock}); if (G.net) { O.st = num(m[4], 0, 1, 1); O.g = num(m[5], 0, 100); } }
  G.ready = !G.net || q.rdy === NET.id; const ev = (Array.isArray(q.evs) ? q.evs : []).filter(e => e && typeof e.n === 'number').sort((a, b) => a.n - b.n); if (!(f.peer in NET.seen)) { NET.seen[f.peer] = ev.length && q.rdy !== NET.id ? ev[ev.length - 1].n : 0; if (ev.length && ev[ev.length - 1].k === 'go' && !isHost()) NET.seen[f.peer]--; }
  for (const e of ev) if (e.n > NET.seen[f.peer]) { NET.seen[f.peer] = e.n; try { netDo(e); } catch (x) { console.warn(x); } }
}
function netDo(e) {
  if (e.k === 'go' && !isHost() && inTwo()) return startNet({id: String(e.id).slice(0, 20), sc: SCENES.some(s => s.id === e.sc) ? e.sc : 'farm', to: [7, 11, 21].includes(e.to) ? e.to : 7, spd: num(e.spd, .8, 1.5, 1.15)}, false);
  if (!G.net) return; if (e.k === 'quit') return netLost('เพื่อนออกจากการแข่งแล้ว');
  if (e.k === 'shot' && e.d) { const d = e.d, b = d.b || [], o = d.o || {}; if (G.ph === 'over') return; if (G.ph !== 'rally') { if (G.ph === 'point') startServe(); G.ph = 'rally'; tip(''); }
    const nm = 'SFHD'.includes(d.name) ? d.name : 'D', O2 = {margin: num(o.margin, 0, 2, .2), net: !!o.net}; o.speed ? O2.speed = num(o.speed, 10, 110, 60) : O2.theta = num(o.theta, -20, 80, 30);
    O.x = -num(b[0], -3.4, 3.4); startSwing(O, d.sp && 'SF'.includes(nm) ? 'over' : swingFor(O, nm, {x: -num(b[0], -3.5, 3.5), y: num(b[1], .1, 3, 1)})); O.swt = .1;
    return fly(1, {b: [-num(b[0], -4, 4), num(b[1], .1, 3, 1), -num(b[2], .1, 8, 3)], tx: -num(d.tx, -3.2, 3.2), tz: -num(d.tz, -8, 0, -4), o: O2, name: nm, q: [0, 1, 2].includes(d.q) ? d.q : 1, power: num(d.power, 0, 1, .3), srv: !!d.srv, sp: SP[d.sp] ? d.sp : '', bend: -num(d.bend, -2, 2), dx: -num(d.dx, -3, 3), dz: -num(d.dz, -4, 4)}); }
  if (e.k === 'end' && G.ph === 'rally') { const s2 = Array.isArray(e.s) ? [num(e.s[1], 0, 40), num(e.s[0], 0, 40)] : null; point(e.w === 0 ? 1 : 0, ['ติดเน็ต', 'ออก', 'รับไม่ทัน'].includes(e.why) ? e.why : 'รับไม่ทัน', s2); }
}
async function startNet(c, host) {
  const f = foe(); if (!f || G.busy) return; G.busy = true; $('dlg').hidden = true; const q = f.presence, id = byId(q.me).id; ME = byId(G.me); OP = byId(id); const r = await use([[ME.id, 'p'], [id, id === ME.id ? 'o' : 'p']], c.sc); G.busy = false; if (!r) return; [rigP, rigO] = r; P.rig = rigP; O.rig = rigO; evict(r);
  Object.assign(G, {s: [0, 0], sv: host ? 0 : 1, to: c.to, train: false, rd: null, over: false, pause: false, best: 0, combo: 0, frz: 0, usedAssist: false, net: true, ready: false}); Object.assign(NET, {id: c.id, spd: c.spd, name: clean(q.nick), gone: 0}); P.g = O.g = 0; fx.clear(); setWorld(c.sc); hideAll(); dressUp(rigP, ME.id, true); dressUp(rigO, id, false); if (id === 'yadi') rigO.dress(SK[num(q.skin, 0, SK.length - 1) | 0].s); rigO.wear(OUTFITS.some(x => x.n === q.fit) ? q.fit : 0); rigP.show(true);
  P.x = .8; P.z = 2.5; O.x = -.8; O.z = -3.5; P.st = O.st = 1; $('rp').hidden = true; ctl(true); rep = null; show('play'); startServe(); netPut({rdy: c.id}); netHear();
}
function netTick(dt) {
  NET.tx += dt; if (NET.tx > .08) { NET.tx = 0; const k = v => Math.round(v * 100) / 100; netPut({m: [k(P.x), k(P.z), k(P.vx), k(P.vz), k(P.st), Math.round(P.g)]}); }
  if (G.ph === 'serve') tip(!G.ready ? 'รอเพื่อนเข้าสนาม...' : G.sv === 0 ? 'ตาคุณเสิร์ฟ  โด่ง = ลึก  หยอด = สั้น' : 'เพื่อนเป็นฝ่ายเสิร์ฟ'); if (NET.gone && Date.now() - NET.gone > 6000) netLost();
}
function netLost(t = 'การเชื่อมต่อกับเพื่อนขาดหาย') { if (!NET.rm) return; const on = G.net; netLeave(); const say2 = () => dlg(`<h2>จบการเชื่อมต่อ</h2><p>${t}</p><div class="r"><button class="b go" data-a="home">หน้าแรก</button></div>`); on ? go('home').then(say2) : say2(); }
function netFinish() { const win = G.s[0] > G.s[1]; G.ph = 'over'; win ? sfx.win() : sfx.lose(); startSwing(win ? P : O, 'win'); startSwing(win ? O : P, 'sad'); if (win) fx.confetti(P.x, P.z - 1); dlg(`<h2>${win ? 'ชนะแล้ว!' : 'แพ้ไปนิดเดียว'}</h2><div class="big">${G.s[0]} : ${G.s[1]}</div><p>คุณ พบ ${esc(NET.name)}  ตีเป๊ะ ${G.best} ครั้ง</p><div class="r"><button class="b go" data-a="lobby">กลับห้อง แข่งต่อ</button><button class="b" data-a="leave">ออกจากห้อง</button></div>`); }

/* ---------- หน้าจอเมนู ---------- */
const pages = ['home', 'story', 'opp', 'set', 'skin', 'fit', 'cut'];
function show(s) { G.scr = s; pages.forEach(p => $(p).hidden = p !== s); $('hud').hidden = s !== 'play'; $('dlg').hidden = true; stage.classList.toggle('sk', s === 'skin'); $('credit').style.display = s === 'play' || s === 'cut' ? 'none' : ''; if (s === 'story') drawStory(); if (s === 'home') { $('who').textContent = G.name ? 'ผู้เล่น: ' + G.name : 'ใส่ชื่อผู้เล่น'; } if (s === 'opp') drawOpp(); if (s === 'set') drawSet(); if (s === 'skin') drawSkin(); hud(); }
function dlg(h) { $('box').innerHTML = h; $('dlg').hidden = false; }
function drawOpp() { $('oc').innerHTML = CH.map(l => `<button style="--c:${l.c}" data-i="${l.id}" aria-pressed="${l.id === G.op}"><img alt="" src="p/${l.id}.webp"><b>${l.n}</b><small>${l.t === 'bug' ? 'ตัวร้าย' : 'เพื่อน'}</small></button>`).join(''); $('lv').innerHTML = LV.map((l, i) => `<button data-i="${i}" aria-pressed="${i === G.lv}">${l.n}</button>`).join(''); $('od').textContent = `${byId(G.op).n}: ${byId(G.op).d}  ระดับ${LV[G.lv].n}: ${LV[G.lv].d}`; }
function drawSet() { $('sp').innerHTML = spdSeg(); $('sc').innerHTML = SCENES.map(s => `<button style="background:url(p/${s.id}.webp)" data-i="${s.id}" aria-pressed="${s.id === G.scene}">${s.name}</button>`).join(''); $('pt').innerHTML = [7, 11, 21].map(n => `<button data-i="${n}" aria-pressed="${n === G.to}">${n}</button>`).join(''); $('sd').textContent = `คู่แข่ง: ${byId(G.op).n} ระดับ${LV[G.lv].n}  ต้องนำ 2 แต้ม สูงสุด ${CAP[G.to]} แต้ม`; }
const bar = v => Math.max(1, Math.min(5, Math.round(v)));
function drawSkin() {
  const d = byId(G.me), can = d.t === 'yadi' || d.t === 'kid', f = G.fits[G.me] || 0; $('kc').innerHTML = CH.map(l => `<button style="--c:${l.c}" data-i="${l.id}" aria-pressed="${l.id === G.me}"><img alt="" src="p/${l.id}.webp"><small>${l.n}</small></button>`).join('');
  $('kf').innerHTML = can ? OUTFITS.map(o => `<button data-i="${o.n}" aria-pressed="${o.n === f}">${o.t}</button>`).join('') + (d.t === 'yadi' && !f ? `<div>${SK.map((k, i) => `<button data-i="c${i}" aria-label="สี${k.n}" aria-pressed="${i === G.skin}" style="background:${k.s.body || '#78b030'}"></button>`).join('')}</div>` : '') : ''; $('ki').innerHTML = `<b>${d.n}</b>${d.d}<br>เร็ว ${bar((d.sp - .75) * 10 + .5)}  ตบ ${bar((d.pw - .75) * 10 + .5)}  อึด ${bar(d.st * 3)} (เต็ม 5)<br>ไม้ตาย: ${SP[G.me].n}${can ? '' : ' (มีชุดเดียว)'}`;
}
const pick = (id, f) => $(id).addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { sfx.tap(); f(b.dataset.i); } });
pick('oc', i => { G.op = i; const q = $('oc').scrollLeft; drawOpp(); $('oc').scrollLeft = q; }); pick('lv', i => { G.lv = +i; drawOpp(); }); pick('sy', i => { sel = +i; const q = $('sy').scrollLeft; drawStory(); $('sy').scrollLeft = q; }); pick('sc', i => { G.scene = i; drawSet(); }); pick('pt', i => { G.to = +i; drawSet(); }); const setSpd = v => { opt.spd = +v; store.set('spd', opt.spd); }; pick('sp', i => { setSpd(i); drawSet(); }); pick('kc', async i => { if (G.busy) return; G.me = i; store.set('me', i); const q = $('kc').scrollTop; drawSkin(); $('kc').scrollTop = q; await menuTwo(); });
pick('kf', i => { if (i[0] === 'c') { G.skin = +i.slice(1); store.set('skin', G.skin); } else { G.fits[G.me] = +i; store.set('fits', G.fits); } drawSkin(); dressUp(rigP, G.me, true); pz = clockM; });
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { sfx.tap(); show(b.dataset.go); });
const how = () => dlg(`<h2 style="font-size:24px;margin-bottom:2px">วิธีเล่น</h2><ul style="font-size:14px;line-height:1.38"><li><b>วิ่ง:</b> ลากนิ้วซ้าย หรือปุ่มลูกศร / WASD  ดันค้างตอนตีเพื่อเล็งซ้ายขวา</li><li><b>ตี:</b> ยืนในวง กดเมื่อวงนอกหดมาชนวงใน จะได้ "เป๊ะ"</li><li><b>โด่ง (J)</b> ลึกท้ายคอร์ต  <b>หยอด (K)</b> หน้าเน็ต  <b>ตบ (L)</b> ลูกสูง ถ้าลูกต่ำเป็นลูกดาด</li><li><b>ไม้ตาย (U):</b> ตีเป๊ะให้พลังเต็ม แล้วกดเมื่อลูกใกล้เข้ามา ใครรับไม้ตายได้จะได้พลังเพิ่ม</li><li><b>สีวง:</b> เหลือง ยังไม่ถึง  เขียว ตีได้  แดง ลูกจะออก ปล่อยได้</li><li><b>แถบใต้ชื่อ:</b> เขียวคือแรง ทองคือพลังไม้ตาย</li></ul><div class="r"><button class="b go" data-a="close">เข้าใจแล้ว</button></div>`);
const askName = then => { dlg(`<h2>ชื่อผู้เล่น</h2><form id="nf"><input id="ni" maxlength="16" autocomplete="off" placeholder="พิมพ์ชื่อเล่น" aria-label="ชื่อผู้เล่น" value="${esc(G.name)}"><div class="r"><button class="b go">ตกลง</button></div></form>`); $('nf').onsubmit = e => { e.preventDefault(); G.name = $('ni').value.trim() || 'ผู้เล่น'; store.set('name', G.name); $('ni').blur(); fit(); show('home'); then?.(); }; };
$('mPlay').onclick = () => { sfx.tap(); G.rd = null; G.name ? show('opp') : askName(() => show('opp')); }; $('mFit').onclick = () => { sfx.tap(); fitMenu(); };
const story = () => { sel = Math.min(store.get('story', 0), ROUNDS.length - 1); if (store.get('pro', 0)) show('story'); else { store.set('pro', 1); prologue(toStory); } }; $('mStory').onclick = () => { sfx.tap(); G.name ? story() : askName(story); }; $('syG').onclick = () => { sfx.tap(); playRound(sel); }; $('syP').onclick = () => prologue(toStory); $('mTrain').onclick = async () => { sfx.tap(); G.rd = null; await startMatch(true); say('ซ้อมกับโค้ช', 1.4); }; $('mNet').onclick = () => { sfx.tap(); G.name ? netMenu() : askName(netMenu); }; $('mFull').onclick = $('tF').onclick = () => { sfx.tap(); fsToggle(); }; $('mSkin').onclick = () => show('skin'); $('mHow').onclick = how; $('who').onclick = () => askName(); $('oN').onclick = () => show('set'); $('sGo').onclick = () => startMatch(false);
$('mRank').onclick = () => { const r = store.get('rank', []); dlg(`<h2>ตารางคะแนน</h2>${r.length ? `<ol>${r.slice(0, 10).map((x, i) => `<li><span>${i + 1}. ${esc(x.n)}</span><span>${esc(x.l)} ${esc(x.r)}</span><b>${+x.p}</b></li>`).join('')}</ol>` : '<p>ยังไม่มีคะแนน ลงแข่งให้จบหนึ่งแมตช์เพื่อขึ้นตาราง</p>'}<p style="margin-top:8px">เก็บเฉพาะในเครื่องนี้</p><div class="r"><button class="b go" data-a="close">ปิด</button></div>`); };
const pause = () => { if (G.scr !== 'play' || G.ph === 'over') return; if (G.net) { if (!document.hidden) dlg('<h2>แข่งออนไลน์อยู่</h2><p>เกมไม่หยุดระหว่างเปิดหน้านี้</p><div class="r"><button class="b go" data-a="close">เล่นต่อ</button><button class="b" data-a="leave">ออกจากห้อง</button></div>'); return; } G.pause = true; dlg(`<h2>พักเกม</h2><p style="margin:0 0 4px">ความเร็วเกม</p><div class="seg" id="ps">${spdSeg()}</div><div class="r"><button class="b go" data-a="resume">เล่นต่อ</button><button class="b" data-a="again">เริ่มใหม่</button><button class="b" data-a="home">หน้าแรก</button></div>`); };
$('dlg').addEventListener('click', e => { const qs = e.target.closest('#ps [data-s]'); if (qs) { setSpd(qs.dataset.s); $('ps').innerHTML = spdSeg(); return; } const ff = e.target.closest('[data-f]')?.dataset.f; if (ff) { $('dlg').hidden = true; return startFit(ff.split(',').map(Number)); } const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; sfx.tap(); if (a === 'close') $('dlg').hidden = true; if (a === 'leave') { netLeave(); G.pause = false; go('home'); return; } if (a === 'lobby') { go('home').then(lobby); return; } if (a === 'resume') { G.pause = false; $('dlg').hidden = true; } if (a === 'again') startMatch(G.train); if (a === 'won') { $('dlg').hidden = true; wonRound(); } if (a === 'fit') { $('dlg').hidden = true; fitMenu(); } if (a === 'story') toStory(); if (a === 'home' || a === 'opp') { G.pause = false; go(a); } });
const tog = (i, k) => $(i).onclick = () => { opt[k] = !opt[k]; store.set(k, opt[k]); hud(); }; tog('tC', 'cam'); tog('tA', 'assist'); tog('tR', 'rep'); tog('tS', 'snd'); $('tP').onclick = pause; $('rp').addEventListener('pointerdown', () => G.ph === 'replay' && stopReplay());
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); joy.x = joy.y = 0; } });

/* ---------- เต็มจอ: สั่งได้บน Android, iPad, คอมพิวเตอร์ ส่วน iPhone ต้องเปิดจากไอคอนหน้าจอโฮม ---------- */
const PAGE = 'https://jraboy.github.io/yadee-sambaithao/badminton/', root = document.documentElement, reqFs = root.requestFullscreen || root.webkitRequestFullscreen, canFs = !!reqFs && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement), alone = navigator.standalone === true || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches;
let autoFs = canFs && !alone && matchMedia('(pointer:coarse)').matches, wasFs = false;
async function goFs() { try { await reqFs.call(root, {navigationUI: 'hide'}); } catch { return false; } try { await screen.orientation?.lock?.('landscape'); } catch {} return true; }
function fsToggle() {
  if (isFs()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (canFs) return goFs().then(ok => ok || fsHelp()); fsHelp();
}
function fsHelp() {
  const play = G.scr === 'play' && !G.net; if (play) G.pause = true; const line = /\bLine\//i.test(navigator.userAgent), out = line || top !== self, ios = /iPhone|iPod|iPad/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform);
  if (!matchMedia('(pointer:coarse)').matches && !ios) return dlg(`<h2>เล่นแบบเต็มจอ</h2><p>เบราว์เซอร์ไม่อนุญาตให้เกมสั่งเต็มจอในตอนนี้ ใช้ปุ่มลัดแทนได้</p><ul><li><b>Mac:</b> Control + Command + F</li><li><b>Windows:</b> F11</li></ul><div class="r"><button class="b go" data-a="${play ? 'resume' : 'close'}">เข้าใจแล้ว</button></div>`);
  dlg(`<h2>เล่นแบบเต็มจอ</h2><p>${ios ? 'iPhone ไม่ให้เว็บสั่งเต็มจอเอง ทำครั้งเดียวตามนี้' : 'เบราว์เซอร์นี้สั่งเต็มจอไม่ได้ ทำครั้งเดียวตามนี้'}</p><ul>${out ? `<li>แตะ <b>เปิดในเบราว์เซอร์</b> ด้านล่างก่อน</li>` : ''}<li>${ios ? 'แตะปุ่ม <b>แชร์</b> ของ Safari (บางรุ่นอยู่ในปุ่ม ⋯)' : 'แตะเมนูของเบราว์เซอร์'}</li><li>เลือก <b>เพิ่มไปยังหน้าจอโฮม</b></li><li>เปิดเกมจากไอคอนน้องยาดี จะไม่มีแถบเบราว์เซอร์</li></ul><div class="r">${out ? `<a class="b go" style="display:grid;place-items:center;color:inherit;text-decoration:none" target="${line ? '_top' : '_blank'}" rel="noopener" href="${PAGE}?openExternalBrowser=1">เปิดในเบราว์เซอร์</a>` : ''}<button class="b ${out ? '' : 'go'}" data-a="${play ? 'resume' : 'close'}">เข้าใจแล้ว</button></div>`);
}
const fsSync = () => { const on = isFs(); if (wasFs && !on) autoFs = false; wasFs = on; $('mFull').textContent = on ? 'ออกจากเต็มจอ' : 'เต็มจอ'; $('mFull').hidden = alone; $('tF').hidden = alone || on; refit(); };
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, fsSync); fsSync();
// มือถือ: แตะเมนูครั้งแรกแล้วเข้าเต็มจอเอง ถ้าผู้เล่นออกเองจะไม่บังคับซ้ำ
$('home').addEventListener('click', e => { if (autoFs && !isFs() && e.target.closest('.menu button')) goFs(); });
addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && !e.metaKey && !e.ctrlKey && e.target.tagName !== 'INPUT' && canFs) fsToggle(); });

/* ---------- ปุ่มและจอย ---------- */
for (const [id, b] of [['bD', 'D'], ['bH', 'H'], ['bT', 'T'], ['bX', 'X']]) { const e = $(id); e.addEventListener('pointerdown', x => { x.preventDefault(); e.classList.add('on'); press(b); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(n, () => e.classList.remove('on')); }
const jz = $('joy'), jb = $('jb'), jk = $('jk'); let jo = [0, 0];
jz.addEventListener('pointerdown', e => { e.preventDefault(); if (joy.id !== null) return; joy.id = e.pointerId; try { jz.setPointerCapture(e.pointerId); } catch {} jo = loc(e); jo[0] = Math.max(66, jo[0]); jo[1] = Math.min(SH / UI - 62, jo[1]); jb.style.left = jo[0] - 59 + 'px'; jb.style.bottom = SH / UI - jo[1] - 59 + 'px'; jm(e); });
function jm(e) { if (e.pointerId !== joy.id) return; const p = loc(e); let x = (p[0] - jo[0]) / 48, y = (p[1] - jo[1]) / 48; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } joy.x = x; joy.y = y; jk.style.transform = `translate(${x * 40}px,${y * 40}px)`; }
jz.addEventListener('pointermove', jm); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) jz.addEventListener(n, e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; jk.style.transform = ''; jb.style.left = jb.style.bottom = ''; });
const KB = {KeyJ: 'D', KeyK: 'H', KeyL: 'T', Space: 'T', KeyU: 'X', Enter: 'X'};
addEventListener('keydown', e => { if (G.scr === 'cut' && (e.code === 'Space' || e.code === 'Enter') && e.target.tagName !== 'BUTTON') { e.preventDefault(); nextLine(); } });
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (G.scr === 'play' && $('dlg').hidden && (/^Arrow|Space|Enter/.test(e.code))) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if ($('dlg').hidden && KB[e.code]) { if (G.ph === 'replay') stopReplay(); else press(KB[e.code]); } if (e.code === 'Escape') pause(); }); addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest('#box,.row,.chs,.fits,.fp')) e.preventDefault(); }, {passive: false});

/* ---------- เริ่มต้น ---------- */
async function boot() {
  const pr = (p, t) => { $('lb').style.setProperty('--w', p + '%'); if (t) $('lt').textContent = t; };
  pr(8, 'กำลังโหลดน้องยาดี...'); const r = await fetch('nyd-model.js'); if (!r.ok) throw Error('model'); const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); n += value.length; pr(8 + Math.min(1, n / 2112606) * 60); }
  const txt = await new Blob(parts).text(), m = txt.match(/NYD_GLB\s*=\s*['"]([^'"]+)/); window.NYD_GLB = m[1];
  await loadModel(); pr(75, 'กำลังแต่งตัวนักกีฬา...'); await new Promise(r => setTimeout(r, 30)); P = mkC(null, 1); O = mkC(null, -1); rigP = await getChar('yadi', 'p', sc);
  shuttle = makeShuttle(); sc.add(shuttle); const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(new Float32Array(28 * 3), 3)); const ix = []; for (let i = 0; i < 13; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); tg.setIndex(ix); trail = new T.Mesh(tg, new T.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .45, side: T.DoubleSide, depthWrite: false})); trail.frustumCulled = false; sc.add(trail);
  const rm = o => new T.MeshBasicMaterial({transparent: true, depthWrite: false, opacity: o, side: T.DoubleSide}); ring = new T.Mesh(new T.CircleGeometry(.5, 40).rotateX(-Math.PI / 2), rm(.4)); ringO = new T.Mesh(new T.RingGeometry(.5, .57, 48).rotateX(-Math.PI / 2), rm(.95)); ring2 = new T.Mesh(ringO.geometry, rm(.95)); ring2.material.color.set('#ffe03c'); ring2.visible = false; sc.add(ring, ringO, ring2); fx = makeFx(sc, matchMedia('(prefers-reduced-motion:reduce)').matches); fit();
  await prep(G.scene); setWorld(G.scene); pr(94, 'กำลังเปิดไฟสนาม...'); await new Promise(r => setTimeout(r, 30)); await menuTwo(); $('load').remove(); show('home'); requestAnimationFrame(frame);
}
window.__g = {G, ball, tick, press, startMatch, show, setWorld, prep, ren, NET, netJoin, lobby, get fx() { return fx; }, SP, playCut, playRound, prologue, startFit, story, go, menuTwo, nextLine, get cut() { return cut; }, get fit() { return fit2; }, cam, sc, joy, LV, opt, get P() { return P; }, get O() { return O; }, draw: () => ren.render(sc, cam), finish};
boot();
