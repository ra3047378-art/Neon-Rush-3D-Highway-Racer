import * as THREE from "three";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";

export const SPORTY = ["gt", "super", "wedge", "velocity", "hyper"];

// smooth surface lofted through cross-sections: [t 0..1 (nose to tail), half width, low, high]
function loft(sections, z0, z1, shape, floor) {
  const curve = new THREE.CatmullRomCurve3(sections.map((s) => new THREE.Vector3(s[1], s[2], s[3])), false, "catmullrom", 0.4);
  const NZ = 90, NR = 48, pos = [], idx = [];
  const sp = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
  for (let i = 0; i <= NZ; i++) {
    const t = i / NZ, z = z0 + (z1 - z0) * t;
    // sections are evenly spaced, so curve parameter = t
    const s = curve.getPoint(t);
    const mid = (s.y + s.z) / 2, h = (s.z - s.y) / 2;
    for (let j = 0; j <= NR; j++) {
      const a = (j / NR) * Math.PI * 2;
      const x = s.x * sp(Math.cos(a), shape);
      let y = mid + h * sp(Math.sin(a), floor ? 0.5 : 0.6);
      if (floor) y = Math.max(y, floor(x, z));
      pos.push(x, y, z);
    }
  }
  for (let i = 0; i < NZ; i++)
    for (let j = 0; j < NR; j++) {
      const a = i * (NR + 1) + j, b = a + NR + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  // close nose and tail
  for (const i of [0, NZ]) {
    const start = i * (NR + 1), c = pos.length / 3;
    let y = 0;
    for (let j = 0; j < NR; j++) y += pos[(start + j) * 3 + 1] / NR;
    pos.push(0, y, i ? z1 : z0);
    for (let j = 0; j < NR; j++) idx.push(c, ...(i ? [start + j, start + j + 1] : [start + j + 1, start + j]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// original designs: nose height, haunch height, tail height, section squareness, rear wing
export const STYLES = {
  gt: { nose: 0.44, haunch: 1.0, tail: 0.9, shape: 0.34, wing: 0 },
  super: { nose: 0.5, haunch: 0.98, tail: 0.86, shape: 0.6, wing: 0 },
  wedge: { nose: 0.4, haunch: 1.04, tail: 0.72, shape: 0.45, wing: 0, fin: true },
  velocity: { nose: 0.46, haunch: 1.0, tail: 0.94, shape: 0.5, wing: 1.3 },
  hyper: { nose: 0.4, haunch: 1.08, tail: 0.96, shape: 0.4, wing: 1.36, fin: true },
};

// a side silhouette extruded across the car, then pinched at nose, tail and roof
function profile(points, half, z0, z1, roof) {
  const shape = new THREE.Shape();
  points(shape);
  let g = new THREE.ExtrudeGeometry(shape, { depth: half * 2 - 0.16, bevelThickness: 0.08, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 4, curveSegments: 24 });
  g.translate(0, 0, -(half - 0.08));
  g.rotateY(-Math.PI / 2); // shape x becomes car z
  g = new TessellateModifier(0.16, 8).modify(g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getZ(i) - z0) / (z1 - z0), y = p.getY(i);
    const nose = 1 - 0.26 * Math.max(0, 1 - t / 0.3) ** 2;
    const tail = 1 - 0.1 * Math.max(0, (t - 0.8) / 0.2) ** 2;
    p.setX(i, p.getX(i) * nose * tail * (1 - roof * Math.max(0, y - 0.55)));
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
  g.computeVertexNormals();
  return g;
}

export function buildSupercar(G, paint, tint, headColor, id) {
  const st = STYLES[id] || STYLES.gt;
  const out = new THREE.Group();
  const z0 = G.axles[0] - 0.85, z1 = G.axles[1] + 0.7, w = G.wheelX + 0.17;
  const add = (geo, m, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    out.add(mesh);
    return mesh;
  };
  const arch = G.wheelR * 1.22;
  const floor = (x, z) => {
    if (Math.abs(x) < G.wheelX - 0.28) return -1;
    for (const a of G.axles) if (Math.abs(z - a) < arch) return G.wheelR + Math.sqrt(arch * arch - (z - a) ** 2);
    return -1;
  };
  paint.userData.keep = true;
  const [fa, ra] = G.axles, r = G.wheelR, gap = arch * 0.98;
  add(profile((c) => {
    c.moveTo(z0, 0.22);
    c.quadraticCurveTo(z0 - 0.02, st.nose, z0 + 0.22, st.nose + 0.04);
    c.quadraticCurveTo(fa - 0.2, 0.9, fa + 0.1, 0.92);
    c.quadraticCurveTo(fa + 0.6, 0.86, -0.3, 0.86);
    c.lineTo(0.7, 0.84);
    c.quadraticCurveTo(ra - 0.2, st.haunch + 0.06, ra + 0.2, st.haunch);
    c.lineTo(z1 - 0.04, st.tail);
    c.lineTo(z1, 0.42);
    c.lineTo(z1 - 0.2, 0.22);
    // underside, with real wheel openings
    c.lineTo(ra + gap, 0.2);
    c.lineTo(ra + gap, r);
    c.absarc(ra, r, gap, 0, Math.PI, false);
    c.lineTo(ra - gap, 0.2);
    c.lineTo(fa + gap, 0.2);
    c.lineTo(fa + gap, r);
    c.absarc(fa, r, gap, 0, Math.PI, false);
    c.lineTo(fa - gap, 0.2);
    c.lineTo(z0, 0.22);
  }, w, z0, z1, 0.12), paint);
  const glass = new THREE.MeshPhysicalMaterial({ color: tint || 0x0b1220, metalness: 0.4, roughness: 0.05, clearcoat: 1 });
  add(profile((c) => {
    c.moveTo(-0.95, 0.8);
    c.quadraticCurveTo(-0.35, 1.28, 0.1, 1.29);
    c.quadraticCurveTo(0.75, 1.24, 1.45, 0.82);
    c.lineTo(-0.95, 0.8);
  }, w * 0.72, z0, z1, 0.55), glass);
  add(profile((c) => {
    c.moveTo(-0.3, 1.21);
    c.quadraticCurveTo(0.1, 1.34, 0.62, 1.21);
    c.quadraticCurveTo(0.15, 1.27, -0.3, 1.21);
  }, w * 0.5, z0, z1, 0.45), paint);
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.55, metalness: 0.4 });
  const head = new THREE.MeshBasicMaterial({ color: new THREE.Color(headColor || 0xdfeeff).multiplyScalar(2) });
  const tail = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff1428).multiplyScalar(1.8) });
  const carbon = new THREE.MeshPhysicalMaterial({ color: 0x17191d, roughness: 0.4, metalness: 0.6, clearcoat: 1 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 1, roughness: 0.2 });
  const box = (bw, bh, bd, m, x, y, z, rz = 0) => {
    add(new THREE.BoxGeometry(bw, bh, bd), m, x, y, z).rotation.z = rz;
  };
  // grille with chrome slats, splitter
  box(w * 0.85, 0.18, 0.1, black, 0, 0.31, z0 - 0.02);
  for (let k = 0; k < 3; k++) box(w * 0.8, 0.012, 0.02, chrome, 0, 0.26 + k * 0.055, z0 - 0.08);
  box(w * 1.8, 0.045, 0.42, carbon, 0, 0.18, z0 + 0.13);
  // light bar, rear panel and diffuser fins
  box(w * 1.45, 0.045, 0.04, tail, 0, st.tail - 0.17, z1 + 0.01);
  box(w * 1.5, 0.22, 0.2, black, 0, 0.38, z1 - 0.07);
  for (let k = -3; k <= 3; k++) box(0.035, 0.16, 0.4, carbon, k * w * 0.2, 0.22, z1 - 0.08);
  if (st.fin) box(0.04, 0.22, 0.9, carbon, 0, 1.14, 0.95);
  for (const s of [-1, 1]) {
    // corner intakes and two-blade LED headlights
    box(w * 0.34, 0.16, 0.12, carbon, s * w * 0.6, 0.29, z0 + 0.02, s * 0.25);
    box(0.36, 0.035, 0.05, head, s * w * 0.48, st.nose + 0.07, z0 + 0.02, s * 0.28);
    box(0.2, 0.025, 0.05, head, s * w * 0.56, st.nose + 0.0, z0 + 0.01, -s * 0.2);
    box(0.22, 0.05, 0.05, tail, s * w * 0.62, st.tail - 0.25, z1 + 0.01, s * 0.35);
    add(new THREE.SphereGeometry(0.11, 20, 12).scale(1.5, 0.7, 1), black, s * (w + 0.08), 0.98, -0.5);
    // side scoop and skirt
    add(new THREE.SphereGeometry(0.3, 24, 14).scale(0.25, 0.75, 1.5), carbon, s * w * 0.9, 0.55, 0.45);
    box(0.09, 0.1, G.axles[1] - G.axles[0] - arch * 2, carbon, s * w * 0.95, 0.22, (G.axles[0] + G.axles[1]) / 2);
    add(new THREE.CylinderGeometry(0.1, 0.11, 0.14, 24, 1, true).rotateX(Math.PI / 2), chrome, s * 0.3, 0.38, z1 + 0.05);
    if (st.wing) box(0.06, st.wing - st.tail + 0.1, 0.16, carbon, s * w * 0.45, (st.wing + st.tail) / 2 - 0.05, z1 - 0.28);
  }
  if (st.wing) box(w * 1.9, 0.055, 0.36, carbon, 0, st.wing, z1 - 0.25);
  // wheel-arch flares, door shut lines, mirror stalks, bonnet vents, lower sills
  const line = new THREE.MeshBasicMaterial({ color: 0x08090b });
  for (const s of [-1, 1]) {
    for (const a of G.axles) {
      const flare = add(new THREE.TorusGeometry(arch + 0.025, 0.045, 8, 32, Math.PI), carbon, s * (w * 0.985), G.wheelR, a);
      flare.rotation.y = Math.PI / 2;
    }
    for (const z of [-0.62, 0.42]) box(0.012, 0.48, 0.016, line, s * (w * 1.005), 0.55, z);
    box(0.014, 0.016, 1.04, line, s * (w * 1.005), 0.32, -0.1);
    box(0.02, 0.025, 0.16, chrome, s * (w * 1.015), 0.7, 0.25);
    box(0.2, 0.035, 0.06, carbon, s * (w - 0.02), 0.95, -0.5, s * 0.25);
    box(0.16, 0.012, 0.34, line, s * w * 0.34, 0.905, G.axles[0] + 0.12);
  }
  return out;
}
