// เสียงทั้งหมดสังเคราะห์ในเบราว์เซอร์: พิณ ซึง แคน ระนาด กลอง ฉิ่ง และเสียงเอฟเฟกต์
let ctx, master, musicBus, sfxBus, wet, noiseBuf, timer, mode = null, step = 0, nextT = 0, intensity = 0;
const plucks = new Map(), last = {};
export const audio = { muted: false };
const hz = n => 440 * 2 ** ((n - 69) / 12);
export function initAudio(C) {
  // ให้ iPhone เล่นเสียงแม้เปิดสวิตช์ปิดเสียงข้างเครื่อง
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
  if (ctx) { if (ctx.state !== 'running') ctx.resume?.(); return; }
  const AC = C || window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = C ? new C() : new AC(); buildGraph(); ctx.resume?.();
  document.addEventListener('visibilitychange', () => document.hidden ? ctx.suspend() : ctx.resume());
}
function buildGraph() {
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.release.value = .18;
  master = ctx.createGain(); master.gain.value = audio.muted ? 0 : .74; master.connect(comp).connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.gain.value = .6; musicBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 1.5; sfxBus.connect(master);
  const n = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
  const cv = ctx.createConvolver(); cv.buffer = ir; wet = ctx.createGain(); wet.gain.value = .22; wet.connect(cv).connect(master);
  musicBus.connect(wet);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function setMuted(m) { audio.muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : .74, ctx.currentTime, .03); }
// ---------- เครื่องดนตรี ----------
function pluckBuf(n, bright) {
  const k = n + '|' + bright; if (plucks.has(k)) return plucks.get(k);
  const sr = ctx.sampleRate, p = Math.max(2, Math.round(sr / hz(n))), len = sr * 1.1 | 0, b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
  for (let i = 0; i < p; i++) d[i] = Math.random() * 2 - 1;
  for (let k2 = 0; k2 < (bright ? 1 : 3); k2++) for (let i = 1; i < p; i++) d[i] = (d[i] + d[i - 1]) / 2;
  for (let i = p; i < len; i++) d[i] = (d[i - p] + d[i - p + 1]) * .498;
  let m = 0; for (let i = 0; i < len; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < len; i++) d[i] *= .9 / m;
  plucks.set(k, b); return b;
}
function pluck(n, t, v = .5, bright = true, bus = musicBus) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = pluckBuf(n, bright); g.gain.value = v; s.connect(g).connect(bus); s.start(t); }
let vary = 0;
function tone(type, f0, f1, t, dur, v, bus = sfxBus, a = .004) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.detune.value = bus === musicBus ? 0 : vary; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .02);
}
function noise(t, dur, v, type, f0, f1, q = 1, bus = sfxBus) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
function khaen(notes, t, dur, v) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .05); g.gain.setValueAtTime(v, t + dur * .8); g.gain.linearRampToValueAtTime(.0001, t + dur);
  f.connect(g).connect(musicBus); for (const n of notes) for (const d of [-5, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = d; const q = ctx.createGain(); q.gain.value = .22; o.connect(q).connect(f); o.start(t); o.stop(t + dur + .05); }
}
function salo(n, t, dur, v) { const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(hz(n) * .97, t); o.frequency.linearRampToValueAtTime(hz(n), t + .07); l.frequency.value = 5.4; lg.gain.value = 9; l.connect(lg).connect(o.detune); f.type = 'bandpass'; f.frequency.value = hz(n) * 2; f.Q.value = .6; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .08); g.gain.linearRampToValueAtTime(.0001, t + dur); o.connect(f).connect(g).connect(musicBus); o.start(t); l.start(t); o.stop(t + dur + .02); l.stop(t + dur + .02); }
function ranat(n, t, v) { tone('sine', hz(n), hz(n), t, .34, v, musicBus, .002); tone('sine', hz(n) * 3.9, hz(n) * 3.9, t, .07, v * .35, musicBus, .001); }
const drumLow = (t, v) => { tone('sine', 150, 52, t, .26, v, musicBus, .002); noise(t, .05, v * .3, 'lowpass', 900, 200, 1, musicBus); };
const drumHi = (t, v) => { tone('triangle', 330, 190, t, .12, v, musicBus, .001); noise(t, .05, v * .4, 'bandpass', 1800, 900, 1, musicBus); };
const ching = (t, v, open) => { for (const f of [3520, 5210, 6980]) tone('sine', f, f, t, open ? .5 : .07, v, musicBus, .001); };
// ---------- เพลงประจำภาค ----------
const STY = {
  north: { bpm: 96, scale: [0, 2, 4, 7, 9], root: 62, lead: 'sueng' }, isan: { bpm: 126, scale: [0, 3, 5, 7, 10], root: 57, lead: 'phin' },
  central: { bpm: 108, scale: [0, 2, 4, 7, 9], root: 60, lead: 'ranat' }, finale: { bpm: 132, scale: [0, 2, 4, 7, 9], root: 62, lead: 'phin' }, title: { bpm: 90, scale: [0, 2, 4, 7, 9], root: 65, lead: 'ranat' }
};
let song = null;
function compose(style, seed) {
  let s = seed * 7919 + 17; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  const phrase = () => { let p = 3 + (R() * 4 | 0); return Array.from({ length: 16 }, (_, i) => { const on = i % 4 === 0 || R() < (i % 2 ? .38 : .72); if (!on) return null; p = Math.max(0, Math.min(10, p + [-2, -1, -1, 0, 1, 1, 2][R() * 7 | 0])); return p; }); };
  const A = phrase(), B = phrase(), C = phrase(); A[0] = 5; B[12] = 5; C[12] = 5; B[13] = B[14] = B[15] = null;
  return { ...STY[style], bars: [A, B, A, C, phrase(), B, A, C] };
}
const note = (S, d) => S.root + S.scale[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);
function schedule(S, i, t, sp) {
  const bar = S.bars[(i >> 4) % 8], k = i % 16, d = bar[k], big = (i >> 4) % 2;
  if (d != null) {
    const n = note(S, d);
    if (S.lead === 'phin') { pluck(n, t, .5); if (intensity > 0 || k % 4 === 0) pluck(n, t + sp * .5, .24); }
    else if (S.lead === 'sueng') { pluck(n, t, .5, false); if (k % 8 === 0) salo(n + 12, t, sp * 7, .16); }
    else { ranat(n, t, .3); ranat(n + 12, t, .16); }
  }
  if (S.lead === 'phin' && k === 0) khaen([S.root - 12, S.root - 5, S.root], t, sp * 15, .11);
  if (S.lead !== 'phin' && k % 8 === 0) pluck(S.root - 24 + (k ? 7 : 0), t, .5, false);
  if (S.lead === 'phin' && k % 4 === 0) pluck(S.root - 24 + (k === 8 ? 7 : 0), t, .55, false);
  if (k % 8 === 0) ching(t, .022, true); else if (k % 4 === 0) ching(t, .02, false);
  if ([0, 6, 10].includes(k)) drumLow(t, .5); if ([4, 12, big ? 15 : 14].includes(k)) drumHi(t, .22);
  if (intensity > 1) { if (k % 2 === 0) noise(t, .05, .09, 'highpass', 6000, 8000, 1, musicBus); if ([0, 3, 8, 11].includes(k)) drumLow(t, .55); if (k === 0) tone('sawtooth', hz(S.root - 24), hz(S.root - 24), t, sp * 7, .13, musicBus, .02); }
}
export function playMusic(style, seed = 1) {
  if (!ctx) return; const key = style + seed; if (mode === key) return; mode = key; song = compose(style, seed); step = 0; nextT = ctx.currentTime + .12; clearInterval(timer);
  timer = setInterval(() => { if (ctx.state !== 'running') return; const sp = 60 / (song.bpm * (intensity > 1 ? 1.08 : 1)) / 4; if (nextT < ctx.currentTime - .3) nextT = ctx.currentTime + .05; while (nextT < ctx.currentTime + .22) { schedule(song, step++, nextT, sp); nextT += sp; } }, 60);
}
export const setIntensity = v => { intensity = v; };
// ---------- เสียงเอฟเฟกต์ ----------
const LIM = { petal: .045, sizzle: .05, thud: .05, shing: .05, crit: .07, slam: .08, slash: .06, sun: .06, cast: .15, shoot: .05, hit: .035, pop: .04, gem: .035, eat: .3, zap: .06, spray: .12, drone: .2 };
const FX = {
  shoot: t => { tone('sine', 760, 1650, t, .1, .13); noise(t, .12, .13, 'bandpass', 1800, 6200, 1.4); },
  sun: t => { tone('sawtooth', 1500, 260, t, .2, .1); tone('sine', 2300, 620, t, .2, .12); tone('sine', 150, 60, t, .14, .22); noise(t, .16, .13, 'highpass', 7000, 2200); },
  slam: t => { tone('sine', 165, 36, t, .42, .72); noise(t, .24, .42, 'lowpass', 1900, 110); for (let i = 0; i < 5; i++) noise(t + .07 + Math.random() * .25, .04, .11, 'bandpass', 900 + Math.random() * 1400, 500, 3); },
  slash: t => { noise(t, .15, .36, 'bandpass', 1100, 5600, 1.8); noise(t + .03, .1, .14, 'highpass', 5000, 8000); tone('sine', 3400, 2500, t + .02, .12, .035); },
  // เสียงโดนเป้า แยกตามอาวุธ
  petal: t => { tone('triangle', 620, 240, t, .08, .13); noise(t, .06, .13, 'highpass', 2600, 1400); pluck(88 + (Math.random() * 3 | 0) * 2, t, .1, true, sfxBus); },
  sizzle: t => { noise(t, .2, .16, 'highpass', 6500, 2600); tone('triangle', 900, 210, t, .12, .15); },
  thud: t => { tone('sine', 190, 55, t, .16, .34); noise(t, .09, .24, 'lowpass', 2600, 300); },
  shing: t => { for (const f of [2900, 4350, 6100]) tone('sine', f, f * .985, t, .2, .05, sfxBus, .001); noise(t, .06, .18, 'bandpass', 5200, 2600, 1.5); },
  crit: t => { tone('sine', 230, 50, t, .2, .42); noise(t, .13, .32, 'bandpass', 3200, 700); for (const f of [1760, 2640, 3960]) tone('sine', f, f, t + .01, .32, .06, sfxBus, .001); },
  // เสียงร้องสั้น ๆ ตอนปล่อยท่า สังเคราะห์จากช่องเสียง
  shout0: t => voice(t, 390, 560, .34, [820, 1350, 2900], .34),
  shout1: t => voice(t, 300, 420, .32, [720, 1220, 2700], .36),
  shout2: t => voice(t, 128, 176, .46, [620, 1020, 2300], .46),
  shout3: t => { voice(t, 440, 620, .15, [800, 1500, 3000], .3); voice(t + .17, 500, 700, .2, [800, 1500, 3000], .34); },
  cast: t => { noise(t, .42, .2, 'bandpass', 380, 5200, 2.2); tone('sine', 180, 1150, t, .36, .13); [79, 83, 86, 91].forEach((n, i) => pluck(n, t + i * .045, .22, true, sfxBus)); },
  heave: t => { noise(t, .18, .16, 'bandpass', 420, 1500, 1.2); tone('sine', 120, 260, t, .16, .12); },
  leap: t => { noise(t, .5, .28, 'bandpass', 400, 3000, 1.1); tone('sine', 160, 640, t, .45, .16); },
  finish: t => { noise(t, .35, .42, 'bandpass', 1000, 6500, 1.3); FX.shing(t); FX.shing(t + .06); tone('sine', 140, 38, t, .5, .5); for (const f of [1320, 1980, 2970, 3960]) tone('sine', f, f, t + .04, .7, .045, sfxBus, .001); },
  hit: t => { tone('triangle', 420, 160, t, .07, .13); noise(t, .05, .12, 'bandpass', 2200, 900); },
  pop: t => { const f = 380 + Math.random() * 220; tone('sine', f, f * 2.6, t, .11, .22); noise(t + .02, .12, .13, 'bandpass', 1600, 500); },
  gem: t => { const n = 84 + [0, 2, 4, 7, 9][Math.random() * 5 | 0]; tone('sine', hz(n), hz(n), t, .16, .09); },
  eat: t => { for (let i = 0; i < 2; i++) noise(t + i * .07, .05, .1, 'bandpass', 900, 600, 3); },
  hurt: t => { tone('sawtooth', 260, 110, t, .16, .16); noise(t, .1, .14, 'lowpass', 1200, 300); },
  down: t => { tone('triangle', 500, 90, t, .6, .3); },
  heal: t => { [72, 76, 79, 84, 88].forEach((n, i) => { tone('sine', hz(n), hz(n), t + i * .06, .5, .14); }); noise(t, .6, .05, 'highpass', 4000, 9000); },
  storm: t => { noise(t, 1.5, .34, 'bandpass', 300, 1500, 1.4); noise(t, 1.6, .15, 'highpass', 2500, 5000); },
  burst: t => { noise(t, .35, .26, 'bandpass', 700, 4200, 1); [67, 71, 74, 79].forEach((n, i) => pluck(n + 12, t + i * .025, .3, true, sfxBus)); },
  beam: t => { noise(t, .5, .32, 'bandpass', 5000, 500, 1); tone('sawtooth', 1200, 70, t, .5, .2); tone('sine', 90, 40, t, .5, .5); },
  quake: t => { tone('sine', 115, 27, t, .95, .85); noise(t, .8, .55, 'lowpass', 1500, 65); for (let i = 0; i < 12; i++) noise(t + .12 + Math.random() * .7, .05, .14, 'bandpass', 700 + Math.random() * 1500, 400, 3); },
  whirl: t => { for (let i = 0; i < 13; i++) { noise(t + i * .155, .17, .2 + i * .012, 'bandpass', 800 + i * 70, 3600 + i * 150, 2); } tone('sawtooth', 110, 330, t, 2, .07); noise(t, 2.1, .14, 'bandpass', 400, 1800, 1); },
  spray: t => { noise(t, .34, .2, 'highpass', 3800, 6200, .8); noise(t, .3, .09, 'bandpass', 1500, 2400, 1.2); },
  drone: t => { for (const [f, v] of [[172, .05], [176, .05], [345, .025]]) tone('sawtooth', f, f * 1.03, t, .5, v, sfxBus, .08); noise(t, .48, .05, 'bandpass', 900, 1000, 2); },
  scan: t => { tone('sine', 500, 2100, t, .9, .09); tone('triangle', 1000, 4200, t, .9, .03); noise(t, .9, .07, 'bandpass', 900, 5200, 4); [0, .14, .28].forEach(d => tone('square', 1900, 1900, t + .95 + d, .05, .035)); },
  drop: t => { [84, 88, 91].forEach((n, i) => tone('sine', hz(n), hz(n), t + i * .07, .35, .13)); noise(t, .3, .08, 'highpass', 5000, 8000); },
  item: t => { [72, 76, 79, 84, 88].forEach((n, i) => { tone('triangle', hz(n), hz(n), t + i * .06, .3, .17); tone('sine', hz(n) * 2, hz(n) * 2, t + i * .06, .2, .07); }); noise(t + .1, .5, .16, 'highpass', 2500, 7000); },
  zap: t => { noise(t, .22, .34, 'highpass', 5000, 900); tone('square', 1700, 90, t, .16, .12); },
  boom: t => { tone('sine', 130, 34, t, .5, .5); noise(t, .5, .36, 'lowpass', 2200, 140); },
  fire: t => { tone('sine', 500, 1600, t, .5, .05); noise(t + .5, .7, .28, 'lowpass', 5200, 200); for (let i = 0; i < 9; i++) noise(t + .6 + Math.random() * .7, .03, .11, 'highpass', 5000, 7000); },
  roar: t => { const o = [95, 142, 71]; o.forEach(f => tone('sawtooth', f * 1.6, f * .6, t, 1.2, .24, sfxBus, .1)); noise(t, 1.2, .34, 'bandpass', 700, 180, 1.2); },
  warn: t => { tone('square', 620, 620, t, .1, .06); tone('square', 620, 620, t + .16, .1, .06); },
  level: t => { [67, 72, 76, 79, 84].forEach((n, i) => pluck(n, t + i * .07, .5, true, sfxBus)); ching(t + .35, .05, true); },
  pick: t => { pluck(79, t, .5, true, sfxBus); pluck(86, t + .06, .5, true, sfxBus); },
  ui: t => pluck(76, t, .4, true, sfxBus),
  gong: t => { [82, 123, 197, 262, 331].forEach((f, i) => tone('sine', f, f * .992, t, 2.6 - i * .3, .3 / (1 + i * .5), sfxBus, .01)); noise(t, .3, .1, 'bandpass', 500, 200); },
  ult: t => { noise(t, 1, .35, 'bandpass', 200, 6000, 1.5); tone('sawtooth', 90, 900, t, .9, .16); FX.gong(t + .9); FX.boom(t + .9); [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => pluck(n + 12, t + .9 + i * .04, .5, true, sfxBus)); },
  win: t => { [[60, 0], [64, .14], [67, .28], [72, .42], [69, .7], [72, .84], [76, .98], [79, 1.26], [84, 1.54]].forEach(([n, d]) => { pluck(n + 12, t + d, .55, true, sfxBus); ranatS(n, t + d); }); FX.gong(t + 1.54); },
  lose: t => [67, 64, 60, 57].forEach((n, i) => pluck(n, t + i * .24, .5, false, sfxBus))
};
function voice(t, f0, f1, dur, F, v) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * .85, t); o.frequency.linearRampToValueAtTime(f1, t + dur * .35); o.frequency.linearRampToValueAtTime(f0 * .8, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .04); g.gain.setValueAtTime(v, t + dur * .55); g.gain.linearRampToValueAtTime(.0001, t + dur); g.connect(sfxBus);
  F.forEach((f, i) => { const b = ctx.createBiquadFilter(), q = ctx.createGain(); b.type = 'bandpass'; b.Q.value = 7; b.frequency.setValueAtTime(f * .7, t); b.frequency.linearRampToValueAtTime(f, t + .08); q.gain.value = [1.5, 1, .45][i]; o.connect(b).connect(q).connect(g); }); noise(t, .07, v * .3, 'bandpass', 1500, 2400, 1); o.start(t); o.stop(t + dur + .02);
}
const ranatS = (n, t) => tone('sine', hz(n), hz(n), t, .5, .16, sfxBus, .002);
// v = ความดัง, x = ตำแหน่งซ้ายขวาในสนาม
export function sfx(name, o) {
  if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime; if (t - (last[name] ?? -9) < (LIM[name] ?? .02)) return; last[name] = t; vary = Math.random() * 160 - 80; if (o && ctx.createStereoPanner) { const real = sfxBus, g = ctx.createGain(), p = ctx.createStereoPanner(); g.gain.value = o.v ?? 1; p.pan.value = Math.max(-.7, Math.min(.7, (o.x || 0) / 26)); g.connect(p).connect(real); sfxBus = g; try { FX[name]?.(t + .001); } finally { sfxBus = real; } } else FX[name]?.(t + .001); vary = 0;
}
// ใช้ตรวจระดับเสียงแบบออฟไลน์
export async function renderTest(what, secs = 6) {
  const save = ctx; ctx = new OfflineAudioContext(2, 44100 * secs, 44100); plucks.clear(); buildGraph();
  if (STY[what]) { const S = compose(what, 3), sp = 60 / S.bpm / 4; intensity = 2; for (let i = 0; i * sp < secs - .3; i++) schedule(S, i, .05 + i * sp, sp); intensity = 0; } else FX[what](.02);
  const b = await ctx.startRendering(); ctx = save; plucks.clear(); const d = b.getChannelData(0); let pk = 0, sq = 0; for (const x of d) { pk = Math.max(pk, Math.abs(x)); sq += x * x; } return { what, peak: +pk.toFixed(3), rms: +Math.sqrt(sq / d.length).toFixed(4) };
}
