// car damage, 1-minute revive pickup and photo mode
import * as THREE from "three";

const REVIVE_TIME = 60;
let X = null;

const el = (tag, css, text = "") => {
  const d = document.createElement(tag);
  d.style.cssText = "position:fixed;z-index:60;font:800 14px system-ui;color:#fff;" + css;
  d.textContent = text;
  document.body.appendChild(d);
  return d;
};

function setup(game) {
  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.7),
    new THREE.MeshStandardMaterial({ color: 0x30ff80, emissive: 0x18c060, metalness: 0.6, roughness: 0.25 })
  );
  star.visible = false;
  game.scene.add(star);
  const hud = el("div", "left:50%;top:120px;transform:translateX(-50%);pointer-events:none;text-shadow:0 1px 4px #000;white-space:nowrap");
  const cam = el("button", "right:108px;top:8px;width:36px;height:36px;border-radius:50%;border:0;background:#000a", "📷");
  cam.onclick = () => photo(game);
  const skidGeo = new THREE.PlaneGeometry(0.3, 1).rotateX(-Math.PI / 2);
  const skidMat = new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const skids = Array.from({ length: 240 }, () => {
    const m = new THREE.Mesh(skidGeo, skidMat);
    m.visible = false;
    game.scene.add(m);
    return m;
  });
  X = { game, skids, skid: 0, star, hud, cam, scratches: [] };
  reset();
}

function reset() {
  X.skids?.forEach((m) => (m.visible = false));
  Object.assign(X, { revive: 0, starZ: null, starWait: 600, t: 0, smoke: 0 });
  X.star.visible = false;
  X.scratches.forEach((s) => s.removeFromParent());
  X.scratches = [];
}

export function extrasReset() {
  if (X) reset();
}

// hide our overlays whenever the player is not racing
export function extrasWatch(game) {
  if (!X) return;
  const on = game.state === "playing";
  X.hud.hidden = X.cam.hidden = !on;
  if (game.state === "menu" || game.state === "garage") X.star.visible = false;
}

export function extrasHit(game) {
  if (!X) return;
  const mark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.04, 0.5 + Math.random() * 0.5),
    new THREE.MeshBasicMaterial({ color: 0xb8bcc2, side: THREE.DoubleSide })
  );
  const side = Math.random() > 0.5 ? 1 : -1;
  mark.position.set(side * 1.02, 0.65 + Math.random() * 0.2, Math.random() * 2 - 1);
  mark.rotation.set(1.1 + Math.random() * 0.5, Math.PI / 2, 0, "YXZ");
  game.player.add(mark);
  X.scratches.push(mark);
}

// true if the revive item saved the player, so the run continues from the same spot
export function extrasRevive(game) {
  if (!X || X.revive <= 0) return false;
  X.revive = 0;
  game.shields = 1;
  game.invuln = 3;
  game.speed = 26;
  game._syncShields();
  game._toast("REVIVED!", "nitro");
  return true;
}

export function extrasUpdate(game, dt, dz) {
  if (!X || X.game !== game) setup(game);
  X.t += dt;
  X.revive = Math.max(0, X.revive - dt);

  // tyre marks: scroll with the road, laid under the rear wheels while sliding
  for (const m of X.skids) {
    if (!m.visible) continue;
    m.position.z += dz;
    if (m.position.z > 30) m.visible = false;
  }
  if ((game.drifting || game.slip) && game.speed > 20) {
    const G = game.player.userData.G;
    const yaw = game.player.rotation.y, rear = G.axles[1], half = G.wheelX;
    for (const side of [-half, half]) {
      const m = X.skids[X.skid++ % X.skids.length];
      m.position.set(game.playerX + side * Math.cos(yaw) + rear * Math.sin(yaw), 0.03, rear * Math.cos(yaw) - side * Math.sin(yaw) + dz / 2);
      m.rotation.y = -Math.atan2(game.vx, Math.max(20, game.speed));
      m.scale.z = dz * 1.25 + 0.1;
      m.visible = true;
    }
  }

  // revive pickup on the road
  if (X.starZ === null) {
    X.starWait -= dz;
    if (X.starWait <= 0) {
      X.starZ = -180;
      X.starX = (Math.random() - 0.5) * 7;
    }
  } else {
    X.starZ += dz;
    X.star.visible = true;
    X.star.position.set(X.starX, 1.2, X.starZ);
    X.star.rotation.y += dt * 3;
    const got = Math.abs(X.starZ) < 2.8 && Math.abs(X.starX - game.playerX) < 2;
    if (got) {
      X.revive = REVIVE_TIME;
      game.sound.pickup();
      game._toast("REVIVE 60s", "nitro");
    }
    if (got || X.starZ > 20) {
      X.starZ = null;
      X.star.visible = false;
      X.starWait = 900 + Math.random() * 600;
    }
  }

  // smoke once shields are lost
  X.smoke += dt;
  if (game.shields < 3 && X.smoke > 0.05 * game.shields) {
    X.smoke = 0;
    game.particles.emit(game.playerX, 1, -1.3, 2, { color: [0.35, 0.35, 0.38], spread: 1.5, up: 3, size: 9, life: 0.6, jitter: 0.5 });
  }

  X.hud.textContent = X.revive > 0 ? "💚 REVIVE " + Math.ceil(X.revive) + "s" : "";
}

function photo(game) {
  if (game.state !== "playing") return;
  game.state = "paused"; // freezes the loop without opening the pause menu
  game.sound.stopEngine();
  X.hud.hidden = X.cam.hidden = true;
  const home = game.camera.position.clone();
  const quat = game.camera.quaternion.clone();
  let angle = 0.7;
  const draw = () => {
    const p = game.player.position;
    game.camera.position.set(p.x + Math.sin(angle) * 7, 2.4, p.z + Math.cos(angle) * 7);
    game.camera.lookAt(p.x, 0.7, p.z);
    game.gfx.render();
  };
  const cover = el("div", "inset:0;z-index:200;touch-action:none");
  let last = null;
  cover.onpointerdown = (e) => (last = e.clientX);
  cover.onpointerup = () => (last = null);
  cover.onpointermove = (e) => {
    if (last === null) return;
    angle += (last - e.clientX) * 0.01;
    last = e.clientX;
    draw();
  };
  const button = (label, right, act) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.style.cssText = `position:absolute;bottom:20px;right:${right}px;padding:12px 24px;border:0;border-radius:30px;background:#19d3ff;font:800 14px system-ui`;
    b.onpointerdown = (e) => e.stopPropagation();
    b.onclick = act;
    cover.appendChild(b);
  };
  button("SAVE", 140, () => {
    draw();
    const a = document.createElement("a");
    a.href = game.canvas.toDataURL("image/png");
    a.download = "neon-rush.png";
    a.click();
  });
  button("BACK", 20, () => {
    cover.remove();
    game.camera.position.copy(home);
    game.camera.quaternion.copy(quat);
    game._prev = 0;
    game.state = "playing";
    game.sound.startEngine();
  });
  draw();
}
