// บันทึกผลลงฐานข้อมูลกลางบน Apps Script ถ้าเน็ตขัดข้อง เกมเล่นต่อได้และส่งซ้ำภายหลัง
const API = 'https://script.google.com/macros/s/AKfycbxCG57Dre0JC7sz5M-sNjV6X6hCsD1Hb5AkS4p3p90msCW-XnMQagH3peR5XKsTYD7Z/exec', PEND = 'yadi-route-runs';
const post = async (o, ms, last) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await (await fetch(API, { method: 'POST', credentials: 'omit', body: JSON.stringify(o), signal: c.signal, keepalive: !!last })).json(); if (!r.ok) throw Error('db'); return r; } finally { clearTimeout(t); } };
const get = () => { try { const a = JSON.parse(localStorage.getItem(PEND)); return Array.isArray(a) ? a : []; } catch { return []; } }, put = a => { try { localStorage.setItem(PEND, JSON.stringify(a.slice(-200))); } catch { } };
let who = null, data = null, dirty = 0, busy = 0, timer = 0, tries = 0;
export const load = (p, ms) => post({ fn: 'load', name: p.name, unit: p.unit || '' }, ms).then(r => r.save);
// รวมผลจากฐานข้อมูลกับผลในเครื่อง ดาวที่ได้แล้วไม่ลดลง
export function merge(a, b) { if (!b) return a; const r = { ...((b.t || 0) > (a.t || 0) ? b : a) }; r.stars = { ...a.stars }; for (const k in b.stars) r.stars[k] = Math.max(r.stars[k] || 0, b.stars[k]); for (const k of ['seen', 'quiz', 'cut']) r[k] = { ...a[k], ...b[k] }; r.facts = [...new Set([...a.facts, ...b.facts])]; return r; }
export function queue(p, save) { if (who && who !== p && dirty) flush(); who = p; data = save; dirty = 1; clearTimeout(timer); timer = setTimeout(flush, 2500); }
export function ran(p, o) { put([...get(), { id: p.id, at: Date.now(), ...o }]); }
export async function flush(last) {
  if (!who || !dirty || busy && last !== true) return; busy = 1; dirty = 0; clearTimeout(timer); const p = who, mine = get().filter(x => x.id === p.id).slice(0, 50), sent = new Set(mine.map(x => x.at));
  const o = { fn: 'save', name: p.name, unit: p.unit || '', save: data, runs: mine }; put(get().filter(x => !(x.id === p.id && sent.has(x.at))));
  try { await post(o, 25000, last === true); tries = 0; } catch (e) { put([...mine, ...get()]); dirty = 1; tries++; } busy = 0; if (dirty) { clearTimeout(timer); timer = setTimeout(flush, Math.min(120000, 4000 * 2 ** tries)); }
}
addEventListener('online', () => flush()); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(true); });
