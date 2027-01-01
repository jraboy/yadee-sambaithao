// ตัวเกม: หน้าจอ การลากเส้นทาง การจัดของ และการบันทึกผล
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeHero, poseHero, HEROES } from './models.js';
import { wear } from './outfit.js';
import { initAudio, setMuted, audio, playMusic, sfx } from './audio.js?v=3';
import LEVELS from './levels.js';
import { walk, near, key, packed, fits, shape, PASS } from './rules.js';
import { FACTS, QUIZ, SOURCES, factOf } from './know.js';
import { AREAS, buildMap, buildTitle, buildWin, buildPack, setEnv, drop } from './world.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { aiRoute, aiPack, KM } from './ai.js';
import * as db from './db.js?v=3';
import { SCENES, friendsAt, player as cutPlayer } from './cut.js';

const $ = i => document.getElementById(i), KEY = 'yadi-route-1', LIST = 'yadi-route-players', IT = ['tarp', 'fuel', 'cut'], ITN = ['ผ้าใบกันฝน', 'น้ำมันสำรอง', 'เปิดถนนปิด', 'AI เส้นทาง', 'AI จัดของ'], MAX = LEVELS.length;
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
// ผู้เล่นแต่ละชื่อมีผลการเล่นของตัวเอง ชื่อแรกของเครื่องรับผลการเล่นเดิม
const PL0 = (r => ({ list: Array.isArray(r?.list) ? r.list : [] }))(read(LIST)); let me = null; const keyOf = p => !p || p.base ? KEY : `${KEY}:${p.id}`, save = {};
// ฉบับก่อนให้เพื่อนเข้าทีมที่ด่าน 11 31 51 ย้ายบันทึกมาที่ด่าน 3 6 9
const moved = s => { const c = { ...s.cut }; if (!s.v) for (const [a, b] of [[11, 3], [31, 6], [51, 9]]) if (c[a]) { c[b] = 1; delete c[a]; } return c; };
const fill = s => { s ||= {}; const it = (Array.isArray(s.items) ? s.items : [3, 3, 3]).slice(); while (it.length < 5) it.push(3); return { stars: s.stars || {}, items: it, facts: s.facts || [], seen: s.seen || {}, quiz: s.quiz || {}, cut: moved(s), v: 2, bud: s.bud || '', t: s.t || 0 }; }; Object.assign(save, fill(read(KEY)));
let quiet = !!read('yadi-route-mute'); const ALL = location.hash === '#all', keep = () => { save.t = Date.now(); write(keyOf(me), save); if (me && !ALL) db.queue(me, { ...save }); }, open = n => ALL || n === 1 || save.stars[n - 1] || save.stars[n], nextLv = () => { for (let n = 1; n <= MAX; n++) if (!save.stars[n]) return n; return MAX; }, total = s => Object.values(s?.stars || {}).reduce((a, b) => a + b, 0);
const star = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.600 7.200.800-5.400 4.900 1.500 7.100L12 17.800l-6.300 3.600 1.500-7.100L1.800 9.400 9 8.600z" fill="${on ? '#ffc91f' : '#1d4450'}" stroke="#f0d9a0" stroke-width="1.400" stroke-linejoin="round"/></svg>`, stars = n => star(n > 0) + star(n > 1) + star(n > 2);

const R = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.02;
const HR = {}, cut = cutPlayer({ $, heroes: HR, pose: poseHero, sfx, play: k => playMusic(k, 2), onShow: () => show('cut') }); let W = 1, H = 1, scr = '', hero, title, winS, map = null, pk = null, mood = 'wave', time = 0, toastT;
// สถานะของด่านที่กำลังเล่น
let pw = null, aiming = null, n = 1, L, path = [], use = {}, hinted = 0, pkr = {}, run = null, v = null;

const toast = s => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 1900); };
function bars(id) { const e = $(id); return [e.querySelector('.top')?.offsetHeight || 0, Math.max(e.querySelector('.bot')?.offsetHeight || 0, $('aip').classList.contains('on') ? $('aip').offsetHeight : 0)]; }
function size() { W = innerWidth; H = innerHeight; R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(W, H, false); frame(); }
function frame() {
  const wide = W > (H - bars('title')[1]) * 1.25; $('title').classList.toggle('wide', wide);
  if (scr === 'title') { const b = H - bars('title')[1], h = $('thd').getBoundingClientRect(); title.view(W, H, wide ? { x0: W * .44, x1: W - 20, y0: 24, y1: b - 14 } : { x0: 6, x1: W - 6, y0: h.bottom + 10, y1: b - 12 }, wide); }
  if (scr === 'win') winS.view(W, H, { x0: 6, x1: W - 6, y0: 14, y1: H - bars('win')[1] - 10 }); if (scr === 'play' && map) { map.fit(W, H, ...bars('play')); labels(); } if (scr === 'pack' && pk) pk.w.view(W, H, ...bars('pack'));
}
const has = () => friendsAt(ALL ? 999 : Math.max(n, nextLv()));
const placeCast = (o, m) => { mood = m; const team = ['yadi', ...has()]; for (const k in HR) { const h = HR[k]; h.g.removeFromParent(); if (!team.includes(k)) continue; const [x, y, z, r, c] = o.cast[k]; o.s.add(h.g); h.hop = 0; h.g.visible = true; h.g.position.set(x, y, z); h.g.rotation.set(0, r, 0); h.g.scale.setScalar(c); } };
function show(id) { if (scr) $(scr).classList.remove('on'); scr = id; $(id).classList.add('on'); $('toast').classList.remove('on'); if (id === 'title') placeCast(title, 'wave'); if (id === 'win') placeCast(winS, 'dance'); if (id === 'map') drawMap(); if (id === 'book') drawBook(); if (id === 'story') drawStory(); if (id === 'login') drawLogin(); if (id === 'title') { playMusic('title'); chip(); } frame(); }

// ---------- ลงชื่อเข้าเล่น ----------
let after = null, sure = null; const clean = (s, k) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, k), need = f => { if (me) return f(); after = f; show('login'); };
function chip() { $('who').textContent = me ? `ผู้เล่น: ${me.name} · เปลี่ยน` : 'ลงชื่อเข้าเล่น'; }
let joining = 0; async function signIn(p) {
  if (joining) return; const old = read(keyOf(p)), pull = ms => ALL ? Promise.resolve(null) : db.load(p, ms).catch(e => (console.warn(e), null)); let far = null;
  // ชื่อที่เพิ่งใช้ในเครื่องนี้ รอผลเดิมจากฐานข้อมูลก่อน เพื่อให้เล่นต่อจากเครื่องอื่นได้
  if (!Object.keys(old?.stars || {}).length) { joining = 1; $('lok').disabled = true; $('lok').textContent = 'กำลังเปิดข้อมูลผู้เล่น'; far = await pull(9000); joining = 0; $('lok').disabled = false; $('lok').textContent = 'เข้าเล่น'; }
  else pull(20000).then(s => { if (s && me === p) { Object.assign(save, db.merge(fill({ ...save }), s)); keep(); if (scr === 'map') drawMap(); } });
  enterAs(p, far);
}
function enterAs(p, far) { me = p; p.last = Date.now(); write(LIST, PL0); for (const k in save) delete save[k]; Object.assign(save, db.merge(fill(read(keyOf(p))), far)); keep(); sfx('level'); const f = after; after = null; f ? f() : show('title'); }
function drawLogin() {
  $('lerr').textContent = ''; $('lold').hidden = !PL0.list.length; $('llist').replaceChildren(...PL0.list.slice().sort((a, b) => total(read(keyOf(b))) - total(read(keyOf(a)))).map((p, i) => { const s = read(keyOf(p)), d = document.createElement('div'), b = document.createElement('button'), x = document.createElement('button'), e = (t, v) => { const q = document.createElement(t); q.textContent = v; return q; }; d.className = 'lrow'; b.append(e('b', `${i + 1}. ${p.name}`), e('small', `${p.unit ? p.unit + ' · ' : ''}ผ่าน ${Object.keys(s?.stars || {}).length} ด่าน ${total(s)} ดาว`)); b.onclick = () => signIn(p); x.textContent = sure === p.id ? 'ยืนยันลบ' : 'ลบ'; x.className = 'x'; x.setAttribute('aria-label', 'ลบ ' + p.name); x.onclick = () => { if (sure !== p.id) { sure = p.id; return drawLogin(); } sure = null; try { localStorage.removeItem(keyOf(p)); } catch { } PL0.list.splice(PL0.list.indexOf(p), 1); write(LIST, PL0); if (me === p) me = null; drawLogin(); }; d.append(b, x); return d; }));
}
$('lok').onclick = () => { initAudio(); const name = clean($('lname').value, 30), unit = clean($('lunit').value, 50); if (!name) { $('lerr').textContent = 'โปรดใส่ชื่อก่อนเข้าเล่น'; return $('lname').focus(); } $('lname').blur(); $('lunit').blur(); let p = PL0.list.find(q => q.name === name && (q.unit || '') === unit); if (!p) { if (PL0.list.length >= 40) { $('lerr').textContent = 'เครื่องนี้มีครบ 40 ชื่อแล้ว โปรดลบชื่อที่ไม่ใช้'; return; } p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, unit, first: Date.now() }; if (!PL0.list.some(q => q.base)) p.base = 1; PL0.list.push(p); } $('lname').value = $('lunit').value = ''; signIn(p); };
for (const k of ['lname', 'lunit']) $(k).onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('lok').click(); } };
$('who').onclick = () => { initAudio(); sfx('ui'); after = null; show('login'); };

// ---------- คำแนะนำครั้งแรก ----------
const TIP = {
  b: ['เพื่อนร่วมทาง', 'เพื่อนใบยามาช่วยแล้ว แตะรูปเพื่อนเพื่อเลือกว่าจะพาใครไป แล้วกดใช้พลังได้ด่านละ 1 ครั้ง'],
  2: ['AI เส้นทาง', 'กดปุ่ม AI เส้นทางเมื่อคิดไม่ออก ระบบจะคำนวณระยะทาง น้ำมัน และเวลาจากจุดที่ลากไว้ แล้วเสนอเส้นทางที่ดีที่สุดให้'],
  101: ['ทางเดินรถทางเดียว', 'ถนนที่มีลูกศรสีขาววิ่งได้เฉพาะตามทิศลูกศร'], 121: ['ทางด่วน', 'ทางด่วนสีเทาไม่เสียเวลาเลย แต่ใช้น้ำมัน 1 หน่วยเท่าเดิม'], e: ['สมดุลหน้าหลัง', 'ตั้งแต่ภาคสอง ต้องจัดน้ำหนักให้สมดุลทั้งซ้ายขวาและหน้าหลัง โดยวางห่อหนักสีน้ำตาลไว้ใกล้กลางกระบะ'],
  1: ['ลากเส้นทางให้รถ', 'แตะที่รถแล้วลากนิ้วไปตามถนน ผ่านจุดตามหมายเลขจนถึงโรงงาน จากนั้นกดปล่อยรถ'], k: ['จัดของขึ้นรถ', 'ลากห่อใบยาจากด้านล่างขึ้นกระบะให้ครบ แตะที่ห่อเพื่อหมุน และจัดให้น้ำหนักซ้ายขวาใกล้เคียงกัน หากติดขัดให้กด AI จัดของ'], 4: ['ถนนปิด', 'ถนนที่มีแผงกั้นผ่านไม่ได้ ให้อ้อมไปทางอื่น หรือใช้ตัวช่วย "เปิดถนนปิด"'], 7: ['ทางขึ้นเขา', 'ถนนเป็นเนินใช้น้ำมัน 2 หน่วยแทน 1 หน่วย และใช้เวลามากขึ้น'],
  9: ['รถติด', 'ช่วงที่มีรถหนาแน่นใช้เวลา 3 หน่วยแทน 1 หน่วย หากอ้อมแล้วเร็วกว่าก็ควรอ้อม'], 12: ['ฝนตก', 'ใบยาแห้งกลัวความชื้น หากบรรทุกใบยาผ่านฝน คุณภาพจะลดครั้งละ 15% ใช้ผ้าใบกันฝนป้องกันได้'], 13: ['รับใบยาหลายไร่', 'รับใบยาตามลำดับหมายเลข ยิ่งรับมาก รถยิ่งหนัก'], 16: ['สะพานจำกัดน้ำหนัก', 'ป้ายบนสะพานบอกน้ำหนักสูงสุด หากรถบรรทุกเกินจะข้ามไม่ได้ ให้ข้ามก่อนรับของหรือไปสะพานอื่น'], 21: ['ปั๊มน้ำมัน', 'ขับผ่านแยกที่มีปั๊มเพื่อเติมน้ำมัน 4 หน่วย'], o: ['ส่งก่อน วางใกล้ท้ายรถ', 'ห่อป้ายสีเขียว "ก่อน" ต้องไม่มีห่อ "หลัง" ขวางทางไปท้ายรถ มิฉะนั้นจะเสียเวลารื้อของ 2 หน่วย']
};
let dq = null; function tip(k) { if (!TIP[k] || save.seen[k]) return 0; save.seen[k] = 1; keep(); dialog(...TIP[k]); return 1; }
function dialog(h, t, f) { $('dh').textContent = h; $('dt').textContent = t; $('dlg').classList.add('on'); dq = f; $('dk').focus({ preventScroll: true }); }
$('dk').onclick = () => { sfx('ui'); $('dlg').classList.remove('on'); dq?.(); };

// ---------- คัตซีน ----------
// ลิงก์ที่ลงท้ายด้วย #story เปิดหน้าเรื่องราวให้ชมได้ทุกตอน โดยไม่กระทบผลการเล่น
let peek = location.hash === '#story'; addEventListener('hashchange', () => { if (location.hash === '#story' && !run && !busy && !cut.on) { peek = true; show('story'); } });
let friends = null; const team = () => friends ||= Promise.all(['virginia', 'burley', 'turkish'].map(async k => { const h = await hero3d(k); HR[k] = h; })).then(() => { for (const k of ['virginia', 'burley', 'turkish']) PIC[k] = snap(HR[k]); size(); if (scr === 'play' && !run) { crewUp(); upd(); } }).catch(e => { friends = null; throw e; });
// เล่นคัตซีนแล้วทำงานต่อ ถ้าโหลดเพื่อนไม่ได้ให้ข้ามไป
async function story(D, done, gift) { const end = () => { if (gift && !save.cut[D.at || -D.end]) { save.cut[D.at || -D.end] = 1; if (gift && D.gift) { save.items[D.gift[0]] += D.gift[1]; setTimeout(() => toast(`ได้รับ${ITN[D.gift[0]]} ${D.gift[1]} ชิ้น`), 500); } keep(); } done(); }; try { if (Object.keys(D.in).some(k => !HR[k])) { toast('กำลังเชิญเพื่อนใบยา'); await team(); } cut.start(D, end); } catch (e) { console.error(e); end(); } }
$('cut').onclick = e => { if (e.target.id !== 'cs') cut.next(); }; $('cs').onclick = () => { sfx('ui'); cut.end(); };
function drawStory() { $('sl').replaceChildren(...SCENES.map((D, i) => { const k = D.at || -D.end, on = ALL || peek || save.cut[k] || D.at && save.stars[D.at], b = document.createElement('button'), t = document.createElement('b'), q = document.createElement('small'); t.textContent = `ตอนที่ ${i + 1} ${on ? D.t : ''}`; q.textContent = on ? 'แตะเพื่อชมอีกครั้ง' : D.at ? `เปิดเมื่อถึงด่าน ${D.at}` : `เปิดเมื่อผ่านด่าน ${D.end}`; b.disabled = !on; b.append(t, q); b.onclick = () => { sfx('ui'); story(D, () => show('story')); }; return b; })); }

// ---------- เข้าด่าน ----------
function enter(k) { const D = SCENES.find(d => d.at === k && !save.cut[k]); D ? story(D, () => begin(k), 1) : begin(k); }
function begin(k) {
  n = k; L = LEVELS[n - 1]; path = [L.s]; pw = aiming = null; use = {}; hinted = 0; pkr = {}; run = null; const A = AREAS[Math.min(AREAS.length - 1, (n - 1) / 10 | 0)]; playMusic(A.m, n % 4 + 1);
  if (map) drop(map.s); map = buildMap(L, n); map.truck.load(0); $('pn').textContent = `ด่าน ${n} · ${A.n}`; makeLabels(); R.shadowMap.needsUpdate = true;
  if (L.k) startPack(); else toMap();
}
function toMap() { show('play'); crewUp(); upd(); tip(n) || has().length && HR.burley && tip('b'); }
const NM = { farm: 'ไร่ใบยา', barn: 'โรงบ่ม', station: 'สถานีรับซื้อ', factory: 'โรงงาน' }, NS = { farm: 'ไร่', barn: 'โรงบ่ม', station: 'รับซื้อ', factory: 'โรงงาน' };
function makeLabels() { $('labs').replaceChildren(Object.assign(document.createElement('span'), { id: 'say', className: 'say' }), ...map.lab.map(l => { const e = document.createElement('span'); e.className = 'lb' + (l.lim ? ' lim' : l.pump ? ' pu' : ''); const s = L.st[l.i]; e.textContent = l.lim ? `≤${l.lim} ตัน` : l.pump ? (L.w > 5 ? '+4' : 'ปั๊ม +4') : `${l.i + 1} ${(L.w > 5 ? NS : NM)[s.t]}${s.w ? ` ${s.w} ตัน` : ''}`; return l.el = e; })); }
function labels() { for (const l of map.lab) { const [x, y] = map.scr(l.x, l.y, l.z, W, H), w = l.el.offsetWidth / 2 + 4; l.el.style.left = Math.min(W - w, Math.max(w, x)) + 'px'; l.el.style.top = y + 'px'; } }
function upd() {
  v = walk(L, path, use, pkr); map.path(path, v.low); const bad = (e, t, b) => { $(e).textContent = t; $(e).classList.toggle('bad', b); }; const tank = L.F + (use.fuel ? 3 : 0);
  bad('mf', v.fuel, v.fuel < 0); bad('mt', `${v.time}/${L.T}`, v.time > L.T); bad('mq', v.q + '%', v.q < PASS); $('ml').textContent = v.load + ' ตัน';
  map.lab.forEach(l => { if (l.i != null) l.el.classList.toggle('ok', l.i < v.next); });
  IT.forEach((k, i) => { const b = $('i' + i); b.setAttribute('aria-pressed', !!use[k]); b.lastChild.textContent = use[k] ? 'ใช้อยู่' : `เหลือ ${save.items[i]}`; b.disabled = !!run || !use[k] && !save.items[i]; }); $('air').lastChild.textContent = `เหลือ ${save.items[3]}`; $('air').disabled = !!run || !save.items[3]; $('mk').textContent = (path.length - 1) * KM + ' กม.';
  const r = $('run'); r.disabled = !!run || !v.ok; r.textContent = run ? 'กำลังเดินทาง' : v.ok ? 'ปล่อยรถ' : path.length < 2 ? 'ลากเส้นทางจากรถ' : v.low > 0 ? `น้ำมันขาด ${-v.fuel}` : v.err ? 'เส้นทางใช้ไม่ได้' : `ไปจุดที่ ${v.next + 1}`; for (const b of ['clr', 'hint']) $(b).disabled = !!run; map.truck.tarp.visible = !!use.tarp; budUI();
}
// เพิ่มแยกถัดไป ถ้าไปไม่ได้ให้บอกเหตุผล
function step(m) {
  const e = path[path.length - 1]; if (m === e) return false; const i = path.indexOf(m); if (i >= 0) { path.length = i + 1; upd(); sfx('hit'); return true; } if (!near(L, e, m)) return false; if (walk(L, path, use, pkr).next === L.st.length) return false;
  const k = key(e, m), t = L.e[k]; if (t == null) return false; const w = walk(L, [...path, m], use, pkr); if (w.err) { toast({ closed: 'ถนนปิด ผ่านไม่ได้', bridge: `สะพานรับได้ ${L.b[k]} ตัน รถหนัก ${v.load} ตัน`, order: 'ต้องผ่านจุดตามลำดับหมายเลข', oneway: 'ถนนทางเดียว วิ่งสวนลูกศรไม่ได้' }[w.err] || 'ผ่านไม่ได้'); sfx('hurt'); return false; }
  const o = v.next; path.push(m); upd(); sfx(v.next > o ? 'pick' : 'pop'); return true;
}
const ray = new T.Raycaster(), P2 = new T.Vector2(), PL = new T.Plane(new T.Vector3(0, 1, 0), 0), HIT = new T.Vector3();
const ground = (x, y, cam, h = 0) => { P2.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(P2, cam); PL.constant = -h; return ray.ray.intersectPlane(PL, HIT); };
function node(x, y, lim = .8) { const p = ground(x, y, map.cam); if (!p) return -1; let b = -1, d = lim; for (let i = 0; i < L.w * L.h; i++) { const q = Math.hypot(p.x - map.X(i), p.z - map.Z(i)); if (q < d) { d = q; b = i; } } return b; }
// แตะแยกที่อยู่แนวเดียวกันเพื่อวิ่งตรงไปหลายช่วง
function toward(m) { let c = 12; while (c-- && path[path.length - 1] !== m) { const e = path[path.length - 1], dx = m % L.w - e % L.w, dy = (m / L.w | 0) - (e / L.w | 0), i = path.indexOf(m); if (i >= 0) return step(m); const a = dx ? e + Math.sign(dx) : -1, b = dy ? e + Math.sign(dy) * L.w : -1; if (dx && dy) { if (Math.abs(dx) + Math.abs(dy) > 2) return; if (L.e[key(e, a)] != null && !path.includes(a) && walk(L, [...path, a, m], use, pkr).err === '') { step(a); continue; } if (!step(b)) return; } else if (!step(dx ? a : b)) return; } }
let dr = null; const cv = $('c');
cv.addEventListener('pointerdown', e => { initAudio(); setMuted(quiet); if (run) { run.fast = 3; return; } if (scr === 'play' && aiming) return aimAt(e); if (scr === 'play') { const m = node(e.clientX, e.clientY); if (m < 0) return; cv.setPointerCapture(e.pointerId); dr = { x: e.clientX, y: e.clientY }; toward(m); } if (scr === 'pack') packDown(e); });
cv.addEventListener('pointermove', e => { if (!dr) return; if (scr === 'pack') return packMove(e); const k = Math.max(1, Math.ceil(Math.hypot(e.clientX - dr.x, e.clientY - dr.y) / 10)); for (let i = 1; i <= k; i++) { const m = node(dr.x + (e.clientX - dr.x) * i / k, dr.y + (e.clientY - dr.y) * i / k, .62); if (m >= 0 && m !== dr.m) { dr.m = m; if (near(L, path[path.length - 1], m) || path.includes(m)) step(m); } } dr.x = e.clientX; dr.y = e.clientY; });
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { if (scr === 'pack' && dr) packUp(e, t); dr = null; });
IT.forEach((k, i) => $('i' + i).onclick = () => { sfx('ui'); if (use[k]) { delete use[k]; while (path.length > 1 && walk(L, path, use, pkr).err) path.pop(); } else if (save.items[i]) use[k] = 1; upd(); });
// ---------- เพื่อนร่วมทาง ----------
const BUD = {
  virginia: { n: 'เวอร์จิเนีย', p: 'ไล่ฝน', d: 'ไล่ฝน 1 จุด ใบยาไม่เสียคุณภาพ', w: 'ฝน', c: L => Object.keys(L.e).filter(k => L.e[k] === 3), s: ['ใบยาสีสวยมาก', 'ขับดี ๆ นะ', 'อุ่นใจได้เลย'], h: 'แตะวงแหวนตรงจุดที่ฝนตก', x: 'heal' },
  burley: { n: 'เบอร์เลย์', p: 'พยุงรถ', d: 'ข้ามสะพานจำกัดน้ำหนักได้ 1 แห่ง', w: 'สะพานจำกัด', c: L => Object.keys(L.b), s: ['แข็งแรงไว้นะ', 'ของแน่นดีแล้ว', 'ค่อย ๆ ไป'], h: 'แตะวงแหวนบนสะพานที่ต้องการให้ช่วย', x: 'quake' },
  turkish: { n: 'เตอร์กิช', p: 'พาลัดเลาะ', d: 'ผ่านช่วงรถติด 1 จุดโดยไม่เสียเวลาเพิ่ม', w: 'รถติด', c: L => Object.keys(L.e).filter(k => L.e[k] === 2), s: ['ไวมากเลย', 'ทางนี้ ๆ', 'ไปเลย'], h: 'แตะวงแหวนตรงช่วงที่รถติด', x: 'whirl' }
}, CHEER = 2, PIC = {};
const bud = () => { const a = has(); return !HR.burley || !a.length ? '' : a.includes(save.bud) ? save.bud : a[0]; }, base = () => LEVELS[n - 1];
// พลังเพื่อนเปลี่ยนด่านชั่วคราว ระบบ AI และกติกาจึงคำนวณตามทันที
function power(p) {
  const B = base(), id = bud(); if (pw?.k) { if (map.fx[pw.k]) map.fx[pw.k].visible = true; } pw = p; L = p?.k ? { ...B, e: { ...B.e, [p.k]: [2, 3].includes(B.e[p.k]) ? 0 : B.e[p.k] }, b: Object.fromEntries(Object.entries(B.b).filter(([k]) => k !== p.k)) } : p ? { ...B, F: B.F + CHEER } : B;
  if (p?.k && map.fx[p.k]) map.fx[p.k].visible = false; for (const l of map.lab) if (l.lim) { l.el.textContent = l.k === p?.k ? 'เบอร์เลย์ช่วย' : `≤${l.lim} ตัน`; l.el.classList.toggle('help', l.k === p?.k); }
  while (path.length > 1 && walk(L, path, use, pkr).err) path.pop(); R.shadowMap.needsUpdate = true; if (p) { const c = crew[id]; if (c && p.k) { const [x, z] = map.mid(p.k); c.to = [x + .1, z + .3]; c.back = 1.5; } if (HR[id]) HR[id].hop = 1; sfx(BUD[id].x); speak(id, p.k ? { virginia: 'ฝนหยุดแล้ว', burley: 'ข้ามได้เลย', turkish: 'ทางโล่งแล้ว' }[id] : 'แบ่งน้ำมันให้ 2 หน่วย'); } upd();
}
function budUI() {
  const id = bud(), r = $('bud'); if (r.hidden !== !id) { r.hidden = !id; frame(); } if (!id) return; const B = BUD[id], t = B.c(base()).length, b = $('bp'); if (PIC[id] && $('bi0').src !== PIC[id]) $('bi0').src = PIC[id]; $('bi0').alt = B.n; $('bn').textContent = B.n; b.disabled = !!run; b.setAttribute('aria-pressed', !!(pw || aiming)); b.textContent = aiming ? 'ยกเลิก' : pw ? 'ใช้พลังแล้ว แตะเพื่อยกเลิก' : t ? `ใช้พลัง: ${B.p}` : `ใช้พลัง: แบ่งน้ำมัน +${CHEER}`; $('bc').disabled = !!run;
}
$('bp').onclick = () => { if (run || busy) return; if (aiming) { aiming = null; map.targets([]); sfx('ui'); return upd(); } if (pw) { sfx('ui'); return power(null); } const t = BUD[bud()].c(base()); if (!t.length) return power({ cheer: 1 }); aiming = t; map.targets(t); toast(BUD[bud()].h); sfx('pick'); upd(); };
function aimAt(e) { const p = ground(e.clientX, e.clientY, map.cam); let b = '', d = 1; for (const k of aiming) { const [x, z] = map.mid(k), q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; b = k; } } if (!b) return toast(BUD[bud()].h); aiming = null; map.targets([]); power({ k: b }); }
$('bc').onclick = () => { if (run || busy) return; sfx('ui'); pick(); };
function pick() {
  const a = has(); $('pl').replaceChildren(...['virginia', 'burley', 'turkish'].map((id, i) => { const b = document.createElement('button'), m = document.createElement('img'), t = document.createElement('span'), x = (e, s) => { const q = document.createElement(e); q.textContent = s; return q; }, B = BUD[id], c = B.c(base()).length, on = a.includes(id); m.src = PIC[id] || ''; m.alt = ''; t.append(x('b', B.n), x('small', on ? B.d : `เข้าทีมที่ด่าน ${[3, 6, 9][i]}`), ...(on ? [x('small', c ? `ด่านนี้มี${B.w} ${c} จุด` : `ด่านนี้ไม่มี${B.w} จะแบ่งน้ำมัน +${CHEER} แทน`)] : [])); b.append(m, t); b.disabled = !on; b.className = id === bud() ? 'on' : ''; b.onclick = () => { $('pick').classList.remove('on'); if (id !== bud()) { if (map && scr === 'play') { aiming = null; map.targets([]); power(null); } save.bud = id; keep(); } sfx('pick'); if (scr === 'play') { crewUp(); upd(); speak(id, 'พร้อมเดินทางแล้ว'); } else if (scr === 'pack') palUp(); }; return b; })); $('pick').classList.add('on');
}
$('px').onclick = () => { $('pick').classList.remove('on'); sfx('ui'); };
// ตัวละครบนแผนที่: เพื่อนที่เลือกอยู่ข้างรถ คนอื่นประจำจุด น้องยาดีรอที่โรงงาน
let crew = {}, sayT = 0, sayWho = '';
function crewUp() {
  crew = {}; for (const k in HR) HR[k].g.removeFromParent(); if (scr !== 'play') return; const id = bud(), spot = t => map.lab.find(l => l.i != null && base().st[l.i].t === t), put = (k, x, z, at) => { const h = HR[k]; if (!h) return; map.s.add(h.g); h.hop = 0; h.g.visible = true; h.g.position.set(x, .04, z); h.g.rotation.set(-.55, .1, 0); h.g.scale.setScalar(k === id ? .62 : .54); crew[k] = { to: [x, z], home: [x, z], at, back: 0 }; };
  const f = spot('factory'); put('yadi', f.x - .2, f.z + 1.02, f.i); if (id) put(id, ...map.home, -1); const P = { virginia: 'barn', burley: 'station', turkish: 'farm' }, used = []; for (const k of has()) if (k !== id) { const l = spot(P[k]) || (k === 'burley' ? spot('farm') : null); if (l && !used.includes(l.i)) { used.push(l.i); put(k, l.x + .25, l.z + .62, l.i); } } R.shadowMap.needsUpdate = true;
}
function speak(k, t) { const e = $('say'); if (!e || !crew[k]) return; e.textContent = t; e.classList.add('on'); sayWho = k; sayT = 1.9; }
function greet(i) { for (const k in crew) if (crew[k].at === i) { HR[k].hop = 1; const s = k === 'yadi' ? ['ถึงแล้ว เก่งมาก'] : BUD[k].s; speak(k, s[(n + i) % s.length]); } }
function crewAnim(dt) {
  const id = bud(), tk = map.truck.g; for (const k in crew) { const c = crew[k], h = HR[k], g = h.g; let sp = 0; if (run && k === id) { g.position.set(tk.position.x - Math.sin(tk.rotation.y) * .2, tk.position.y + .7, tk.position.z - Math.cos(tk.rotation.y) * .2); g.rotation.y = tk.rotation.y; } else { const dx = c.to[0] - g.position.x, dz = c.to[1] - g.position.z, d = Math.hypot(dx, dz); if (d > .05) { sp = 5; const q = Math.min(1, dt * 7 / d); g.position.x += dx * q; g.position.z += dz * q; g.rotation.y = Math.atan2(dx, dz); R.shadowMap.needsUpdate = true; } else { g.rotation.y += (.1 - g.rotation.y) * Math.min(1, dt * 8); if (c.back > 0 && (c.back -= dt) <= 0) c.to = c.home; } g.position.y = .04; } poseHero(h, dt, sp, time + k.length * 2, sp ? '' : sayWho === k && sayT > 0 || k === id && run ? 'wave' : ''); }
  if (sayT > 0) { sayT -= dt; const e = $('say'), g = HR[sayWho].g.position, [x, y] = map.scr(g.x, g.y + 2.05, g.z - .7, W, H), w = e.offsetWidth / 2 + 6; e.style.left = Math.min(W - w, Math.max(w, x)) + 'px'; e.style.top = y + 'px'; if (sayT <= 0) e.classList.remove('on'); }
}
// เพื่อนยืนข้างรถในหน้าจัดของ
function palUp() { for (const k in HR) HR[k].g.removeFromParent(); const id = bud(); $('kb').hidden = !id; if (!id || !pk) return; $('kbi').src = PIC[id] || ''; const g = HR[id].g, [x, y, z] = pk.w.pal; pk.w.s.add(g); g.visible = true; HR[id].hop = 0; g.position.set(x, y, z); g.rotation.set(-.62, .18, 0); g.scale.setScalar(.56); pk.pal = id; R.shadowMap.needsUpdate = true; }
$('kb').onclick = () => { if (!busy) { sfx('ui'); pick(); } };

$('clr').onclick = () => { sfx('ui'); path = [L.s]; map.hint([]); upd(); };
$('hint').onclick = () => { sfx('scan'); let i = 0; while (i < path.length && path[i] === L.sol[i]) i++; path.length = Math.max(1, i); if (!hinted) toast('แสดงทางแนะนำ 4 ช่วง ด่านนี้ได้สูงสุด 2 ดาว'); hinted = 1; map.hint(L.sol.slice(path.length - 1, path.length + 4)); upd(); };

// ---------- ไอเทม AI เส้นทาง ----------
const wait = t => new Promise(f => setTimeout(f, t)); let busy = 0;
const panel = (h, sub) => { $('ah').textContent = h; $('as').textContent = sub; $('ad').replaceChildren(); $('an').replaceChildren(); $('ab').hidden = true; $('aip').classList.add('on'); }, rowsOf = a => $('ad').replaceChildren(...a.flatMap(([x, y]) => { const d = document.createElement('dt'), e = document.createElement('dd'); d.textContent = x; e.textContent = y; return [d, e]; })), closeAI = () => { $('aip').classList.remove('on'); busy = 0; frame(); };
$('air').onclick = async () => {
  if (busy || run || !save.items[3]) return; busy = 1; sfx('scan'); panel('AI กำลังคำนวณเส้นทาง', 'กำลังวัดระยะทางทุกสาย'); await wait(60); const a = aiRoute(L, path, use, pkr), lv = L; for (let i = 0; i < 12 && L === lv; i++) { map.hint(a.samples[i % a.samples.length]); $('as').textContent = `ตรวจแล้ว ${Math.round(a.seen * (i + 1) / 12).toLocaleString()} ทางแยก`; await wait(95); } if (L !== lv || scr !== 'play') return closeAI(); map.hint(a.path); sfx('pick'); save.items[3]--; keep(); upd();
  $('ah').textContent = 'AI แนะนำเส้นทางนี้'; $('as').textContent = a.back ? `ควรถอยกลับ ${a.back} แยก แล้วไปตามจุดสีขาว` : 'ไปตามจุดสีขาวบนแผนที่'; rowsOf([['ระยะทางรวม', `${a.km} กม.`], ['เวลา', `${a.r.time} จาก ${L.T}`], ['น้ำมันคงเหลือ', `${a.r.fuel} หน่วย`], ['คุณภาพใบยา', `${a.r.q}%`], ['คาดว่าจะได้', `${a.r.stars} ดาว`]]);
  $('ab').hidden = false; frame(); $('a1').textContent = 'ใช้เส้นทางนี้'; $('a0').textContent = 'ลากเอง'; $('a1').onclick = () => { closeAI(); path = a.path.slice(); map.hint([]); upd(); sfx('item'); }; $('a0').onclick = () => { closeAI(); sfx('ui'); };
};

// ---------- ปล่อยรถ ----------
$('run').onclick = () => { if (!v.ok || run) return; aiming = null; map.targets([]); sfx('cast'); run = { t: 0, fast: 1, i: 0 }; map.hint([]); map.head.visible = false; upd(); };
function drive(dt) {
  const g = map.truck.g, e = L.e[key(path[run.i], path[run.i + 1])], sp = [3.2, 2, 1.5, 2.8, 2.4, 3.2, 5][e] * run.fast; run.t += dt * sp; while (run.t >= 1) { run.t -= 1; run.i++; const a = v.at[run.i]; if (a.next !== v.at[run.i - 1].next) greet(a.next - 1); if (a.load !== v.at[run.i - 1].load) { const t = L.st.reduce((s, x) => s + x.w, 0); map.truck.load(a.load / t); sfx('drop'); } else if (a.next !== v.at[run.i - 1].next) sfx('pick'); $('mf').textContent = a.fuel; $('mt').textContent = `${a.time}/${L.T}`; $('mq').textContent = a.q + '%'; $('ml').textContent = a.load + ' ตัน'; if (run.i >= path.length - 1) { run = null; return setTimeout(finish, 350); } }
  const a = path[run.i], b = path[run.i + 1], c = path[run.i + 2], x0 = map.X(a), z0 = map.Z(a), x1 = map.X(b), z1 = map.Z(b), t = run.t; g.position.set(x0 + (x1 - x0) * t, .04 + (L.e[key(a, b)] === 1 ? Math.max(0, .24 * Math.cos((t - .5) * 3.1)) : 0), z0 + (z1 - z0) * t); let y = Math.atan2(x1 - x0, z1 - z0); if (c != null && t > .72) { let d = Math.atan2(map.X(c) - x1, map.Z(c) - z1) - y; d = Math.atan2(Math.sin(d), Math.cos(d)); y += d * (t - .72) / .56; } let q = y - g.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); g.rotation.y += q * Math.min(1, dt * 16 * run.fast); for (const w of map.truck.wheels) w.rotation.x += dt * sp * 6; R.shadowMap.needsUpdate = true;
}
function finish() {
  const s = hinted ? Math.min(2, v.stars) : v.stars, first = !save.stars[n]; save.stars[n] = Math.max(save.stars[n] || 0, s); IT.forEach((k, i) => { if (use[k]) save.items[i]--; }); const f = factOf(n); if (f >= 0 && !save.facts.includes(f)) save.facts.push(f);
  $('wh').textContent = n === MAX ? `ส่งครบ ${MAX} ด่านแล้ว` : s === 3 ? 'ส่งใบยาสำเร็จ' : 'ส่งถึงโรงงานแล้ว'; $('ws').innerHTML = stars(s); $('wd').replaceChildren(...[['ระยะทาง / น้ำมันเหลือ', `${(path.length - 1) * KM} กม. / ${v.fuel}`], ['เวลา', `${v.time} จาก ${L.T}${v.time > L.T ? ' (เกินเวลา)' : ''}`], ['คุณภาพใบยา', `${v.q}%${v.q < PASS ? ' (ต้องได้ 90%)' : ''}`]].flatMap(([a, b]) => { const x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; return [x, y]; }));
  const K = $('wk'); K.replaceChildren(); if (f >= 0) K.append(card('รู้หรือไม่ · ' + FACTS[f].g, FACTS[f].t)); if (n % 5 === 0) K.append(quiz(n / 5 - 1)); else if (n % 10 === 1 && first && n > 1) K.append(card('เข้าสู่เส้นทางใหม่', `ยินดีต้อนรับสู่เส้นทาง${AREAS[(n - 1) / 10 | 0].n}`)); $('wn').textContent = n < MAX ? 'ด่านต่อไป' : 'เลือกด่าน'; if (me && !ALL) db.ran(me, { n, s, km: (path.length - 1) * KM, time: v.time, q: v.q }); keep(); show('win'); $('win').querySelector('.bot').scrollTop = 0; sfx('win');
}
function card(h, t) { const d = document.createElement('div'), b = document.createElement('b'); d.className = 'fc'; b.textContent = h; d.append(b, t); return d; }
function quiz(i) {
  const Q = QUIZ[i], d = card(save.quiz[i] ? 'คำถามทบทวน' : 'ตอบถูกรับตัวช่วย 1 ชิ้น', Q.q), o = document.createElement('div'); o.className = 'op'; const A = Q.a.map((t, j) => [t, j]).sort(() => Math.random() - .5);
  o.append(...A.map(([t, j]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { for (const x of o.children) { x.disabled = true; x.style.opacity = 1; if (x.textContent === Q.a[0]) x.className = 'y'; } if (j) { b.className = 'n'; sfx('hurt'); toast('คำตอบที่ถูกคือ ' + Q.a[0]); } else { sfx('item'); if (!save.quiz[i]) { const g = save.items.indexOf(Math.min(...save.items)); save.items[g]++; save.quiz[i] = 1; keep(); toast(`ถูกต้อง ได้รับ${ITN[g]} 1 ชิ้น`); } else toast('ถูกต้อง'); } }; return b; })); d.append(o); return d;
}
$('wr').onclick = () => { sfx('ui'); enter(n); }; $('wn').onclick = () => { sfx('ui'); const go = () => n < MAX ? enter(n + 1) : show('map'), D = SCENES.find(d => d.end === n && !save.cut[-n]); D ? story(D, go, 1) : go(); };

// ---------- จัดของขึ้นรถ ----------
function startPack() {
  if (pk) drop(pk.w.s); const P = { ...L.k, solo: !!bud() }; pk = { P, w: buildPack(P), pos: P.p.map(() => null), rot: P.p.map(() => 0), m: [], helped: 0, an: [] }; $('kn').textContent = `ด่าน ${n} · จัดของขึ้นรถ`; P.p.forEach((_, i) => remesh(i)); $('fb').hidden = P.e == null; packUpd(); show('pack'); palUp(); tip(P.e != null ? 'e' : P.o ? 'o' : 'k'); R.shadowMap.needsUpdate = true;
}
const cells = i => shape(pk.P.p[i], pk.rot[i]);
const spot = i => { const a = pk.pos[i], c = cells(i); if (a) return [a.x - 1.5, 0, a.y - (pk.w.l - 1) / 2, 1]; const [x, z] = pk.w.slot(i), cx = Math.max(...c.map(p => p[0])) / 2, cy = Math.max(...c.map(p => p[1])) / 2; return [x - cx * .58, -.4, z - cy * .58, .58]; };
function place(i, soft) { const m = pk.m[i], q = spot(i); m.tag.scale.setScalar(q[3] < 1 ? 1.35 : 1); pk.an = pk.an.filter(a => a.i !== i); if (soft) pk.an.push({ i, t: 0, d: soft, a: [m.position.x, m.position.y, m.position.z, m.scale.x], b: q, up: soft > .3 ? 1.6 : 0 }); else { m.position.set(q[0], q[1], q[2]); m.scale.setScalar(q[3]); } R.shadowMap.needsUpdate = true; }
// ห่อเลื่อนเข้าที่ แล้วยุบตัวเล็กน้อยตอนลงพื้น
function packAnim(dt) { if (!pk.an.length) return; for (const a of pk.an) { a.t += dt; if (a.t < 0) continue; const m = pk.m[a.i], t = Math.min(1, a.t / a.d), e = 1 - (1 - t) ** 3, k = Math.max(0, a.t - a.d), q = k ? Math.sin(Math.min(1, k / .2) * Math.PI) * .12 : 0, s = a.a[3] + (a.b[3] - a.a[3]) * e; m.position.set(a.a[0] + (a.b[0] - a.a[0]) * e, a.a[1] + (a.b[1] - a.a[1]) * e + Math.sin(t * Math.PI) * a.up, a.a[2] + (a.b[2] - a.a[2]) * e); m.scale.set(s * (1 + q * .3), s * (1 - q), s * (1 + q * .3)); if (k && !a.hit) { a.hit = 1; sfx(pk.pos[a.i] ? 'thud' : 'hit'); } } pk.an = pk.an.filter(a => a.t < a.d + .22); R.shadowMap.needsUpdate = true; }
function remesh(i) { if (pk.m[i]) drop(pk.m[i]); pk.m[i] = pk.w.mesh(pk.P.p[i], cells(i)); pk.w.s.add(pk.m[i]); place(i); }
function packUpd() {
  const r = packed(pk.P, pk.pos); if (pk.P.e != null) { const w = r.l + r.r || 1; $('bf').style.left = 50 + Math.max(-46, Math.min(46, r.m / w * 60)) + '%'; $('bf').style.background = r.tip ? '#ff8a70' : '#7fd48a'; } $('kai').lastChild.textContent = `เหลือ ${save.items[4]}`; $('kai').disabled = !save.items[4]; pk.w.com.visible = false; const d = r.r - r.l; $('bl').textContent = r.l; $('br').textContent = r.r; const t = Math.max(6, r.l + r.r); $('bi').style.left = 50 + Math.max(-46, Math.min(46, d / t * 120)) + '%'; $('bi').style.background = r.side ? '#ff8a70' : '#7fd48a';
  $('km').textContent = !r.all ? `วางแล้ว ${pk.pos.filter(Boolean).length} จาก ${pk.P.p.length} ห่อ` : r.side ? 'ซ้ายขวาไม่สมดุล คุณภาพจะลด 15%' : r.tip ? 'หน้าหลังไม่สมดุล คุณภาพจะลด 15%' : r.block ? 'ห่อ "หลัง" ขวางห่อ "ก่อน" จะเสียเวลา 2 หน่วย' : pk.helped ? 'มีผู้ช่วยจัดให้ คุณภาพจะลด 15%' : 'จัดได้ดีมาก พร้อมออกรถ'; pk.good = r.all && !r.bad && !r.block; $('kok').disabled = !r.all; $('kok').textContent = r.all ? 'ไปวางเส้นทาง' : 'วางให้ครบทุกห่อ'; return r;
}
function packAt(e) { let b = -1, d = .8; pk.P.p.forEach((_, i) => { const m = pk.m[i], k = m.scale.x, p = ground(e.clientX, e.clientY, pk.w.cam, pk.pos[i] ? .5 : 0); if (!p) return; for (const [x, y] of cells(i)) { const q = Math.hypot(p.x - m.position.x - x * k, p.z - m.position.z - y * k) / (k < 1 ? .85 : 1); if (q < d) { d = q; b = i; } } }); return b; }
function packDown(e) { if (busy) return; const i = packAt(e); if (i < 0) return; pk.an = pk.an.filter(a => a.i !== i || (place(i), 0)); cv.setPointerCapture(e.pointerId); const p = ground(e.clientX, e.clientY, pk.w.cam, .5), m = pk.m[i], k = m.scale.x; dr = { i, x: e.clientX, y: e.clientY, was: pk.pos[i], ox: (p.x - m.position.x) / k, oz: (p.z - m.position.z) / k, mv: 0 }; sfx('pop'); }
const snapTo = () => { const m = pk.m[dr.i], a = { x: Math.round(m.position.x + 1.5), y: Math.round(m.position.z + (pk.w.l - 1) / 2), r: pk.rot[dr.i] }; return fits(pk.P, pk.pos, dr.i, a) ? a : null; };
function packMove(e) { if (!dr.mv && Math.hypot(e.clientX - dr.x, e.clientY - dr.y) < 9) return; dr.mv = 1; pk.pos[dr.i] = null; const lift = e.pointerType === 'touch' ? 34 : 0, p = ground(e.clientX, e.clientY - lift, pk.w.cam, .5), m = pk.m[dr.i]; m.scale.setScalar(1); m.tag.scale.setScalar(1); m.position.set(p.x - dr.ox, .55, p.z - dr.oz); const a = snapTo(), c = cells(dr.i); pk.w.ghosts.forEach((g, i) => { g.visible = !!a && i < c.length; if (g.visible) g.position.set(a.x + c[i][0] - 1.5, .04, a.y + c[i][1] - (pk.w.l - 1) / 2); }); R.shadowMap.needsUpdate = true; }
function packUp(e, t) {
  const i = dr.i; pk.w.ghosts.forEach(g => g.visible = false);
  if (dr.mv) { pk.pos[i] = t === 'pointerup' ? snapTo() : null; place(i, .16); }
  else { const r = (pk.rot[i] + 1) % 4, a = pk.pos[i]; let ok = null; if (a) { for (const [x, y] of [[0, 0], [-1, 0], [0, -1], [1, 0], [0, 1], [-1, -1], [-2, 0], [0, -2]]) { const q = { x: a.x + x, y: a.y + y, r }; if (fits(pk.P, pk.pos, i, q)) { ok = q; break; } } if (!ok) toast('พื้นที่ไม่พอให้หมุน จึงนำห่อลงจากรถ'); } pk.rot[i] = r; pk.pos[i] = ok; remesh(i); sfx('ui'); }
  packUpd();
}
const fly = A => { let d = 0; A.forEach((a, i) => { const p = pk.pos[i], same = p && ['x', 'y', 'r'].every(k => p[k] === a[k]); if (same) return; const m = pk.m[i], o = [m.position.x, m.position.y, m.position.z, m.scale.x]; pk.rot[i] = a.r; pk.pos[i] = { ...a }; remesh(i); const q = pk.m[i]; q.position.set(o[0], o[1], o[2]); q.scale.setScalar(o[3]); place(i, .42); pk.an[pk.an.length - 1].t = -d; d += .16; }); return d; };
$('kskip').onclick = () => { if (busy) return; sfx('level'); pk.helped = 1; fly(pk.P.sol); packUpd(); };
// ---------- ไอเทม AI จัดของ ----------
$('kai').onclick = async () => {
  if (busy || !save.items[4]) return; { const q = packed(pk.P, pk.pos); if (q.all && !q.bad && !q.block) return toast('จัดได้ดีอยู่แล้ว ไม่ต้องใช้ AI'); } busy = 1; const me0 = pk; sfx('scan'); panel('AI กำลังวิเคราะห์การจัดของ', 'กำลังชั่งน้ำหนักทุกห่อ'); const a = aiPack(pk.P, pk.pos, pk.rot), b = pk.w.beam; b.visible = true; for (let i = 0; i <= 26; i++) { b.position.z = (i % 14 / 13 - .5) * pk.w.l; if (i === 13) $('as').textContent = `ทดลองวางแล้ว ${a.seen.toLocaleString()} แบบ`; await wait(42); } b.visible = false; if (pk !== me0 || scr !== 'pack') return closeAI();
  save.items[4]--; keep(); packUpd(); const now = packed(pk.P, pk.pos), c = pk.w.com; if (now.l + now.r) { let x = 0; pk.P.p.forEach((p, i) => { if (pk.pos[i]) for (const [u] of cells(i)) x += p.k * (u + pk.pos[i].x - 1.5); }); c.visible = true; c.position.set(x / (now.l + now.r), .95, now.m / (now.l + now.r)); c.material.color.set(now.bad ? '#ff6a4a' : '#58e07c'); } sfx('pick');
  $('ah').textContent = 'ผลวิเคราะห์ของ AI'; $('as').textContent = now.l + now.r ? 'วงแหวนคือจุดศูนย์ถ่วงของรถขณะนี้' : ''; rowsOf([['ขณะนี้ ซ้าย / ขวา', `${now.l} / ${now.r}`], ['หลังจัดใหม่ ซ้าย / ขวา', `${a.r.l} / ${a.r.r}`]]); $('an').replaceChildren(...a.note.map(t => { const l = document.createElement('li'); l.textContent = t; return l; }));
  $('ab').hidden = false; frame(); $('a1').textContent = 'ให้ AI จัดต่อ'; $('a0').textContent = 'จัดเอง'; $('a1').onclick = () => { closeAI(); sfx('cast'); fly(a.a); packUpd(); }; $('a0').onclick = () => { closeAI(); sfx('ui'); };
};
$('kok').onclick = () => { if (busy) return; sfx('ui'); const r = packUpd(); pkr = { bad: r.bad || pk.helped, block: r.block }; toMap(); };

// ---------- หน้าเลือกด่าน สมุดความรู้ วิธีเล่น ----------
function drawMap() {
  const c = nextLv(); $('tot').textContent = total(save) + `/${MAX * 3} ดาว`; let cur; $('ml0').replaceChildren(...AREAS.flatMap((A, a) => { const h = document.createElement('div'), g = document.createElement('div'), t = document.createElement('h3'), s = document.createElement('span'); h.className = 'ar'; g.className = 'lv'; t.textContent = `เส้นทาง${A.n}`; let st = 0; for (let i = a * 10 + 1; i <= a * 10 + 10; i++) { const b = document.createElement('button'), k = save.stars[i]; st += k || 0; b.disabled = !open(i); b.innerHTML = `${i}${k ? `<span class="st">${stars(k)}</span>` : b.disabled ? '<small>ล็อก</small>' : LEVELS[i - 1].k ? '<small>จัดของ</small>' : ''}`; b.setAttribute('aria-label', `ด่าน ${i}${k ? ` ได้ ${k} ดาว` : ''}`); if (i === c) { b.className = 'cur'; cur = b; } b.onclick = () => { sfx('ui'); enter(i); }; g.append(b); } s.textContent = `${st}/30 ดาว`; h.append(t, s); return [h, g]; })); setTimeout(() => cur?.scrollIntoView({ block: 'center' }), 0);
}
function drawBook() { $('bt').textContent = `${save.facts.length}/${FACTS.length}`; $('bl0').replaceChildren(...FACTS.map((f, i) => { const on = ALL || save.facts.includes(i), d = card(on ? f.g : 'ยังไม่เปิด', on ? f.t : `ผ่านด่าน ${(i >> 2) * 10 + [2, 4, 7, 9][i % 4]} เพื่ออ่านเรื่องนี้`); if (!on) d.classList.add('no'); return d; })); $('bs').replaceChildren(...SOURCES.map(s => { const l = document.createElement('li'); l.textContent = s; return l; })); $('book').scrollTop = 0; }
const ic = p => `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#c79a5e"/>${p}</svg>`;
$('legend').innerHTML = [['<path d="M4 28q16-22 32 0z" fill="#8a5f35"/>', 'ทางขึ้นเขา', 'น้ำมัน 2 เวลา 2'], ['<g fill="#e7b93c"><rect x="6" y="8" width="11" height="16" rx="3"/><rect x="22" y="15" width="11" height="16" rx="3" fill="#4f8fc0"/></g>', 'รถติด', 'เวลา 3'], ['<g fill="#eef4f6"><circle cx="15" cy="16" r="7"/><circle cx="25" cy="16" r="7"/></g><path d="M13 26l-2 7M21 26l-2 7M29 26l-2 7" stroke="#2f86c4" stroke-width="3"/>', 'ฝนตก', 'คุณภาพลด 15% ถ้าบรรทุกใบยาอยู่'], ['<path d="M5 15h30v10H5z" fill="#fff"/><path d="M9 25l6-10h6l-6 10zM21 25l6-10h6l-6 10z" fill="#d8402f"/>', 'ถนนปิด', 'ผ่านไม่ได้ เว้นแต่ใช้ตัวช่วย'], ['<path d="M8 6h6v28H8zM26 6h6v28h-6z" fill="#6f4421"/><path d="M14 10h12M14 17h12M14 24h12M14 31h12" stroke="#a8713d" stroke-width="4"/>', 'สะพานจำกัดน้ำหนัก', 'รถต้องหนักไม่เกินป้าย'], ['<rect x="12" y="8" width="16" height="25" rx="3" fill="#2b7bbd"/><rect x="15" y="12" width="10" height="7" fill="#e8f6ff"/>', 'ปั๊มน้ำมัน', 'เติมน้ำมัน 4 หน่วย'], ['<path d="M17 34V18h-7L20 6l10 12h-7v16z" fill="#fff"/>', 'ทางเดียว', 'วิ่งตามลูกศรเท่านั้น'], ['<path d="M12 4h16v32H12z" fill="#59656e"/><path d="M20 6v28" stroke="#fff" stroke-width="2" stroke-dasharray="5 4"/><path d="M12 4v32M28 4v32" stroke="#ffd23e" stroke-width="2"/>', 'ทางด่วน', 'เวลา 0 น้ำมัน 1']].map(([p, a, b]) => `${ic(p)}<span><b>${a}</b><br>${b}</span>`).join('');
// เบราว์เซอร์ให้มีเสียงได้หลังการแตะครั้งแรก จึงเริ่มเพลงจากการแตะจุดใดก็ได้
let heard = 0, fresh = 0; const wake = () => { fresh = !heard; initAudio(); if (heard) return; heard = 1; setMuted(quiet); mute(); if (scr && !'play pack cut'.includes(scr)) playMusic('title'); };
for (const k of ['click', 'touchend', 'keydown']) addEventListener(k, wake, true);
const mute = () => { const m = quiet || !heard; document.querySelectorAll('[data-snd]').forEach(b => { b.setAttribute('aria-pressed', !m); b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9z"/><path d="${m ? 'm17 9 5 6M22 9l-5 6' : 'M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11'}"/></svg>`; }); setMuted(quiet); }; document.querySelectorAll('[data-snd]').forEach(b => b.onclick = () => { quiet = fresh ? false : !quiet; fresh = 0; write('yadi-route-mute', quiet); mute(); });
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { if (run || busy) return; sfx('ui'); show(b.dataset.go); });
const first = f => () => { initAudio(); setMuted(quiet); playMusic('title'); sfx('ui'); f(); }; $('start').onclick = first(() => need(() => enter(nextLv()))); $('bmap').onclick = first(() => need(() => show('map'))); $('bstory').onclick = first(() => show('story')); $('bbook').onclick = first(() => show('book')); $('bhelp').onclick = first(() => show('help'));

// ---------- วาดภาพต่อเนื่อง ----------
let last = 0; R.shadowMap.autoUpdate = false;
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; if (raw < .0155) return; last = t; const dt = Math.min(.05, raw); time += dt; if (document.hidden) return;
  if (scr === 'title' || scr === 'win') { for (const k in HR) if (HR[k].g.parent) poseHero(HR[k], dt, 0, time + k.length, mood === 'wave' && k !== 'yadi' ? '' : mood); R.shadowMap.needsUpdate = true; const o = scr === 'title' ? title : winS; R.render(o.s, o.cam); }
  else if (scr === 'play') { map.anim(time); crewAnim(dt); if (map.aim.count) { const q = .75 + Math.abs(Math.sin(time * 4)) * .25; map.aim.material.opacity = q; } if (run) drive(dt); const k = 1 + Math.sin(time * 5) * .08; map.head.scale.set(k, 1, k); R.render(map.s, map.cam); } else if (scr === 'cut') cut.frame(R, dt, W, H, $('ctop').offsetHeight, $('cbot').offsetHeight); else if (scr === 'pack') { packAnim(dt); if (pk.pal) { poseHero(HR[pk.pal], dt, 0, time, pk.good ? 'dance' : ''); if (pk.good) R.shadowMap.needsUpdate = true; } R.render(pk.w.s, pk.w.cam); }
}
function snap(h) { const s = new T.Scene(), c = new T.PerspectiveCamera(30, 104 / 120, .1, 50); s.background = new T.Color('#2f7180'); s.add(new T.HemisphereLight('#ffffff', '#b09a70', 2.1)); const d = new T.DirectionalLight('#fff0d8', 2.4); d.position.set(-3, 5, 6); const q = h.g.parent, o = [h.g.position.clone(), h.g.rotation.y, h.g.scale.x], y = { turkish: 1.05, burley: 1.55, virginia: 1.4 }[h.def.id] || 1.42; s.add(d, h.g); h.g.position.set(0, 0, 0); h.g.rotation.y = .22; h.g.scale.setScalar(1); poseHero(h, h.B ? .4 : .01, 0, 0, 'wave'); c.position.set(0, y + .25, h.B ? 4.9 : 5.2); c.lookAt(.05, y, 0); R.setPixelRatio(1); R.setSize(312, 360, false); c.updateProjectionMatrix(); R.render(s, c); const k = document.createElement('canvas'); k.width = 312; k.height = 360; k.getContext('2d').drawImage(R.domElement, 0, 0); const u = k.toDataURL('image/jpeg', .9); q ? q.add(h.g) : h.g.removeFromParent(); h.g.position.copy(o[0]); h.g.rotation.y = o[1]; h.g.scale.setScalar(o[2]); return u; }
// โหลดตัวละครและสวมเครื่องแบบพนักงาน ยสท.
async function hero3d(k) { const s = atob((await import(`../a/${k === 'yadi' ? 'hero' : k}.js`)).default), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); const gl = await new GLTFLoader().parseAsync(u.buffer, ''), d = HEROES.find(h => h.id === k), h = makeHero(gl, d); h.def = d; h.g.updateMatrixWorld(true); wear(h, 5); return h; }
(async () => {
  try {
    const p = x => $('lb').style.width = x + '%'; p(15); const fonts = Promise.race([document.fonts.load('600 52px Prompt', 'ก่อนหลัง').catch(() => { }), new Promise(r => setTimeout(r, 2500))]); hero = HR.yadi = await hero3d('yadi'); p(80); await fonts; setEnv(R, RoomEnvironment);
    title = buildTitle(); winS = buildWin(); $('dp').src = snap(hero); p(100); mute(); addEventListener('resize', size); show(peek ? 'story' : 'title'); size(); requestAnimationFrame(loop); $('load').remove(); document.fonts.ready.then(frame); setTimeout(() => team().then(() => { if (scr === 'title') show('title'); }).catch(() => { }), 800);
  } catch (e) { console.error(e); $('lt').textContent = 'เปิดเกมไม่สำเร็จ โปรดปิดแล้วเปิดใหม่ในเว็บเบราว์เซอร์'; }
})();

if (ALL) self.__g = { enter, begin, show, save, story, SCENES, HR, get path() { return path; }, set path(p) { path = p; upd(); }, get L() { return L; }, get v() { return v; }, get map() { return map; }, get pk() { return pk; }, get scr() { return scr; }, get busy() { return busy; }, get me() { return me; }, get WH() { return [W, H]; } };
