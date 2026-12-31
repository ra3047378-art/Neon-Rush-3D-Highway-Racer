import * as THREE from "three";
import { buildSupercar, SPORTY } from "./supercar.js";

// [id, icon, name, max level, base price, what it changes]
export const UPGRADES = [
  ["engine", "⚙️", "Engine + Turbo", 10, 20, "Speed, acceleration"],
  ["trans", "🔩", "Gearbox", 5, 20, "Acceleration"],
  ["tires", "🛞", "Tires", 5, 15, "Grip, handling"],
  ["brakes", "🛑", "Brakes", 5, 15, "Braking"],
  ["susp", "🪛", "Suspension", 3, 25, "Handling, ride height"],
  ["nitro", "🔥", "Nitro", 5, 20, "Nitro duration"],
  ["steer", "🎯", "Steering", 5, 20, "Handling"],
  ["aero", "💨", "Aerodynamics", 5, 25, "Top speed"],
  ["body", "🏎️", "Body Kit", 3, 40, "Speed, spoiler, splitter, skirts"],
];
export const lv = (cfg, id) => (cfg.lv && cfg.lv[id]) || 0;
export const perf = (c) => ({
  maxSpeed: 1 + lv(c, "engine") * 0.012 + lv(c, "body") * 0.01 + lv(c, "aero") * 0.008,
  accel: 1 + lv(c, "engine") * 0.012 + lv(c, "trans") * 0.025,
  grip: 1 + lv(c, "tires") * 0.025 + lv(c, "susp") * 0.02 + lv(c, "steer") * 0.02,
  brake: 1 + lv(c, "brakes") * 0.08,
  nitro: 2.4 + lv(c, "nitro") * 0.3,
});

let kit = null, last = "";

// shows the saved parts on the player's 3D car; cheap no-op unless something changed
export function applyMods(game) {
  const car = game.player, G = car?.userData?.G;
  if (!G || car.children.length < 4) return;
  const c = (game.settings.mods || {})[game.preset.id] || {};
  const key = car.uuid + game.settings.paint + game.cameraMode + JSON.stringify(c);
  if (key === last) return;
  last = key;
  if (kit) {
    kit.removeFromParent();
    kit.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      if (!o.material?.userData.keep) o.material?.dispose();
    });
  }
  kit = new THREE.Group();
  kit.userData.builtin = true;
  car.add(kit);
  const [shell, trim, glass, lamps] = car.children;
  shell.geometry.computeBoundingBox();
  const box = shell.geometry.boundingBox;
  const sleek = SPORTY.includes(game.preset.id) && game.cameraMode !== "cockpit";
  for (const m of [shell, trim, glass, lamps]) m.visible = !sleek;
  if (sleek) {
    if (shell.material.isMeshPhysicalMaterial) {
      shell.material.clearcoat = 1;
      shell.material.clearcoatRoughness = 0.04;
    }
    kit.add(buildSupercar(G, shell.material, c.tint && c.tint !== "#ffffff" ? c.tint : 0, c.head, game.preset.id));
  }
  const drop = -lv(c, "susp") * 0.04;
  for (const m of [shell, trim, glass, lamps]) m.position.y = drop;
  kit.position.y = drop;

  const mat = (color, metalness = 0.6, roughness = 0.35) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const add = (geo, m, x, y, z) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    kit.add(mesh);
    return mesh;
  };
  const w = box.max.x - box.min.x, len = box.max.z - box.min.z, carbon = mat(0x15161a);
  const body = lv(c, "body"), style = c.spoiler || "wing";
  if (body >= 1 && style !== "none") {
    const h = style === "wing" ? 0.34 : 0.07;
    const y = G.tailY + 0.32;
    add(new THREE.BoxGeometry(w * 0.86, 0.07, 0.38), carbon, 0, y + h, box.max.z - 0.3);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.07, h, 0.2), carbon, s * w * 0.28, y + h / 2, box.max.z - 0.3);
  }
  if (body >= 2) add(new THREE.BoxGeometry(w * 0.96, 0.06, 0.4), carbon, 0, 0.2, box.min.z + 0.1);
  if (body >= 3) for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.1, 0.12, len * 0.5), carbon, (s * w) / 2, 0.24, 0);
  // exhaust tips grow with engine level
  if (lv(c, "engine") >= 3)
    for (const s of [-1, 1])
      add(new THREE.CylinderGeometry(0.1, 0.12, 0.3, 16).rotateX(Math.PI / 2), mat(0xd9dde5, 1, 0.2), s * 0.45, 0.34, box.max.z);
  if (lv(c, "brakes") >= 1) {
    const caliper = mat(lv(c, "brakes") >= 4 ? 0xffc21a : 0xe0141f, 0.4);
    for (const s of [-1, 1])
      for (const z of G.axles) {
        const m = add(new THREE.TorusGeometry(G.wheelR * 0.52, 0.055, 8, 16, Math.PI * 0.6), caliper, s * (G.wheelX + 0.2), G.wheelR, z);
        m.rotation.y = Math.PI / 2;
        m.position.y -= drop;
      }
  }
  for (const wheel of car.userData.wheels) {
    const [tyre, rim] = wheel.spin.children;
    if (!rim.userData.own) {
      rim.userData.own = true;
      rim.material = rim.material.clone();
      rim.userData.color = rim.material.color.getHex();
    }
    rim.material.color.set(c.rim || (sleek ? "#2a2c33" : rim.userData.color));
    if (!wheel.spin.userData.disc) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(G.wheelR * 0.55, G.wheelR * 0.55, 0.03, 28).rotateZ(Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x8d9097, metalness: 1, roughness: 0.35 }));
      disc.position.x = 0.15;
      wheel.spin.add((wheel.spin.userData.disc = disc));
    }
    if (!wheel.spin.userData.spokes) {
      const spokes = (wheel.spin.userData.spokes = new THREE.Group());
      const silver = new THREE.MeshStandardMaterial({ color: 0xd5d9e0, metalness: 1, roughness: 0.25 });
      for (let k = 0; k < 5; k++) {
        const arm = new THREE.Group();
        arm.rotation.x = (k / 5) * Math.PI * 2;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, G.wheelR * 0.62, 0.055), silver);
        bar.position.set(0.19, G.wheelR * 0.31, 0);
        arm.add(bar);
        spokes.add(arm);
      }
      wheel.spin.add(spokes);
    }
    wheel.spin.userData.spokes.visible = sleek;
    const wide = 1 + lv(c, "tires") * 0.05;
    tyre.scale.x = rim.scale.x = wide;
  }
  const finish = { gloss: [0.5, 0.25], metallic: [0.95, 0.18], matte: [0.15, 0.85] }[c.finish];
  if (finish) [shell.material.metalness, shell.material.roughness] = finish;
  glass.userData.base = glass.userData.base || glass.material.color.getHex();
  glass.material.color.set(c.tint || glass.userData.base);
  game.underglow.material.color.set(c.glow || 0xff2f7e);
  // the last glow mesh before the wet-road streak holds the headlights
  const front = car.children[car.children.indexOf(kit) - 2];
  front?.material?.color.set(c.head || 0xffffff);

  if (c.plate) {
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 64;
    const x = cv.getContext("2d");
    x.fillStyle = "#fff";
    x.fillRect(0, 0, 256, 64);
    x.fillStyle = "#111";
    x.font = "900 36px system-ui";
    x.textAlign = "center";
    x.fillText(c.plate, 128, 45);
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(0.7, 0.18), new THREE.MeshBasicMaterial({ map }), 0, G.tailY - 0.2, box.max.z + 0.02);
  }
}
