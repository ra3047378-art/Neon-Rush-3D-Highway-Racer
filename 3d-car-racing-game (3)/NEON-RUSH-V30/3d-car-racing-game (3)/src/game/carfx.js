import * as THREE from "three";
import { SPORTY } from "./supercar.js";

// live car details: brake lights, indicators, tyre tread, gear-shift sound, collision sparks
let owner = null, group = null, brake = [], left = [], right = [], gear = 1, shields = 3;

function build(game) {
  const car = game.player, G = car.userData.G;
  group?.removeFromParent();
  group?.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  owner = car;
  group = new THREE.Group();
  group.userData.builtin = true;
  car.add(group);
  const sleek = SPORTY.includes(game.preset.id);
  const rear = sleek ? G.axles[1] + 0.74 : G.tailZ + 0.03;
  const front = sleek ? G.axles[0] - 0.9 : G.headZ;
  const w = G.wheelX + 0.02;
  const lamp = (color, bw, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.09, 0.05), new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    m.visible = false;
    group.add(m);
    return m;
  };
  const red = new THREE.Color(0xff0a14).multiplyScalar(3), amber = new THREE.Color(0xff9d00).multiplyScalar(2.5);
  brake = [-1, 1].map((s) => lamp(red, 0.34, s * w * 0.45, sleek ? 0.55 : G.tailY - 0.06, rear + 0.02));
  [left, right] = [-1, 1].map((s) => [lamp(amber, 0.2, s * w, sleek ? 0.62 : G.tailY, rear + 0.03), lamp(amber, 0.14, s * w * 0.9, 0.46, front)]);

  // tread blocks, one instanced mesh per wheel so they spin with it
  const block = new THREE.BoxGeometry(0.22, 0.02, 0.05), rubber = new THREE.MeshStandardMaterial({ color: 0x2b2c30, roughness: 0.95 });
  const dummy = new THREE.Object3D();
  for (const wheel of car.userData.wheels) {
    if (wheel.spin.userData.tread) continue;
    const tread = new THREE.InstancedMesh(block, rubber, 28);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      dummy.position.set(0, Math.cos(a) * G.wheelR, Math.sin(a) * G.wheelR);
      dummy.rotation.set(a, 0, 0);
      dummy.updateMatrix();
      tread.setMatrixAt(i, dummy.matrix);
    }
    wheel.spin.add((wheel.spin.userData.tread = tread));
  }
}

function shiftSound({ ctx, master }) {
  if (!ctx || !master || ctx.state !== "running") return;
  const t = ctx.currentTime, osc = ctx.createOscillator(), vol = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(190, t);
  osc.frequency.exponentialRampToValueAtTime(55, t + 0.14);
  vol.gain.setValueAtTime(0.18, t);
  vol.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(vol).connect(master);
  osc.start(t);
  osc.stop(t + 0.17);
}

export function updateCarFx(game) {
  if (!game.player?.userData?.wheels) return;
  if (game.player !== owner) build(game);
  const playing = game.state === "playing";
  const braking = playing && (game.input.down || game.input.hand || (game.tilt?.pitch || 0) < -0.1);
  brake.forEach((m) => (m.visible = braking));
  const blink = Math.floor(performance.now() / 260) % 2 === 0;
  const steer = playing ? game.steerInput : 0;
  left.forEach((m) => (m.visible = blink && steer < -0.3));
  right.forEach((m) => (m.visible = blink && steer > 0.3));
  if (playing && game.gear !== gear) shiftSound(game.sound);
  gear = game.gear;
  if (game.shields < shields)
    game.particles?.emit(game.playerX || 0, 0.7, -1.2, 45, { color: [1, 0.7, 0.2], spread: 9, up: 6, size: 6, life: 0.6, gravity: 14, alpha: 1 });
  shields = game.shields;
}
