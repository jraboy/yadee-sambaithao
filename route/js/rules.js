// กติกาเกม: ใช้ร่วมกันทั้งตัวเกมและโปรแกรมตรวจด่าน
// ด่าน: {w,h,e:{'a-b':ชนิด},b:{'a-b':ตัน},st:[{n,t,w}],p:[จุดเติมน้ำมัน],s:จุดเริ่ม,F:น้ำมัน,T:เวลา,rv:แถวแม่น้ำ}
// ชนิดถนน: 0 ปกติ 1 ขึ้นเขา 2 รถติด 3 ฝนตก 4 ถนนปิด 5 เดินรถทางเดียว (o บอกต้นทาง) 6 ทางด่วน
export const FUEL = [1, 2, 1, 1, 1, 1, 1], TIME = [1, 2, 3, 1, 1, 1, 0], RAIN = 15, PUMP = 4, PASS = 90;
export const key = (a, b) => a < b ? a + '-' + b : b + '-' + a;
export const near = (L, a, b) => { const d = Math.abs(a - b); return d === L.w || (d === 1 && (a / L.w | 0) === (b / L.w | 0)); };
// เดินตามเส้นทาง แล้วคืนค่าทั้งหมดที่หน้าจอต้องใช้
// it: {tarp, fuel, cut} ตัวช่วยที่ใช้ในด่านนี้  pk: {bad, block} ผลการจัดของ
export function walk(L, path, it = {}, pk = {}) {
  let fuel = L.F + (it.fuel ? 3 : 0), time = pk.block ? 2 : 0, q = 100 - (pk.bad ? 15 : 0), load = 0, next = 0, cut = it.cut ? 1 : 0, err = '', low = -1; const used = new Set(), at = [];
  const visit = (n, i) => { const k = L.st.findIndex(s => s.n === n); if (k === next) { if (L.st[k].t === 'farm') load += L.st[k].w; next++; } else if (k > next) err ||= 'order'; if (L.p.includes(n) && !used.has(n)) { used.add(n); fuel += PUMP; } at[i] = { fuel, time, q, load, next }; };
  visit(path[0], 0);
  for (let i = 1; i < path.length; i++) {
    const k = key(path[i - 1], path[i]), t = L.e[k]; if (t == null) { err ||= 'road'; break; }
    if (t === 5 && L.o[k] !== path[i - 1]) err ||= 'oneway'; if (t === 4) { if (cut) cut--; else err ||= 'closed'; } if (L.b[k] && load > L.b[k]) err ||= 'bridge';
    fuel -= FUEL[t]; time += TIME[t]; if (t === 3 && load && !it.tarp) q -= RAIN; if (fuel < 0 && low < 0) low = i; visit(path[i], i);
  }
  const done = next === L.st.length && !err; return { fuel, time, q: Math.max(0, q), load, next, err, low, at, done, ok: done && low < 0, stars: done && low < 0 ? 1 + (time <= L.T) + (q >= PASS) : 0 };
}

// ---------- จัดของขึ้นรถ ----------
export const turn = c => { const m = c.map(([x, y]) => [-y, x]), a = Math.min(...m.map(p => p[0])), b = Math.min(...m.map(p => p[1])); return m.map(([x, y]) => [x - a, y - b]); };
export const shape = (p, r) => { let c = p.c; for (let i = 0; i < r; i++) c = turn(c); return c; };
// วางครบหรือไม่ สมดุลซ้ายขวาหรือไม่ และของที่ส่งก่อนอยู่ท้ายรถหรือไม่ (แถวมาก = ท้ายรถ)
export function packed(P, pos) {
  const g = Array.from({ length: P.l }, () => Array(4).fill(-1)); let l = 0, r = 0, n = 0, m = 0;
  P.p.forEach((p, i) => { const a = pos[i]; if (!a) return; n++; for (const [x, y] of shape(p, a.r)) { g[y + a.y][x + a.x] = i; if (x + a.x < 2) l += p.k; else r += p.k; m += p.k * (y + a.y - (P.l - 1) / 2); } });
  let block = 0; if (P.o) for (let x = 0; x < 4; x++) { let late = 0; for (let y = P.l - 1; y >= 0; y--) { const i = g[y][x]; if (i < 0) continue; if (!P.p[i].a) late = 1; else if (late) block = 1; } }
  return { all: n === P.p.length, l, r, m, side: Math.abs(l - r) > P.d, tip: P.e != null && Math.abs(m) > P.e, bad: Math.abs(l - r) > P.d || P.e != null && Math.abs(m) > P.e, block: !!block };
}
export const fits = (P, pos, i, a) => { const o = new Set(); P.p.forEach((p, j) => { if (j !== i && pos[j]) for (const [x, y] of shape(p, pos[j].r)) o.add((x + pos[j].x) + ',' + (y + pos[j].y)); }); return shape(P.p[i], a.r).every(([x, y]) => { x += a.x; y += a.y; return x >= 0 && y >= 0 && x < 4 && y < P.l && !o.has(x + ',' + y); }); };
