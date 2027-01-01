// รวมชิ้นส่วนหลายชิ้นเป็นเมชเดียว (จากเกมผู้พิทักษ์ไร่ใบยา)
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const M4 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), V = new T.Vector3(), SC = new T.Vector3();
export class Builder {
  constructor() { this.parts = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const s = o.s ?? 1; Array.isArray(s) ? SC.set(...s) : SC.setScalar(s); M4.compose(V.set(x, y, z), Q.setFromEuler(EU.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), SC); g.applyMatrix4(M4);
    const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new T.Color(color); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); this.parts.push(g); return this;
  }
  box(w, h, d, c, x, y, z, o) { return this.add(new T.BoxGeometry(w, h, d), c, x, y + h / 2, z, o); }
  cyl(r0, r1, h, c, x, y, z, seg = 8, o) { return this.add(new T.CylinderGeometry(r0, r1, h, seg), c, x, y + h / 2, z, o); }
  cone(r, h, c, x, y, z, seg = 8, o) { return this.cyl(0, r, h, c, x, y, z, seg, o); }
  sph(r, c, x, y, z, o = {}) { return this.add(new T.SphereGeometry(r, o.seg || 10, o.seg2 || 8), c, x, y, z, o); }
  mesh(mat) { const m = new T.Mesh(mergeGeometries(this.parts), mat); m.castShadow = true; return m; }
}
export const matStd = (o = {}) => new T.MeshStandardMaterial({vertexColors: true, roughness: .75, ...o});
