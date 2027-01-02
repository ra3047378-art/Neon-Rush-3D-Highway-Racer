// samundar wala dhoop bhara map, aur car par sports kit
import * as THREE from "three";

const lambert = (color, flat = true) => new THREE.MeshLambertMaterial({ color, flatShading: flat });
const basic = (color) => new THREE.MeshBasicMaterial({ color });
let scene3d, sea, cliff, city, on = false, kitted;

function build(game) {
  scene3d = new THREE.Group();
  sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 1200), new THREE.MeshPhongMaterial({ color: 0x0891b2, shininess: 90, specular: 0x99e6ff }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-468, 0.3, -400);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(5, 1200), lambert(0xe9cf8f));
  sand.rotation.x = -Math.PI / 2;
  sand.position.set(-17, 0.32, -400);
  // pathar ki pahadi aur upar hariyali
  cliff = new THREE.Group();
  const rock = new THREE.DodecahedronGeometry(1, 1);
  const mats = [lambert(0x9a8573), lambert(0x7d6a5c), lambert(0x3f8f45)];
  for (let i = 0; i < 40; i++) {
    const h = 7 + (i % 5) * 2.5;
    const m = new THREE.Mesh(rock, mats[i % 2]);
    m.scale.set(8, h, 10);
    m.position.set(28 + (i % 3) * 3, h * 0.45, 0);
    m.rotation.set(i, i * 2, 0);
    const bush = new THREE.Mesh(rock, mats[2]);
    bush.scale.set(0.55, 0.28, 0.55);
    bush.position.set(0, 0.85, 0);
    m.add(bush);
    cliff.add(m);
  }
  // door sheher ki kaanch wali imaratein
  city = new THREE.Group();
  const glass = [0x5b8fc9, 0x7fb0dd, 0x4a78b0].map((c) => new THREE.MeshBasicMaterial({ color: c, fog: false }));
  const box = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 22; i++) {
    const h = 30 + ((i * 37) % 80);
    const m = new THREE.Mesh(box, glass[i % 3]);
    m.scale.set(14, h, 14);
    m.position.set(-90 + i * 11, h / 2, -520 - (i % 4) * 12);
    city.add(m);
  }
  scene3d.add(sea, sand, cliff, city);

  // har baar mausam badalne ke baad dhoop wala rang lagao
  const w = game.world;
  const original = w.setPhase.bind(w);
  w.setPhase = (p) => {
    const night = original(p);
    if (on) {
      w.skyMat.uniforms.topColor.value.set(0x1e7be0);
      w.skyMat.uniforms.botColor.value.set(0xbfe6ff);
      w.scene.fog.color.set(0xbfe0f5);
      w.hemi.color.set(0xffffff);
      w.hemi.groundColor.set(0x8a7a60);
      w.dir.color.set(0xfff1d6);
      w.dir.intensity = 2.1;
      w.amb.intensity = 0.55;
      w.groundMat.color.set(0x6f9e45);
      w.starMat.opacity = w.bulbMat.opacity = w.poolMat.opacity = 0;
    }
    return night;
  };
}

function sportsKit(car) {
  const kit = new THREE.Group();
  const black = lambert(0x0b0d12, false);
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    kit.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(2.3, 0.07, 0.45), black, 0, 1.32, 1.85); // spoiler
  for (const x of [-0.65, 0.65]) add(new THREE.BoxGeometry(0.08, 0.4, 0.18), black, x, 1.1, 1.85);
  const pipe = new THREE.CylinderGeometry(0.11, 0.11, 0.2, 14);
  for (const x of [-0.75, -0.48, 0.48, 0.75]) {
    add(pipe, lambert(0xd7dde5, false), x, 0.42, 2.2).rotation.x = Math.PI / 2;
    add(new THREE.CircleGeometry(0.075, 14), basic(0x000000), x, 0.42, 2.305);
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
  add(new THREE.PlaneGeometry(0.78, 0.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }), 0, 0.72, 2.24);
  car.add(kit);
}

export function coastTick(game, active) {
  if (game.player && game.player !== kitted) sportsKit((kitted = game.player));
  if (!game.world?.setPhase) return;
  if (!scene3d) build(game);
  on = active;
  if (on && !scene3d.parent) game.scene.add(scene3d);
  // terrain.js group ko dobara dikha deta hai, isliye andar ke mesh chhupate hain
  for (const k of ["buildings", "trees"]) game.world[k]?.children.forEach((m) => (m.visible = !on));
  if (!on) return scene3d.removeFromParent();
  for (const [i, m] of cliff.children.entries()) m.position.z = ((((game.distance - i * 14) % 560) + 560) % 560) - 500;
}
