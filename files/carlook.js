import * as THREE from "three";

const basic = (color) => new THREE.MeshBasicMaterial({ color });
let kitted;

// photo jaisi sports car: laal body, kaali patti, bada spoiler
const wheels = [];
function sportsKit(car, paintHex) {
  car.traverse((m) => { if (m.isMesh && !m.material.transparent) m.visible = false; });
  const kit = new THREE.Group();
  const shiny = (color) => new THREE.MeshPhongMaterial({ color, shininess: 110, specular: 0x999999 });
  const paint = shiny(paintHex || 0xe0102a), black = shiny(0x0a0b0f), glass = shiny(0x101a2c), chrome = shiny(0xd7dde5);
  const led = basic(0xff2233);
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    kit.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  // side se shakal: [aage-peeche z, unchai y], poori chaudai mein gol kinaron ke saath
  const solid = (points, width, mat, lift = 0, bevel = 0.1) => {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(-z, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4 });
    geo.translate(0, lift, -width / 2);
    geo.rotateY(Math.PI / 2);
    return add(geo, mat);
  };
  const body = [[-2.15, 0.35], [-2.1, 0.58], [-1.1, 0.8], [0.9, 0.92], [1.95, 0.94], [2.08, 0.8], [2.05, 0.4]];
  solid(body, 1.84, paint, 0, 0.12);
  const roof = [[-0.95, 0.86], [-0.15, 1.3], [0.6, 1.32], [1.45, 0.98]];
  solid(roof, 1.25, paint, 0, 0.1);
  solid([[-0.9, 0.93], [-0.16, 1.33], [-0.05, 1.33], [-0.55, 0.93]], 1.18, glass, 0.04, 0.04);
  solid([[0.68, 1.31], [1.4, 1.02], [1.25, 1], [0.6, 1.25]], 1.1, glass, 0.08, 0.03);
  for (const x of [-0.27, 0.27]) {
    box(0.26, 0.02, 0.84, black, x, 1.435, 0.23); // chhat ki patti
    box(0.26, 0.02, 0.5, black, x, 1.07, 1.72); // dikki ki patti
    box(0.26, 0.02, 1.02, black, x, 0.815, -1.57).rotation.x = -0.21; // bonnet
  }
  // chauda spoiler
  box(2.35, 0.07, 0.42, black, 0, 1.36, 1.95);
  for (const x of [-1.17, 1.17]) box(0.05, 0.22, 0.46, black, x, 1.33, 1.95);
  for (const x of [-0.7, 0.7]) box(0.09, 0.34, 0.16, black, x, 1.18, 1.92);
  // peeche: jaali, LED lights, diffuser, 4 silencer
  box(1.9, 0.24, 0.04, black, 0, 0.74, 2.2);
  for (const side of [-1, 1]) {
    box(0.52, 0.05, 0.03, led, side * 0.64, 0.8, 2.23).rotation.z = side * 0.06;
    box(0.26, 0.045, 0.03, led, side * 0.77, 0.72, 2.23).rotation.z = -side * 0.35;
    box(0.2, 0.13, 0.26, paint, side * 1.12, 1.02, -0.55); // sheesha
  }
  box(1.95, 0.3, 0.3, black, 0, 0.38, 2.05);
  for (const x of [-0.42, -0.14, 0.14, 0.42]) box(0.04, 0.16, 0.34, black, x, 0.22, 2.08);
  const pipe = new THREE.CylinderGeometry(0.11, 0.11, 0.16, 16);
  for (const x of [-0.82, -0.57, 0.57, 0.82]) {
    add(pipe, chrome, x, 0.4, 2.22).rotation.x = Math.PI / 2;
    add(new THREE.CircleGeometry(0.075, 16), basic(0x000000), x, 0.4, 2.305);
  }
  // pahiye
  wheels.length = 0;
  const tyre = new THREE.CylinderGeometry(0.42, 0.42, 0.36, 22).rotateZ(Math.PI / 2);
  for (const x of [-0.97, 0.97])
    for (const z of [-1.35, 1.38]) {
      const w = add(tyre, black, x, 0.42, z);
      for (const turn of [0, Math.PI / 2]) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.5, 0.08), chrome);
        spoke.rotation.x = turn;
        w.add(spoke);
      }
      wheels.push(w);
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
  add(new THREE.PlaneGeometry(0.8, 0.21), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }), 0, 0.57, 2.23);
  car.add(kit);
}

export function carTick(game) {
  if (game.player && game.player !== kitted) sportsKit((kitted = game.player), game.paint?.hex);
  for (const w of wheels) w.rotation.x = -game.distance / 0.42;
}
