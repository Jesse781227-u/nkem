// The toy box: real objects she can grab, spin, flick and throw. Bundled into public/toys.js.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import * as C from "cannon-es";
import { makers } from "./objects.js";

// ---- soft clicks and pops, made on the fly
let ac, lastHit = 0;
const audio = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== "running") ac.resume(); } catch {} return ac?.state === "running" ? ac : null; };
export function sound(kind, vol = 1) {
  const a = audio(); if (!a || document.hidden) return; const t = a.currentTime, g = a.createGain(); g.connect(a.destination);
  const o = a.createOscillator(), [f0, f1, len, v] = { click: [900, 420, .05, .11], pop: [280, 760, .09, .16], knock: [210 + Math.random() * 90, 90, .09, .2] }[kind];
  o.type = kind === "click" ? "triangle" : "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * vol, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + len + .05); o.connect(g); o.start(t); o.stop(t + len + .08);
}

const box = (x, y, z) => new C.Box(new C.Vec3(x / 2, y / 2, z / 2));
const SHAPES = {
  perfume: [[box(2.3, 2.5, 1.15), 0, 0, 0], [box(1.2, 1.3, 1.2), 0, 1.9, 0]],
  handbag: [[box(2.95, 2.35, 1.3), 0, 0, 0], [box(1.7, .3, .3), 0, 2.2, 0], [box(.3, 1.2, .3), -.8, 1.6, 0], [box(.3, 1.2, .3), .8, 1.6, 0]],
  heel: [[box(1.2, .6, .9), 1.35, -.6, 0], [box(1.5, .7, .9), .2, .05, 0], [box(.8, 1.1, .9), -1.25, .85, 0], [box(.45, 1.5, .5), -1.32, -.3, 0]],
  heart: [[new C.Sphere(.72), -.62, .42, 0], [new C.Sphere(.72), .62, .42, 0], [box(1.7, 1.2, .95), 0, .1, 0], [new C.Sphere(.42), 0, -.75, 0]],
  book: [[box(2.15, 3, .8), 0, 0, 0]],
  photo: [[box(3.6, 4.7, .3), 0, 0, 0]],
};

export function toys(host, { items = ["heart", "handbag", "perfume", "book", "heel"], units = 8.2, palette, shade = "#000" } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const cv = r.domElement; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "A perfume bottle, handbag, heels, book and heart you can throw around"); host.append(cv);
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .5; pm.dispose();
  const cam = new THREE.PerspectiveCamera(14, 1, 1, 200), sun = new THREE.DirectionalLight("#fff", 2.1);
  sun.position.set(-5, 14, 9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 6; scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 60), new THREE.ShadowMaterial({ color: shade, opacity: .16 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const world = new C.World({ gravity: new C.Vec3(0, -24, 0) }); world.allowSleep = true; world.solver.iterations = 14; world.defaultContactMaterial.friction = .35; world.defaultContactMaterial.restitution = .38;
  const wall = (x, y, z, rx, ry) => { const b = new C.Body({ type: C.Body.STATIC, shape: new C.Plane() }); b.position.set(x, y, z); b.quaternion.setFromEuler(rx, ry, 0); world.addBody(b); return b; };
  wall(0, 0, 0, -Math.PI / 2, 0); wall(0, 0, -1.7, 0, 0); wall(0, 0, 1.7, 0, Math.PI);
  const left = wall(-5, 0, 0, 0, Math.PI / 2), right = wall(5, 0, 0, 0, -Math.PI / 2), roof = wall(0, 60, 0, Math.PI / 2, 0);
  let W = 1, H = 1, ww = units, wh = units;
  function size() {
    W = host.clientWidth; H = host.clientHeight; if (!W || !H) return; r.setSize(W, H); cv.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;-webkit-user-select:none;user-select:none";
    ww = Math.min(units * Math.max(1, W / 480), 17); wh = ww * H / W; const d = wh / 2 / Math.tan(7 * Math.PI / 180); cam.aspect = W / H; cam.position.set(0, wh / 2 + d * .13, d * .991); cam.lookAt(0, wh / 2 - .42, 0); cam.updateProjectionMatrix();
    left.position.x = -ww / 2 + .55; right.position.x = ww / 2 - .55; const e = Math.max(ww, wh) * .7; Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, far: 60 }); sun.shadow.camera.updateProjectionMatrix(); sun.target.position.set(0, wh / 3, 0); world.bodies.forEach((b) => b.wakeUp()); dirty = true;
  }
  const things = [];
  // "photo:/photos/1.jpg" is a print. Prints fall last, stay in front so nothing hides her, face forward, and right themselves.
  function add(item, i) {
    const [kind, url] = item.split(":"), photo = kind === "photo", m = makers[kind](palette, url, () => { dirty = true; }), k = .82; m.scale.setScalar(k); scene.add(m);
    const b = new C.Body({ mass: 1.4, linearDamping: .04, angularDamping: .22 }); for (const [s, x, y, z] of SHAPES[kind]) { let q = s; if (s instanceof C.Box) q = new C.Box(s.halfExtents.scale(k)); else q = new C.Sphere(s.radius * k); b.addShape(q, new C.Vec3(x * k, y * k, z * k)); }
    b.allowSleep = true; b.sleepSpeedLimit = .25; b.sleepTimeLimit = .6;
    b.position.set((i % 2 ? 1 : -1) * ww * .2 + (Math.random() - .5), wh + 2 + i * 2.7, (Math.random() - .5) * .8); b.quaternion.setFromEuler(Math.random() * .8, Math.random() * 1.2 - .6, Math.random() * 1.6 - .8); b.angularVelocity.set(Math.random() * 3, Math.random() * 3, Math.random() * 4 - 2);
    if (photo) { b.position.set((Math.random() - .5) * ww * .3, wh + 2 + i * 2.7, 1.5); b.quaternion.setFromEuler(0, 0, Math.random() * .5 - .25); b.angularVelocity.set(0, 0, 0); b.linearFactor.set(1, 1, 0); b.angularFactor.set(0, 0, 1); b.angularDamping = .3; }
    b.addEventListener("collide", (e) => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()), n = performance.now(); if (v > 2.2 && n - lastHit > 55) { lastHit = n; sound("knock", Math.min(1, v / 14)); } });
    world.addBody(b); m.traverse((o) => { o.userData.thing = things.length; }); things.push({ m, b, photo });
  }
  // ---- grabbing
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -.9), hit = new THREE.Vector3(), hand = new C.Body({ type: C.Body.KINEMATIC, collisionFilterGroup: 0, collisionFilterMask: 0 }); world.addBody(hand);
  let held = null, joint = null, trail = [], hz = .5, dirty = true;
  const aim = (x, y) => { const q = cv.getBoundingClientRect(); v2.set((x - q.left) / q.width * 2 - 1, -((y - q.top) / q.height * 2 - 1)); ray.setFromCamera(v2, cam); };
  function grab(x, y) {
    aim(x, y); const f = ray.intersectObjects(things.map((t) => t.m), true)[0]; if (!f) return false;
    held = things[f.object.userData.thing]; const b = held.b; b.wakeUp(); hz = held.photo ? b.position.z : .5; b.angularDamping = .5; ray.ray.intersectPlane(plane, hit); hand.position.set(hit.x, hit.y, hz);
    const local = b.pointToLocalFrame(new C.Vec3(f.point.x, f.point.y, hz === .5 ? f.point.z : hz)); joint = new C.PointToPointConstraint(b, local, hand, new C.Vec3(), 190); world.addConstraint(joint); trail = [[performance.now(), hit.x, hit.y]]; sound("pop", .8); return true;
  }
  function move(x, y) { if (!held) return; aim(x, y); if (!ray.ray.intersectPlane(plane, hit)) return; hand.position.set(Math.max(-ww / 2 + .4, Math.min(ww / 2 - .4, hit.x)), Math.max(.3, Math.min(wh - .3, hit.y)), hz); trail.push([performance.now(), hit.x, hit.y]); if (trail.length > 8) trail.shift(); }
  function drop() {
    if (!held) return; world.removeConstraint(joint); const b = held.b; b.angularDamping = .22; const n = performance.now(), a = trail.find((p) => n - p[0] < 110) || trail.at(-1), z = trail.at(-1), dt = Math.max(16, z[0] - a[0]) / 1000;
    const lim = (q) => Math.max(-26, Math.min(26, q)), vx = lim((z[1] - a[1]) / dt), vy = lim((z[2] - a[2]) / dt), still = n - z[0] > 120;
    if (!still) { b.velocity.set(vx, vy, 0); if (held.photo) b.angularVelocity.set(0, 0, -vx * .12); else b.angularVelocity.set(b.angularVelocity.x - vy * .45, b.angularVelocity.y + vx * .75, b.angularVelocity.z - vx * .2); if (Math.hypot(vx, vy) > 5) sound("click"); }
    held = joint = null;
  }
  const ts = (e) => { audio(); const t = e.changedTouches[0]; if (!held && grab(t.clientX, t.clientY)) e.preventDefault(); }, tm = (e) => { if (held) { e.preventDefault(); move(e.changedTouches[0].clientX, e.changedTouches[0].clientY); } }, md = (e) => { audio(); if (grab(e.clientX, e.clientY)) e.preventDefault(); }, mm = (e) => move(e.clientX, e.clientY);
  cv.addEventListener("touchstart", ts, { passive: false }); cv.addEventListener("touchmove", tm, { passive: false }); cv.addEventListener("touchend", drop); cv.addEventListener("touchcancel", drop); cv.addEventListener("mousedown", md); addEventListener("mousemove", mm); addEventListener("mouseup", drop);

  let raf = 0, last = 0, seen = true, dead = false;
  function frame(t) {
    raf = requestAnimationFrame(frame); if (!seen || document.hidden) { last = t; return; }
    const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; const awake = held || things.some((q) => q.b.sleepState !== C.Body.SLEEPING); if (!awake && !dirty) return; dirty = false;
    for (const q of things) if (q.photo && q !== held && q.b.sleepState !== C.Body.SLEEPING) { const z = q.b.quaternion, a = 2 * Math.atan2(z.z, z.w), e = Math.atan2(Math.sin(a), Math.cos(a)); q.b.torque.z -= Math.sin(e / 2) * 900 + q.b.angularVelocity.z * 40; }
    world.step(1 / 90, dt, 8);
    for (const { m, b } of things) { if (b.position.y < -2 || Math.abs(b.position.x) > ww || Math.abs(b.position.z) > 4) { b.position.set(0, wh + 2, b.position.z * (b.linearFactor.z ? 0 : 1)); b.velocity.setZero(); } m.position.copy(b.position); m.quaternion.copy(b.quaternion); }
    r.render(scene, cam);
  }
  size(); roof.position.y = 1e3; items.forEach(add);
  const ro = new ResizeObserver(size); ro.observe(host); const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }); io.observe(host); raf = requestAnimationFrame(frame);
  setTimeout(() => { roof.position.y = wh + 3.5; }, 4200);
  return { drop(kind) { if (things.length > 13) return; add(kind, 0); dirty = true; }, destroy() { if (dead) return; dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("mousemove", mm); removeEventListener("mouseup", drop); scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); }); r.dispose(); r.forceContextLoss(); cv.remove(); } };
}

// Pictures of single objects, used to make the menu icons.
export function still(kind, palette, rot, dist) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(600, 600); r.toneMapping = THREE.NoToneMapping; const s = new THREE.Scene(); s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .5;
  const c = new THREE.PerspectiveCamera(16, 1, .1, 100); c.position.set(0, 2, dist); c.lookAt(0, 0, 0); const d = new THREE.DirectionalLight("#fff", 2.1); d.position.set(-5, 10, 7); s.add(d); const o = makers[kind](palette); o.rotation.set(...rot); s.add(o); r.render(s, c); return r.domElement.toDataURL();
}
