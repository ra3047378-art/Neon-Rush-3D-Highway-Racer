// asli jaisi sports car: metallic paint, reflections, alloy wheels, lights
import * as THREE from "three";

let kitted, paintDone, rig, last = { s: 0, x: 0, t: 0 }, brakeFor = 0, env;
const wheels = [], lamps = { brake: [], left: [], right: [], reverse: [] };
const level = () => { try { return localStorage.getItem("neonrush.gfx") || "auto"; } catch { return "auto"; } };

// aas-paas ki jhalak (reflection) ke liye chhota studio aasman
function makeEnv(renderer) {
  const scene = new THREE.Scene();
  const sky = new THREE.SphereGeometry(20, 32, 16);
  const p = sky.attributes.position, colors = [];
  const top = new THREE.Color(0x4f7fd0), mid = new THREE.Color(0xf5d9c0), low = new THREE.Color(0x1a1c22), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i) / 20;
    h > 0 ? c.copy(mid).lerp(top, Math.min(1, h * 2)) : c.copy(mid).lerp(low, Math.min(1, -h * 6));
    colors.push(c.r, c.g, c.b);
  }
  sky.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  for (const [x, y, z] of [[-9, 8, 4], [9, 8, -4], [0, 12, 0]]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(5, 0.4, 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4, 4) }));
    panel.position.set(x, y, z);
    scene.add(panel);
  }
  return new THREE.PMREMGenerator(renderer).fromScene(scene, 0.04).texture;
}

function build(car, hex, renderer) {
  const low = level() === "low";
  env = env || makeEnv(renderer);
  car.traverse((m) => { if (m.isMesh && !m.material.transparent) m.visible = false; });
  rig?.removeFromParent();
  rig = new THREE.Group();
  wheels.length = 0;
  for (const k in lamps) lamps[k].length = 0;
  const pbr = (color, metalness, roughness, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness, envMap: env, envMapIntensity: 1.1, ...extra });
  const paint = low ? pbr(hex, 0.5, 0.3) : new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env, envMapIntensity: 1.3 });
  const carbon = pbr(0x0b0c10, 0.5, 0.35), rubber = pbr(0x0a0a0a, 0, 0.9), chrome = pbr(0xe8edf2, 1, 0.15), steel = pbr(0x777f88, 1, 0.4);
  const glass = pbr(0x0a1626, 0.9, 0.04, { transparent: true, opacity: 0.72 }), leather = pbr(0x24140f, 0, 0.7);
  const add = (geo, mat, x = 0, y = 0, z = 0, to = rig) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    to.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, to) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, to);
  // gol curve wali body: side profile, aage aur upar se patli
  const shell = (points, width, mat, bevel = 0.14, taper = true) => {
    const v = points.map(([z, y]) => new THREE.Vector2(-z, y));
    const shape = new THREE.Shape([v[0]]);
    shape.splineThru(v.slice(1));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: low ? 2 : 6, curveSegments: low ? 6 : 16 });
    geo.translate(0, 0, -width / 2);
    geo.rotateY(Math.PI / 2);
    if (taper) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const front = Math.max(0, (-p.getZ(i) - 0.6) / 1.6), high = Math.max(0, p.getY(i) - 0.7);
        p.setX(i, p.getX(i) * (1 - 0.16 * front - 0.2 * high));
      }
      geo.computeVertexNormals();
    }
    return add(geo, mat);
  };
  shell([[-2.2, 0.36], [-2.15, 0.55], [-1.6, 0.7], [-0.9, 0.82], [0.2, 0.86], [1.2, 0.98], [1.9, 0.96], [2.12, 0.82], [2.08, 0.42]], 1.82, paint);
  shell([[-0.95, 0.82], [-0.45, 1.12], [0.05, 1.3], [0.65, 1.3], [1.15, 1.14], [1.65, 0.94]], 1.28, glass, 0.08);
  shell([[-0.12, 1.28], [0.2, 1.37], [0.6, 1.37], [0.95, 1.25]], 1.02, paint, 0.06);
  // andar: seat, dashboard, steering
  if (!low) {
    for (const x of [-0.34, 0.34]) box(0.36, 0.42, 0.14, leather, x, 0.98, 0.55).rotation.x = 0.2;
    box(1.15, 0.1, 0.3, carbon, 0, 0.95, -0.55);
    add(new THREE.TorusGeometry(0.14, 0.025, 8, 24), carbon, -0.34, 1.02, -0.32);
  }
  for (const x of [-0.26, 0.26]) {
    box(0.22, 0.015, 0.42, carbon, x, 1.445, 0.4);
    box(0.24, 0.015, 0.6, carbon, x, 0.835, -1.25).rotation.x = -0.17;
  }
  for (const s of [-1, 1]) {
    box(0.03, 0.08, 2.1, carbon, s * 1.02, 0.34, 0.05); // side skirt
    for (const z of [-0.65, 0.55]) box(0.012, 0.36, 0.018, carbon, s * 1.055, 0.62, z); // darwaze ki line
    box(0.02, 0.035, 0.2, chrome, s * 1.06, 0.74, 0.3);
    box(0.28, 0.13, 0.2, paint, s * 1.14, 1.0, -0.6); // sheesha
    box(0.22, 0.09, 0.02, chrome, s * 1.14, 1.0, -0.49);
    const head = pbr(0xffffff, 0.2, 0.1, { emissive: 0xdfefff, emissiveIntensity: 1.5 });
    box(0.44, 0.08, 0.06, head, s * 0.55, 0.62, -2.18).rotation.y = -s * 0.3;
    // peeche ki LED, indicator, reverse light
    const tail = pbr(0x550008, 0.2, 0.2, { emissive: 0xff1228, emissiveIntensity: 1 });
    lamps.brake.push(tail);
    box(0.6, 0.045, 0.04, tail, s * 0.62, 0.82, 2.25);
    box(0.34, 0.04, 0.04, tail, s * 0.74, 0.74, 2.25).rotation.z = -s * 0.28;
    const ind = pbr(0x4a2a00, 0.2, 0.2, { emissive: 0xff9500, emissiveIntensity: 0 });
    lamps[s < 0 ? "left" : "right"].push(ind);
    box(0.08, 0.09, 0.04, ind, s * 0.98, 0.8, 2.22);
    const rev = pbr(0x999999, 0.2, 0.1, { emissive: 0xffffff, emissiveIntensity: 0 });
    lamps.reverse.push(rev);
    box(0.14, 0.035, 0.04, rev, s * 0.3, 0.44, 2.24);
  }
  box(1.86, 0.22, 0.06, carbon, 0, 0.75, 2.19);
  box(1.9, 0.26, 0.28, carbon, 0, 0.38, 2.05);
  box(2.0, 0.05, 0.4, carbon, 0, 0.3, -2.1); // front splitter
  for (const x of [-0.45, -0.15, 0.15, 0.45]) box(0.035, 0.17, 0.4, carbon, x, 0.24, 2.08);
  box(2.3, 0.055, 0.42, carbon, 0, 1.34, 1.92).rotation.x = -0.06;
  for (const x of [-1.15, 1.15]) box(0.045, 0.24, 0.46, carbon, x, 1.31, 1.92);
  for (const x of [-0.7, 0.7]) box(0.06, 0.34, 0.14, carbon, x, 1.16, 1.9);
  const pipe = new THREE.CylinderGeometry(0.105, 0.105, 0.2, 24, 1, true).rotateX(Math.PI / 2);
  chrome.side = THREE.DoubleSide;
  for (const x of [-0.8, -0.57, 0.57, 0.8]) {
    add(pipe, chrome, x, 0.4, 2.22);
    add(new THREE.CircleGeometry(0.095, 20), rubber, x, 0.4, 2.2);
  }
  // pahiye: tyre, alloy, brake disc, laal caliper
  const seg = low ? 18 : 36;
  const tyre = new THREE.TorusGeometry(0.31, 0.13, low ? 8 : 16, seg).rotateY(Math.PI / 2);
  const rim = new THREE.TorusGeometry(0.28, 0.025, 8, seg).rotateY(Math.PI / 2);
  const disc = new THREE.CylinderGeometry(0.2, 0.2, 0.04, seg).rotateZ(Math.PI / 2);
  for (const s of [-1, 1])
    for (const z of [-1.38, 1.38]) {
      const hub = new THREE.Group(), spin = new THREE.Group();
      hub.position.set(s * 0.98, 0.43, z);
      car.add(hub);
      rig.userData.hubs = [...(rig.userData.hubs || []), hub];
      hub.add(spin);
      add(tyre, rubber, 0, 0, 0, spin).scale.x = 1.35;
      add(rim, chrome, s * 0.13, 0, 0, spin);
      for (let i = 0; i < 5; i++) {
        const a = new THREE.Group();
        a.rotation.x = (i * Math.PI * 2) / 5;
        box(0.035, 0.27, 0.06, chrome, s * 0.12, 0.14, 0, a);
        spin.add(a);
      }
      add(new THREE.SphereGeometry(0.06, 12, 8), chrome, s * 0.13, 0, 0, spin);
      add(disc, steel, s * 0.04, 0, 0, spin);
      box(0.08, 0.13, 0.2, pbr(0xd0101c, 0.4, 0.35), s * 0.07, 0.04, 0.15, hub);
      wheels.push({ hub, spin, front: z < 0 });
    }
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = "#1d4ed8";
  g.fillRect(0, 0, 26, 64);
  g.fillStyle = "#111";
  g.font = "900 34px system-ui";
  g.textAlign = "center";
  g.fillText("NEON RUSH", 141, 44);
  add(new THREE.PlaneGeometry(0.74, 0.19), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }), 0, 0.6, 2.27);
  car.add(rig);
}

export function carTick(game) {
  const car = game.player;
  if (!car || !game.renderer) return;
  const want = (game.paint?.hex ?? 0xe0102a) + level();
  if (car !== kitted || want !== paintDone) {
    rig?.userData.hubs?.forEach((h) => h.removeFromParent());
    build(car, game.paint?.hex ?? 0xe0102a, game.renderer);
    kitted = car;
    paintDone = want;
  }
  const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0.001, now - last.t));
  const side = (game.playerX - last.x) / dt;
  if ((game.speed - last.s) / dt < -6) brakeFor = 0.25;
  brakeFor -= dt;
  last = { s: game.speed, x: game.playerX, t: now };
  const blink = Math.floor(now * 3) % 2 === 0 ? 2.5 : 0;
  for (const m of lamps.brake) m.emissiveIntensity = brakeFor > 0 ? 3.5 : 1;
  for (const m of lamps.left) m.emissiveIntensity = side < -2 ? blink : 0;
  for (const m of lamps.right) m.emissiveIntensity = side > 2 ? blink : 0;
  for (const m of lamps.reverse) m.emissiveIntensity = game.speed < -0.5 ? 2 : 0;
  // pahiye ghoomna, aage wale mudna, body ka suspension
  const turn = Math.max(-0.35, Math.min(0.35, -side * 0.035));
  for (const w of wheels) {
    w.spin.rotation.x = -game.distance / 0.44;
    if (w.front) w.hub.rotation.y += (turn - w.hub.rotation.y) * Math.min(1, dt * 10);
  }
  rig.position.y = Math.sin(game.distance * 1.7) * 0.008 * Math.min(1, game.speed / 40) - (brakeFor > 0 ? 0.015 : 0);
  rig.rotation.z += (Math.max(-0.045, Math.min(0.045, side * 0.004)) - rig.rotation.z) * Math.min(1, dt * 8);
}
