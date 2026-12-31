import * as THREE from "three";
import { applyMods } from "./mods.js";
import { updateCarFx } from "./carfx.js";

export const bend = { value: 0 };
export const hill = { value: 0 };

// visual road curve: world vertices shift sideways with distance ahead
function bendMaterial(m) {
  if (m.userData.bent || m.fog === false || m.isShaderMaterial || m.isSpriteMaterial) return;
  m.userData.bent = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r);
    s.uniforms.uBend = bend;
    s.uniforms.uHill = hill;
    s.vertexShader = "uniform float uBend;\nuniform float uHill;\n" + s.vertexShader.replace("#include <project_vertex>", `
      vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      vec4 wp = modelMatrix * mvPosition;
      float bz = min(wp.z, 0.0);
      wp.x += uBend * bz * bz;
      wp.y += uHill * bz * bz;
      mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => "bend" + prev.toString();
  m.needsUpdate = true;
}

// long strips need extra vertices along their length or they cannot curve
function subdivide(o) {
  const g = o.geometry, p = g.parameters;
  if (!p) return;
  if (g.type === "PlaneGeometry" && p.height > 40 && p.heightSegments < 20)
    o.geometry = new THREE.PlaneGeometry(p.width, p.height, p.width > 100 ? 80 : 1, Math.ceil(p.height / 8));
  else if (g.type === "BoxGeometry" && p.depth > 40 && p.depthSegments < 20)
    o.geometry = new THREE.BoxGeometry(p.width, p.height, p.depth, 1, 1, Math.ceil(p.depth / 8));
  else return;
  g.dispose();
}

export function createFx(game) {
  const { scene } = game;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const cx = cv.getContext("2d");
  const grad = cx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  cx.fillStyle = grad;
  cx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);

  const puffs = Array.from({ length: 70 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xff6666, transparent: true, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    return { s, life: 0 };
  });
  let next = 0, acc = 0, last = performance.now();

  // garage showroom
  const room = new THREE.Group();
  const add = (geo, mat, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    room.add(m);
    return m;
  };
  const wall = new THREE.MeshBasicMaterial({ color: 0x141827, fog: false, side: THREE.DoubleSide });
  const neon = (hex) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(1.8), fog: false });
  const blue = neon(0x1fa8ff), pink = neon(0xff2fd0), white = neon(0xdde8ff), amber = neon(0xffa51f);
  add(new THREE.PlaneGeometry(32, 12), wall, 0, 6, -11);
  add(new THREE.PlaneGeometry(30, 12), wall, -15, 6, 2, Math.PI / 2);
  add(new THREE.PlaneGeometry(30, 12), wall, 15, 6, 2, -Math.PI / 2);
  add(new THREE.PlaneGeometry(32, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1b2033, roughness: 0.22, metalness: 0.7, fog: false }), 0, 0.05, 2);
  add(new THREE.TorusGeometry(4.2, 0.09, 8, 64).rotateX(Math.PI / 2), blue, 0, 0.12, 0);
  add(new THREE.TorusGeometry(4, 0.08, 6, 6).rotateX(Math.PI / 2), white, 0, 5.6, -3);
  for (const y of [0.3, 6.2]) add(new THREE.BoxGeometry(30, 0.08, 0.08), blue, 0, y, -10.9);
  for (const x of [-9, 9]) add(new THREE.BoxGeometry(0.1, 6, 0.1), x < 0 ? pink : amber, x, 3.2, -10.9);
  // tool cabinets and tyre stacks
  const red = new THREE.MeshStandardMaterial({ color: 0xb3121f, roughness: 0.35, metalness: 0.5 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.85 });
  for (const x of [-7.5, -5.6]) {
    add(new THREE.BoxGeometry(1.7, 1.9, 0.9), red, x, 1, -10);
    for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(1.4, 0.05, 0.05), white, x, 0.45 + k * 0.4, -9.52);
  }
  for (let k = 0; k < 4; k++) add(new THREE.TorusGeometry(0.6, 0.24, 10, 24).rotateX(Math.PI / 2), rubber, 7, 0.3 + k * 0.46, -9);
  const sign = document.createElement("canvas");
  sign.width = 512;
  sign.height = 192;
  const sx = sign.getContext("2d");
  sx.font = "italic 900 80px system-ui";
  sx.textAlign = "center";
  sx.fillStyle = "#fff";
  sx.fillText("NEON", 256, 80);
  sx.shadowColor = sx.fillStyle = "#ff2fd0";
  sx.shadowBlur = 18;
  sx.fillText("RUSHH", 256, 165);
  const signTex = new THREE.CanvasTexture(sign);
  signTex.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.PlaneGeometry(7, 2.6), new THREE.MeshBasicMaterial({ map: signTex, transparent: true, fog: false }), 0, 4, -10.8);
  for (const [color, x] of [[0xffffff, 0], [0x3ab8ff, -8], [0xff40d0, 8]]) {
    const light = new THREE.PointLight(color, x ? 90 : 140, 30, 2);
    light.position.set(x, 6, x ? -4 : 5);
    room.add(light);
  }
  room.visible = false;
  scene.add(room);

  return {
    scan() {
      scene.traverse((o) => {
        if (!o.material) return;
        if (o.isMesh) subdivide(o);
        o.frustumCulled = false;
        [].concat(o.material).forEach(bendMaterial);
      });
    },
    update() {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      applyMods(game);
      updateCarFx(game);
      room.visible = game.state === "garage";
      const d = room.visible ? 0 : game.distance || 0;
      if (game.state === "paused") return;
      const hard = game.state === "playing" && (game.drifting || game.speed > 70);
      acc = hard ? acc + dt * (game.drifting ? 45 : 22) : 0;
      while (acc >= 1) {
        acc--;
        const p = puffs[next++ % puffs.length];
        p.life = 0.7;
        p.s.visible = true;
        p.s.position.set((game.playerX || 0) + (next % 2 ? 0.9 : -0.9), 0.5, 2.3);
      }
      for (const p of puffs) {
        if (p.life <= 0) continue;
        p.life -= dt;
        p.s.position.z += dt * 9;
        p.s.position.y += dt * 1.1;
        p.s.scale.setScalar(0.7 + (0.7 - p.life) * 3);
        p.s.material.opacity = Math.max(0, p.life) * (game.drifting ? 0.55 : 0.32);
        p.s.visible = p.life > 0;
      }
    },
    dispose() {
      puffs.forEach((p) => {
        scene.remove(p.s);
        p.s.material.dispose();
      });
      tex.dispose();
      signTex.dispose();
      scene.remove(room);
      room.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
    },
  };
}
