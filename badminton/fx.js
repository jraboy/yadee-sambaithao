// เอฟเฟกต์ประกายไฟ คลื่นกระแทก และท่าไม้ตายประจำตัว
import * as T from 'three';
// t ชนิดลูก (S ตบ F ดาด H หยอด D โด่ง), bend ระยะโค้ง, slow ทำให้คู่แข่งช้าลง (วินาที), hide ลูกหายกลางทาง, decoy วงหลอก, heal หายเหนื่อย
export const SP = {
  yadi: {n: 'พายุกลีบดอกไม้', d: 'ตบพร้อมกลีบดอก ลูกโค้งหลอกทิศ', t: 'S', kmh: 250, bend: 1.3, c: '#ff8fb8'},
  virginia: {n: 'ตะวันผ่าคอร์ต', d: 'ตบสุดแรงดั่งลำแสงแดด', t: 'S', kmh: 350, c: '#ffc93c'},
  burley: {n: 'แผ่นดินไหว', d: 'ตบกระแทกจนคู่แข่งก้าวช้าลง', t: 'S', kmh: 270, slow: 1.8, c: '#ff8a3c'},
  turkish: {n: 'วายุหมุน', d: 'ลูกดาดเร็วจี๋ เลี้ยวกลางอากาศ', t: 'F', fast: 1.35, bend: 1.1, c: '#3fe0c0'},
  ally: {n: 'รากรัดสนาม', d: 'หยอดชิดเน็ต คู่แข่งก้าวช้า ตัวเองหายเหนื่อย', t: 'H', slow: 1.6, heal: 1, c: '#7ee04a'},
  wf: {n: 'ปีกพรางตา', d: 'ลูกโด่งหายวับกลางทาง', t: 'D', hide: 1, c: '#dfe6ff'},
  aphid: {n: 'หยอดหนึบ', d: 'หยอดเลียดเน็ตพร้อมวงหลอก', t: 'H', decoy: 1, c: '#c6f25a'},
  horn: {n: 'เขาทะลวงไร่', d: 'ตบตรงดิ่งเหมือนเขาแหลม', t: 'S', kmh: 330, c: '#ff5a4a'},
  wfking: {n: 'พายุปีกลวง', d: 'ตบโค้งที่หายวับได้', t: 'S', kmh: 260, hide: 1, bend: 1.2, c: '#b48cff'},
  aphidking: {n: 'มนตร์ลวงทิศ', d: 'โด่งโค้งพร้อมวงหลอก', t: 'D', decoy: 1, bend: 1.5, c: '#ff6fc8'},
  hornking: {n: 'ราชันถล่มไร่', d: 'ตบหนักที่สุด พื้นสะเทือนจนก้าวช้า', t: 'S', kmh: 360, slow: 1.1, c: '#ff4030'}};
const N = 420, R = (a, b) => a + Math.random() * (b - a);
export function makeFx(sc, calm) {
  const g = new T.BufferGeometry(), P = new Float32Array(N * 3), C = new Float32Array(N * 3), S = new Float32Array(N), A = new Float32Array(N), K = new Float32Array(N), L = Array.from({length: N}, () => ({l: 0, m: 1, v: [0, 0, 0], g: 0, s: 0, d: 0})); let nx = 0, col = new T.Color();
  for (const [n, a, k] of [['position', P, 3], ['color', C, 3], ['size', S, 1], ['alpha', A, 1], ['kind', K, 1]]) g.setAttribute(n, new T.BufferAttribute(a, k));
  const m = new T.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {H: {value: 400}}, vertexShader: 'attribute vec3 color;attribute float size;attribute float alpha;attribute float kind;varying vec3 c;varying float a;varying float k;uniform float H;void main(){c=color;a=alpha;k=kind;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(160.,size*H/max(.3,-p.z));gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 c;varying float a;varying float k;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p),f;if(k>1.5){vec2 q=vec2(p.x*.8+p.y*.6,p.y*.8-p.x*.6);f=1.-smoothstep(.75,1.,length(q*vec2(1.9,1.)));}else if(k>.5){f=clamp(.12/(abs(p.x*p.y)*9.+.1)-.1,0.,1.)*(1.-smoothstep(.5,1.,r));f+=1.-smoothstep(0.,.35,r);}else f=pow(max(0.,1.-r),1.6);if(f*a<.02)discard;gl_FragColor=vec4(mix(c,vec3(1.),k>.5&&k<1.5?max(0.,1.-r*2.2):0.),min(1.,f)*a);}'});
  const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; sc.add(pts);
  const waves = Array.from({length: 8}, () => { const w = new T.Mesh(new T.RingGeometry(.78, 1, 48), new T.MeshBasicMaterial({transparent: true, depthWrite: false, side: T.DoubleSide})); w.visible = false; w.renderOrder = 4; sc.add(w); return {w, t: 1, d: 1, r: 1, flat: false}; }); let wi = 0;
  const F = {shake: 0, H: m.uniforms.H,
    p(x, y, z, vx, vy, vz, c, s, l, k = 0, gr = 3) { const i = nx = (nx + 1) % N, q = L[i]; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; col.set(c); C[i * 3] = col.r; C[i * 3 + 1] = col.g; C[i * 3 + 2] = col.b; S[i] = q.s = s; A[i] = 1; K[i] = k; q.l = q.m = l; q.v[0] = vx; q.v[1] = vy; q.v[2] = vz; q.g = gr; },
    burst(x, y, z, c, n, sp, s = .2, k = 1, gr = 4, l = .5) { if (calm) n = n / 3 | 0; for (let i = 0; i < n; i++) { const a = R(0, 6.28), b = Math.acos(R(-1, 1)), v = sp * R(.35, 1); F.p(x, y, z, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v, i % 3 ? c : '#ffffff', s * R(.5, 1.2), l * R(.6, 1.2), k, gr); } },
    wave(x, y, z, c, r, d = .4, flat = false) { const q = waves[wi = (wi + 1) % 8]; q.t = 0; q.d = d; q.r = r; q.flat = flat; q.w.material.color.set(c); q.w.position.set(x, y, z); q.w.visible = true; },
    hit(b, q, c, pw) { if (q === 0) { F.burst(b.x, b.y, b.z, c, 30, 5.5, .24); F.wave(b.x, b.y, b.z, c, .9 + pw * .6, .32); } else F.burst(b.x, b.y, b.z, q === 1 ? '#fff3c0' : '#dfe6ea', q === 1 ? 10 : 4, 3, .14); if (pw > .9) F.shake = Math.max(F.shake, q === 0 ? .1 : .05); },
    special(x, z, c, id) { F.wave(x, .04, z, c, 3.4, .7, true); F.wave(x, .04, z, '#ffffff', 2.2, .5, true); const pet = /yadi|ally|virginia|burley|turkish/.test(id); for (let i = 0; i < (calm ? 12 : 54); i++) { const a = R(0, 6.28), r = R(.3, 1.2); F.p(x + Math.cos(a) * r, R(0, .6), z + Math.sin(a) * r, -Math.sin(a) * 2.2, R(1.5, 4.5), Math.cos(a) * 2.2, i % 4 ? c : '#ffffff', R(.14, .34), R(.6, 1.1), pet ? 2 : 1, -.4); } F.shake = Math.max(F.shake, .12); },
    tail(b, c, n) { for (let i = 0; i < n; i++) F.p(b.x + R(-.08, .08), b.y + R(-.08, .08), b.z + R(-.08, .08), R(-.5, .5), R(-.3, .6), R(-.5, .5), i % 2 ? c : '#ffffff', R(.14, .28), R(.25, .5), 1, 0); },
    land(x, z, c) { F.burst(x, .1, z, c, 14, 2.6, .18, 0, 2, .5); F.wave(x, .03, z, c, 1, .45, true); },
    confetti(x, z) { for (let i = 0; i < (calm ? 14 : 60); i++) F.p(x + R(-1.6, 1.6), R(2.6, 4), z + R(-1, 1), R(-.8, .8), R(-.5, 1), R(-.8, .8), ['#ff8fb8', '#ffc93c', '#8be28f', '#7fd0f5', '#ffffff'][i % 5], R(.1, .2), R(1.2, 2.2), 2, 1.6); },
    update(dt, cam) { for (let i = 0; i < N; i++) { const q = L[i]; if (q.l <= 0) { if (A[i]) A[i] = 0; continue; } q.l -= dt; const u = Math.max(0, q.l / q.m); q.v[1] -= q.g * dt; for (let k = 0; k < 3; k++) { P[i * 3 + k] += q.v[k] * dt; q.v[k] *= 1 - dt * 1.6; } A[i] = Math.min(1, u * 1.8); S[i] = q.s * (.35 + u * .65); } for (const n of ['position', 'color', 'size', 'alpha', 'kind']) g.attributes[n].needsUpdate = true;
      for (const q of waves) { if (q.t >= 1) { q.w.visible = false; continue; } q.t += dt / q.d; const e = 1 - (1 - Math.min(1, q.t)) ** 3; q.w.scale.setScalar(.1 + q.r * e); q.w.material.opacity = Math.max(0, 1 - q.t) * .85; if (q.flat) q.w.rotation.set(-Math.PI / 2, 0, 0); else q.w.quaternion.copy(cam.quaternion); }
      if (F.shake > .002) { if (!calm) { cam.position.x += R(-1, 1) * F.shake; cam.position.y += R(-1, 1) * F.shake * .7; } F.shake *= Math.exp(-dt * 8); } else F.shake = 0; },
    clear() { L.forEach(q => q.l = 0); waves.forEach(q => { q.t = 1; q.w.visible = false; }); F.shake = 0; }};
  return F;
}
