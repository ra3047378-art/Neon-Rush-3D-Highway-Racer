import * as THREE from "three";
import { bend, hill } from "./fx.js";

// road shapes [curve, hill], 260 m each
const SHAPES = [[0, 0], [0.0012, 0], [-0.0012, 0.0005], [0.0022, 0], [-0.0022, 0], [0, 0.0009], [0.0034, 0], [0, -0.0007], [-0.0034, 0.0004]];
// [name, ground colour, trees, buildings, palms, extra scenery]
const BIOMES = [
  ["CITY", 0x4b5a48, true, true, true, null],
  ["FOREST", 0x2f5a2a, true, false, false, "forest"],
  ["VILLAGE", 0x6a7a3c, true, false, true, "village"],
  ["DESERT", 0xc9a25e, false, false, false, "desert"],
  ["MOUNTAINS", 0x5f6b55, true, false, false, "mountain"],
];
const BIOME_LENGTH = 700, PERIOD = 80, COPIES = 5;

export function createTerrain(game) {
  const { scene, world } = game;
  const dummy = new THREE.Object3D(), groups = {};
  // one instanced mesh per part, repeated along the road so it can scroll forever
  const scatter = (name, geo, color, count, minX, maxX, y, scale) => {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color }), count * COPIES);
    let seed = name.length * 97 + count;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) {
      const x = (i % 2 ? 1 : -1) * (minX + rnd() * (maxX - minX)), z = rnd() * PERIOD, k = scale * (0.7 + rnd() * 0.6);
      for (let c = 0; c < COPIES; c++) {
        dummy.position.set(x, y * k, z - c * PERIOD);
        dummy.scale.setScalar(k);
        dummy.updateMatrix();
        mesh.setMatrixAt(i * COPIES + c, dummy.matrix);
      }
    }
    mesh.frustumCulled = false;
    if (!groups[name]) scene.add((groups[name] = new THREE.Group()));
    groups[name].add(mesh);
  };
  scatter("forest", new THREE.ConeGeometry(2, 7, 7), 0x1f4d22, 40, 17, 45, 3.5, 1);
  // village houses: walls and roofs share the same seeded positions
  scatter("village", new THREE.BoxGeometry(4, 3, 4), 0xd9c3a0, 10, 20, 34, 1.5, 1);
  scatter("village", new THREE.ConeGeometry(3.4, 2, 4).rotateY(Math.PI / 4).translate(0, 2.5, 0), 0xa8432f, 10, 20, 34, 1.5, 1);
  scatter("desert", new THREE.CapsuleGeometry(0.4, 2.6, 4, 8), 0x3f7a4a, 14, 18, 40, 1.7, 1);
  scatter("desert", new THREE.SphereGeometry(6, 12, 8).scale(1.6, 0.35, 1), 0xd8b36e, 5, 30, 55, 0, 1);
  scatter("mountain", new THREE.ConeGeometry(14, 24, 7), 0x6d6a72, 6, 45, 75, 11, 1);

  return {
    update() {
      const menu = game.state === "garage";
      const d = menu ? 0 : game.distance || 0;
      // ease from one road shape into the next
      const i = Math.floor(d / 260), t = THREE.MathUtils.smoothstep((d % 260) / 260, 0.55, 1);
      const a = SHAPES[(i * 4) % SHAPES.length], b = SHAPES[((i + 1) * 4) % SHAPES.length];
      bend.value = a[0] + (b[0] - a[0]) * t;
      hill.value = a[1] + (b[1] - a[1]) * t;

      const [, ground, trees, buildings, palms, extra] = BIOMES[Math.floor(d / BIOME_LENGTH) % BIOMES.length];
      if (world.trees) world.trees.visible = trees;
      if (world.buildings) world.buildings.visible = buildings;
      if (world.palms) world.palms.visible = palms;
      world.groundMat?.color.set(ground).multiplyScalar(1 - (world.night || 0) * 0.75);
      for (const [name, group] of Object.entries(groups)) {
        group.visible = !menu && name === extra;
        group.position.z = d % PERIOD;
      }
    },
    dispose() {
      for (const group of Object.values(groups)) {
        scene.remove(group);
        group.children.forEach((m) => {
          m.geometry.dispose();
          m.material.dispose();
          m.dispose();
        });
      }
    },
  };
}
