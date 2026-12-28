import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
const mat = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .32, clearcoat: .7, clearcoatRoughness: .22, envMapIntensity: .75, ...o });
const mesh = (g, m) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; return x; };
// Lathe with softened corners, so everything looks moulded rather than cut.
const turned = (pts, m) => mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 96), m);
function puck(r, h, b, m) { const p = [[0, 0]]; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI / 2; p.push([r - b + Math.cos(a) * b, b + Math.sin(a) * b]); } for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; p.push([r - b + Math.cos(a) * b, h - b + Math.sin(a) * b]); } p.push([0, h]); return turned(p, m); }
export function heart(m, d = .5) {
  const s = new THREE.Shape(); s.moveTo(0, -1.05); s.bezierCurveTo(-.35, -.7, -1.25, -.15, -1.25, .5); s.bezierCurveTo(-1.25, 1.05, -.85, 1.3, -.55, 1.3); s.bezierCurveTo(-.25, 1.3, -.06, 1.1, 0, .92); s.bezierCurveTo(.06, 1.1, .25, 1.3, .55, 1.3); s.bezierCurveTo(.85, 1.3, 1.25, 1.05, 1.25, .5); s.bezierCurveTo(1.25, -.15, .35, -.7, 0, -1.05);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .24, bevelSize: .22, bevelSegments: 14, curveSegments: 40 }); g.center(); return mesh(g, m);
}
export function lipstick(C) {
  const g = new THREE.Group(); g.add(puck(.62, 1.7, .1, mat(C.case)));
  const ring = puck(.52, .8, .05, mat(C.trim, { metalness: .15, roughness: .2 })); ring.position.y = 1.66; g.add(ring);
  const p = [[0, 0], [.4, 0]]; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; p.push([Math.cos(a) * .4, .95 + Math.sin(a) * .42]); }
  const b = turned(p, mat(C.lip, { roughness: .42, clearcoat: .35 })); const v = b.geometry.attributes.position; for (let i = 0; i < v.count; i++) if (v.getY(i) > .7) v.setY(i, v.getY(i) + v.getX(i) * .75); b.geometry.computeVertexNormals(); b.position.y = 2.4; g.add(b); return g;
}
export function book(C) {
  const g = new THREE.Group(), cov = mat(C.cover); const pages = mesh(new RoundedBoxGeometry(1.9, 2.75, .5, 4, .04), mat(C.pages, { clearcoat: 0, roughness: .8 })); pages.position.x = .04; g.add(pages);
  for (const z of [-.31, .31]) { const c = mesh(new RoundedBoxGeometry(2.1, 3, .13, 6, .06), cov); c.position.z = z; g.add(c); }
  const sp = mesh(new RoundedBoxGeometry(.2, 3, .74, 6, .09), cov); sp.position.x = -1.02; g.add(sp);
  const h = heart(mat(C.mark), .02); h.scale.set(.38, .38, .3); h.position.set(.05, .1, .42); g.add(h); return g;
}
export function perfume(C) {
  const g = new THREE.Group();
  const glass = mesh(new RoundedBoxGeometry(2.3, 2.5, 1.15, 10, .3), mat(C.glass, { roughness: .12, clearcoat: 1 })); g.add(glass);
  const label = mesh(new RoundedBoxGeometry(1.35, 1.25, .1, 6, .05), mat(C.label)); label.position.set(0, -.1, .58); g.add(label);
  const h = heart(mat(C.mark), .05); h.scale.set(.34, .34, .4); h.position.set(0, -.12, .68); g.add(h);
  const neck = puck(.42, .42, .06, mat(C.neck)); neck.position.y = 1.2; g.add(neck);
  const cap = puck(.68, 1.05, .22, mat(C.cap)); cap.position.y = 1.52; g.add(cap); return g;
}
export function handbag(C) {
  const g = new THREE.Group(); const s = new THREE.Shape();
  s.moveTo(-1.15, -1); s.lineTo(1.15, -1); s.quadraticCurveTo(1.5, -1, 1.45, -.65); s.lineTo(1.2, .75); s.quadraticCurveTo(1.15, 1, .9, 1); s.lineTo(-.9, 1); s.quadraticCurveTo(-1.15, 1, -1.2, .75); s.lineTo(-1.45, -.65); s.quadraticCurveTo(-1.5, -1, -1.15, -1);
  const bg = new THREE.ExtrudeGeometry(s, { depth: .75, bevelEnabled: true, bevelThickness: .2, bevelSize: .18, bevelSegments: 12, curveSegments: 24 }); bg.center(); g.add(mesh(bg, mat(C.bag)));
  const f = new THREE.Shape(); f.moveTo(-1.2, .72); f.lineTo(1.2, .72); f.quadraticCurveTo(1.15, -.3, 0, -.42); f.quadraticCurveTo(-1.15, -.3, -1.2, .72);
  const fg = new THREE.ExtrudeGeometry(f, { depth: .08, bevelEnabled: true, bevelThickness: .07, bevelSize: .1, bevelSegments: 8, curveSegments: 40 }); const fl = mesh(fg, mat(C.flap)); fl.position.set(0, .28, .52); g.add(fl);
  const cl = heart(mat(C.mark), .08); cl.scale.set(.24, .24, .4); cl.position.set(0, -.08, .78); g.add(cl);
  const arc = new THREE.CatmullRomCurve3([[-.8, .95], [-.82, 1.6], [-.45, 2.2], [0, 2.38], [.45, 2.2], [.82, 1.6], [.8, .95]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  g.add(mesh(new THREE.TubeGeometry(arc, 80, .14, 20), mat(C.strap))); return g;
}
export function heel(C) {
  const g = new THREE.Group(); const ex = (s, d, b, m, z = 0) => { const q = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b * .8, bevelSegments: 12, curveSegments: 48 }); q.translate(0, 0, -d / 2); const x = mesh(q, m); x.position.z = z; g.add(x); };
  const u = new THREE.Shape(); u.moveTo(-1.55, .62); u.bezierCurveTo(-1.75, 1.1, -1.62, 1.5, -1.42, 1.62); u.bezierCurveTo(-1.15, 1.3, -.75, .72, -.1, .28); u.bezierCurveTo(.3, .02, .62, -.12, .95, -.18); u.bezierCurveTo(1.45, -.26, 1.98, -.42, 2.0, -.68); u.bezierCurveTo(2.0, -.84, 1.9, -.86, 1.75, -.86); u.lineTo(.85, -.85); u.bezierCurveTo(.2, -.8, -.4, -.1, -.95, .38); u.bezierCurveTo(-1.2, .55, -1.4, .6, -1.55, .62); ex(u, .5, .2, mat(C.shoe));
  const h = new THREE.Shape(); h.moveTo(-1.6, .55); h.lineTo(-.98, .3); h.bezierCurveTo(-1.15, -.2, -1.2, -.6, -1.2, -1.02); h.lineTo(-1.48, -1.02); h.bezierCurveTo(-1.5, -.4, -1.6, .1, -1.6, .55); ex(h, .22, .1, mat(C.heel));
  const s = new THREE.Shape(); s.moveTo(.45, -.92); s.lineTo(2, -.92); s.lineTo(2, -1.04); s.lineTo(.55, -1.04); ex(s, .56, .07, mat(C.sole)); 
  const k = heart(mat(C.mark), .1); k.scale.setScalar(.22); k.position.set(.95, -.02, .28); k.rotation.set(-.3, 0, -.3); g.add(k); return g;
}
// p: a = main body, b = second part, l = labels and pages, h = the heart, the one spot of colour.
export const makers = {
  perfume: (p) => perfume({ glass: p.a, label: p.l, mark: p.h, neck: p.l, cap: p.b }),
  handbag: (p) => handbag({ bag: p.b, flap: p.b, mark: p.h, strap: p.a }),
  heel: (p) => heel({ shoe: p.a, heel: p.b, sole: p.b, mark: p.h }),
  book: (p) => book({ cover: p.b, pages: p.l, mark: p.h }),
  heart: (p) => heart(mat(p.h), .5),
  // A printed photo: white card, picture on the front, a heart on the back.
  photo: (p, url, ready) => {
    const g = new THREE.Group(), c = mesh(new RoundedBoxGeometry(3.6, 4.7, .2, 3, .06), mat("#ffffff", { roughness: .6, clearcoat: .2 })); g.add(c);
    const t = new THREE.TextureLoader().load(url, ready); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(3.28, 4.1), new THREE.MeshBasicMaterial({ map: t })); f.position.set(0, .14, .104); g.add(f); return g;
  },
};
