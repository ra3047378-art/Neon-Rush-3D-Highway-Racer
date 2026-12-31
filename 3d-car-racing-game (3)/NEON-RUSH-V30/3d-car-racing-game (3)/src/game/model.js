// Player car: "Car Concept" glTF (CC BY 4.0, see README), textures removed and mesh simplified
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import url from "../assets/car.glb?url";

let pending = null;

function load() {
  pending ||= new GLTFLoader().loadAsync(url).then(({ scene }) => {
    const root = new THREE.Group();
    root.add(scene);
    const centre = (o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    const find = (n) => scene.getObjectByName(n);
    // game cars face -Z
    if (centre(find("WheelFrontL")).z > centre(find("WheelRearL")).z) scene.rotation.y = Math.PI;
    root.updateMatrixWorld(true);
    for (const name of ["WheelFrontL", "WheelFrontR", "WheelRearL", "WheelRearR"]) {
      const node = find(name);
      const pivot = new THREE.Group();
      const spin = new THREE.Group();
      pivot.name = "pivot-" + name;
      pivot.position.copy(centre(node));
      pivot.add(spin);
      root.add(pivot);
      root.updateMatrixWorld(true);
      spin.attach(node);
    }
    return root;
  });
  return pending;
}

export function paintModel(car, hex) {
  car.userData.paintHex = hex;
  for (const m of car.userData.modelPaint || []) m.color.set(hex);
}

export function attachModel(car, hex, envMap) {
  car.userData.paintHex = hex;
  load()
    .then((template) => {
      const u = car.userData;
      const model = template.clone(true);
      const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
      const mats = new Map();
      model.traverse((o) => {
        if (!o.isMesh) return;
        if (!mats.has(o.material)) {
          const m = o.material.clone();
          m.envMap = envMap;
          m.envMapIntensity = 1.3;
          mats.set(o.material, m);
        }
        o.material = mats.get(o.material);
        o.castShadow = u.bodyMesh.castShadow;
      });
      u.modelPaint = [...mats.values()].filter((m) => /^Paint/.test(m.name));
      paintModel(car, u.paintHex);
      model.scale.setScalar((u.G.tailZ - u.G.headZ) / size.z);
      u.model = model;
      u.oldParts = [u.bodyMesh, u.trimMesh, u.glassMesh, u.lightMesh, ...u.wheels.map((w) => w.pivot)];
      // kept apart from u.wheels: mods.js and carfx.js expect the built-in wheel meshes there
      u.modelWheels = ["WheelFrontL", "WheelFrontR", "WheelRearL", "WheelRearR"].map((n) => {
        const pivot = model.getObjectByName("pivot-" + n);
        return { pivot, spin: pivot.children[0], steer: n.includes("Front") };
      });
      car.add(model);
      showModel(car, true);
    })
    .catch((e) => console.error("[car] model failed, keeping built-in car", e));
}

// the cockpit camera was designed around the built-in car, so it keeps using that
export function showModel(car, on) {
  const u = car.userData;
  if (!u.model || (!on && !u.model.visible)) return;
  u.model.visible = on;
  for (const part of u.oldParts) part.visible = !on;
  // upgrade kit and live details are shaped for the built-in car
  for (const child of car.children) if (child.userData.builtin) child.visible = !on;
}

/** called every frame, so parts added later by mods/carfx stay hidden too */
export function updateModel(car, roll, steer) {
  const u = car.userData;
  if (!u.model) return;
  for (const w of u.modelWheels) {
    w.spin.rotation.x = roll;
    if (w.steer) w.pivot.rotation.y = steer;
  }
  if (u.model.visible) showModel(car, true);
}
