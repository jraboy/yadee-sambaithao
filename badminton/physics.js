// ฟิสิกส์ลูกขนไก่: แรงต้านอากาศแบบกำลังสอง ความเร็วปลาย 6.8 ม./วินาที (หน่วยเมตร วินาที)
export const NET = 1.55, HALF_L = 6.7, HALF_W = 2.59, DT = 1 / 120;
const G = 9.81, K = G / (6.8 * 6.8);

// ยิงในระนาบตั้ง: คืนระยะราบตอนตกพื้น และความสูงตอนข้ามเน็ต
function shoot(h, v, th, dNet) {
  let x = 0, y = h, vx = v * Math.cos(th), vy = v * Math.sin(th), yn = null, n = 0;
  while (y > 0 && n++ < 900) {
    const s = Math.hypot(vx, vy), px = x, py = y;
    vx -= K * s * vx * DT; vy -= (G + K * s * vy) * DT; x += vx * DT; y += vy * DT;
    if (yn === null && x >= dNet) yn = py + (y - py) * (dNet - px) / (x - px || 1);
  }
  return {x, yn: yn === null ? -1 : yn};
}
function speedFor(h, th, R) { let a = 1, b = 160; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; shoot(h, m, th, 1e9).x < R ? a = m : b = m; } return (a + b) / 2; }
function angleFor(h, v, R) { let a = -1.2, b = .35; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; shoot(h, v, m, 1e9).x < R ? a = m : b = m; } return (a + b) / 2; }

// o: {theta: มุมเริ่มต้น (องศา)} หรือ {speed: ม./วินาที}, margin: ระยะเหนือเน็ต, net: ตั้งใจให้ติดเน็ต
export function makePath(p, tx, tz, o) {
  const dx = tx - p.x, dz = tz - p.z, R = Math.hypot(dx, dz), ux = dx / R, uz = dz / R;
  const dNet = Math.abs(p.z) < .02 ? 1e9 : Math.abs(p.z / uz), h = Math.max(.15, p.y);
  let th, v, want = NET + (o.margin ?? .2);
  if (o.speed) {
    v = o.speed; th = angleFor(h, v, R);
    if (shoot(h, v, th, 1e9).x < R * .9) { th = .3; v = speedFor(h, th, R); }
    if (!o.net) for (let i = 0; i < 40 && shoot(h, v, th, dNet).yn < want; i++) th += .01;
  } else {
    let best = null;
    for (let d = o.theta; d <= 82; d += 2) {
      th = d * Math.PI / 180; v = speedFor(h, th, R); const s = shoot(h, v, th, dNet);
      if (o.net || s.yn >= want) { best = 1; break; }
    }
    if (!best) { th = 1.2; v = speedFor(h, th, R); }
  }
  if (o.net) { for (let i = 0; i < 60 && shoot(h, v, th, dNet).yn > NET - .12; i++) th -= .015; }
  // สร้างเส้นทางจริง
  const pts = [[p.x, h, p.z]]; let x = 0, y = h, vx = v * Math.cos(th), vy = v * Math.sin(th), netY = null, netT = null, hitNet = false, n = 0;
  while (y > .04 && n++ < 1200) {
    const s = Math.hypot(vx, vy);
    vx -= K * s * vx * DT; vy -= (G + K * s * vy) * DT;
    const nx = x + vx * DT, ny = y + vy * DT;
    if (netY === null && nx >= dNet) { netY = y; netT = pts.length; const wx = p.x + ux * dNet; if (ny < NET && Math.abs(wx) < 3.05) { hitNet = true; vx = -vx * .06; vy *= .15; x = dNet - .06; y = ny; pts.push([p.x + ux * x, y, p.z + uz * x]); continue; } }
    x = nx; y = ny; pts.push([p.x + ux * x, Math.max(.04, y), p.z + uz * x]);
  }
  const e = pts[pts.length - 1];
  return {pts, T: (pts.length - 1) * DT, netY, hitNet, end: {x: e[0], z: e[2]}, kmh: v * 3.6,
    out: !hitNet && (Math.abs(e[0]) > HALF_W + .05 || Math.abs(e[2]) > HALF_L + .05)};
}
export function at(path, t, o = {}) {
  const f = Math.max(0, Math.min(path.pts.length - 1, t / DT)), i = Math.min(path.pts.length - 2, Math.floor(f)), k = f - i, a = path.pts[i], b = path.pts[i + 1];
  o.x = a[0] + (b[0] - a[0]) * k; o.y = a[1] + (b[1] - a[1]) * k; o.z = a[2] + (b[2] - a[2]) * k;
  o.dx = b[0] - a[0]; o.dy = b[1] - a[1]; o.dz = b[2] - a[2]; return o;
}
// จุดตีที่ดีที่สุดของฝั่งรับ (side = +1 ฝั่งผู้เล่น, -1 ฝั่งคู่แข่ง)
export function hitPoint(path, side) {
  if (path.hitNet) return null;
  const P = path.pts; let low = null;
  for (let i = 1; i < P.length; i++) {
    const [x, y, z] = P[i]; if (z * side < .3) continue;
    const down = y < P[i - 1][1];
    if (down && P[i - 1][1] > 2.35 && y <= 2.35) return {x, y, z, t: i * DT, high: true};
    if (!low && down && y <= (path.kmh > 150 ? .6 : 1.05)) { low = {x, y, z, t: i * DT, high: false}; break; }
  }
  return low;
}

// ลูกโค้ง: ผลักเส้นทางออกข้างแล้ววกกลับจุดตกเดิม
export function bendPath(path, a) { if (path.hitNet) return path; const n = path.pts.length - 1; path.pts.forEach((p, i) => { p[0] += a * Math.sin(Math.PI * i / n) * Math.sin(Math.PI * Math.min(1, i / n * 1.15)); }); return path; }
