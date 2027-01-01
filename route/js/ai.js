// ระบบ AI ในเกม: คำนวณจากสถานะจริงของผู้เล่น ณ ขณะนั้น
import { walk, key, shape, packed, FUEL, TIME, PUMP, RAIN, PASS } from './rules.js';
export const KM = 5; // ระยะทางต่อหนึ่งช่วงถนน (กิโลเมตร)

// ค้นหาเส้นทางต่อจากปลายเส้นที่ลากไว้ ถ้าไปต่อไม่ได้จะถอยกลับทีละแยก
export function aiRoute(L, path, it, pk, budget = 420) {
  const N = L.w * L.h, A = Array.from({ length: N }, () => []); for (const k in L.e) { const [a, b] = k.split('-').map(Number), t = L.e[k], w = L.b[k] || 99; if (t !== 5 || L.o[k] === a) A[a].push([b, t, w]); if (t !== 5 || L.o[k] === b) A[b].push([a, t, w]); }
  const bfs = z => { const d = Array(N).fill(99), q = [z]; d[z] = 0; for (const n of q) for (const [m, t] of A[n]) if (d[m] === 99 && (t !== 4 || it.cut)) { d[m] = d[n] + 1; q.push(m); } return d; }, D = L.st.map(s => bfs(s.n)), rest = []; for (let i = L.st.length - 1, r = 0; i >= 0; i--) { rest[i] = r; if (i) r += D[i][L.st[i - 1].n]; }
  const St = new Map(L.st.map((s, i) => [s.n, i])), P = new Set(L.p); let seen = 0, count = 0; const samples = [];
  const search = (base, end) => {
    const w = walk(L, base, it, pk); if (w.err || w.low > 0) return null; const vis = new Uint8Array(N); base.forEach(n => vis[n] = 1); const cur = base.slice(); let best = null, closed = base.slice(1).filter((m, i) => L.e[key(base[i], m)] === 4).length;
    (function go(n, f, t, q, load, nx, pu, cut) {
      if (++seen % 512 === 0 && performance.now() > end || best?.stop) return void (best && (best.stop = performance.now() > end)); if (performance.now() > end && seen % 64 === 0) return;
      if (nx === L.st.length) { count++; if (samples.length < 14) samples.push(cur.slice()); const s = 1 + (t <= L.T) + (q >= PASS), v = s * 1e4 - t * 20 - cur.length * 4 + f; if (!best || v > best.v) best = { v, path: cur.slice() }; return; }
      if (f + pu < D[nx][n] + rest[nx]) return; if (best && best.v >= 3e4 && t + 0 > L.T) return;
      for (const [m, ty, lim] of A[n].slice().sort((a, b) => D[nx][a[0]] + TIME[a[1]] - D[nx][b[0]] - TIME[b[1]])) { if (vis[m] || load > lim || ty === 4 && !cut) continue; const k = St.get(m); if (k > nx) continue; let g = f - FUEL[ty], p2 = pu; if (g < 0) continue; if (P.has(m)) { g += PUMP; p2 -= PUMP; } vis[m] = 1; cur.push(m); const hit = k === nx; go(m, g, t + TIME[ty], ty === 3 && load && !it.tarp ? q - RAIN : q, hit && L.st[k].t === 'farm' ? load + L.st[k].w : load, hit ? nx + 1 : nx, p2, ty === 4 ? cut - 1 : cut); vis[m] = 0; cur.pop(); }
    })(base[base.length - 1], w.fuel, w.time, w.q, w.load, w.next, L.p.filter(p => !base.includes(p)).length * PUMP, (it.cut ? 1 : 0) - closed); return best;
  };
  const t0 = performance.now(); let same = 0; while (same < path.length && path[same] === L.sol[same]) same++;
  let best = search(path, t0 + budget), back = 0; for (let n = path.length - 1; n >= 1 && !best && performance.now() < t0 + budget * 2.2; n--) { best = search(path.slice(0, n), performance.now() + budget / 3); if (best) back = path.length - n; }
  // เส้นทางอ้างอิงที่พิสูจน์แล้ว ใช้เมื่อดีกว่าผลค้นหา หรือเมื่อค้นไม่ทันเวลา
  const score = p => { const w = walk(L, p, it, pk); return w.ok ? w.stars * 1e4 - w.time * 20 - p.length * 4 + w.fuel : -1; }; if (!best || score(L.sol) > score(best.path) && (same === path.length || walk(L, best.path, it, pk).stars < walk(L, L.sol, it, pk).stars)) { best = { path: L.sol.slice() }; back = path.length - Math.max(1, same); }
  samples.push(L.sol); return { path: best.path, back: Math.max(0, back), seen, count: Math.max(1, count), samples, km: (best.path.length - 1) * KM, r: walk(L, best.path, it, pk) };
}

// วิเคราะห์การจัดของ: หาตำแหน่งของห่อที่เหลือโดยขยับของเดิมให้น้อยที่สุด
export function aiPack(P, pos, rot) {
  const now = packed(P, pos), N = P.p.length; let seen = 0;
  const good = a => { const r = packed(P, a); return r.all && !r.bad && !r.block; };
  const solve = keep => { // keep = ห่อที่ไม่ขยับ
    const g = Array.from({ length: P.l }, () => Array(4).fill(-1)), a = Array(N).fill(null), left = []; P.p.forEach((p, i) => { if (keep.includes(i)) { a[i] = pos[i]; for (const [x, y] of shape(p, pos[i].r)) g[y + pos[i].y][x + pos[i].x] = i; } else left.push(i); }); let out = null, c = 0;
    const V = P.p.map(p => { const s = new Set(), o = []; for (let r = 0; r < 4; r++) { const q = shape(p, r), k = q.map(String).sort().join(); if (!s.has(k)) { s.add(k); o.push([r, q]); } } return o; });
    (function go() { if (out || c++ > 60000) return; let x = -1, y = 0; for (; y < P.l; y++) { x = g[y].indexOf(-1); if (x >= 0) break; } if (x < 0) { if (good(a)) out = a.map(q => ({ ...q })); return; }
      for (const i of left) { if (a[i]) continue; for (const [r, q] of V[i]) { const top = Math.min(...q.filter(p => p[1] === 0).map(p => p[0])), ox = x - top; if (!q.every(([u, v]) => u + ox >= 0 && u + ox < 4 && v + y < P.l && g[v + y][u + ox] < 0)) continue; q.forEach(([u, v]) => g[v + y][u + ox] = i); a[i] = { x: ox, y, r }; go(); if (out) return; a[i] = null; q.forEach(([u, v]) => g[v + y][u + ox] = -1); } } })(); seen += c; return out; };
  const on = pos.map((p, i) => p ? i : -1).filter(i => i >= 0); let best = solve(on), keep = on;
  for (let k = 0; !best && k < on.length; k++) { keep = on.filter((_, j) => j !== k); best = solve(keep); } if (!best) { best = P.sol.map(a => ({ ...a })); keep = on.filter(i => ['x', 'y', 'r'].every(k => pos[i][k] === best[i][k])); }
  const moved = on.filter(i => !keep.includes(i)).length, note = []; const d = now.l - now.r;
  if (!on.length) note.push('กระบะยังว่าง ควรเริ่มวางห่อใหญ่ก่อน'); else { if (now.side) note.push(`ด้าน${d > 0 ? 'ซ้าย' : 'ขวา'}หนักกว่า ${Math.abs(d)} หน่วย`); else note.push('น้ำหนักซ้ายขวาอยู่ในเกณฑ์'); if (now.tip) note.push(`${now.m > 0 ? 'ท้ายรถ' : 'หน้ารถ'}หนักเกินไป`); if (now.block) note.push('มีห่อ "หลัง" ขวางห่อ "ก่อน"'); if (moved) note.push(`ต้องย้ายของเดิม ${moved} ห่อจึงจะวางได้ครบ`); }
  return { a: best, moved, note, seen: Math.max(seen, 1), r: packed(P, best) };
}
