// minimap + RPM bar, and gamepad input
let box = null, map = null, rpm = null, held = {};

export function removeHud() {
  box?.remove();
  box = null;
}

function gamepad(game) {
  const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (!pad) return;
  const pressed = (i) => !!pad.buttons[i]?.pressed;
  const now = {
    left: pad.axes[0] < -0.3 || pressed(14),
    right: pad.axes[0] > 0.3 || pressed(15),
    up: pressed(7) || pressed(0),
    down: pressed(6) || pressed(1),
    hand: pressed(2),
  };
  // only report changes, so the keyboard keeps working alongside
  for (const [k, v] of Object.entries(now)) if (!!held[k] !== v) game.input[k] = v;
  held = now;
}

export function updateHud(game, bendValue) {
  gamepad(game);
  if (game.state !== "playing") return removeHud();
  if (!box) {
    box = document.body.appendChild(document.createElement("div"));
    box.style.cssText = "position:fixed;right:8px;top:128px;transform:scale(0.8);transform-origin:top right;z-index:20;pointer-events:none;text-align:center";
    map = box.appendChild(document.createElement("canvas"));
    map.width = 90;
    map.height = 100;
    map.style.cssText = "display:block;background:#05070fbb;border:1px solid #19d3ff;border-radius:12px";
    rpm = box.appendChild(document.createElement("canvas"));
    rpm.width = 90;
    rpm.height = 18;
  }
  const c = map.getContext("2d");
  c.clearRect(0, 0, 90, 100);
  // road ahead, with the same curve as the 3D road
  const at = (x, z) => [45 + (x + bendValue * z * z) * 0.9, 82 + z * 0.4];
  c.strokeStyle = "#ffffff55";
  c.lineWidth = 2;
  for (const side of [-12, 12]) {
    c.beginPath();
    for (let z = 20; z >= -200; z -= 10) c.lineTo(...at(side, z));
    c.stroke();
  }
  const dot = (x, z, color) => {
    c.fillStyle = color;
    c.fillRect(...at(x, z).map((v) => v - 3), 6, 6);
  };
  for (const t of game.traffic || []) if (t.active && t.z > -200 && t.z < 20) dot(t.x, t.z, "#ffc21a");
  dot(game.playerX || 0, 0, "#19d3ff");
  const r = rpm.getContext("2d");
  r.clearRect(0, 0, 90, 18);
  for (let i = 0; i < 12; i++) {
    r.fillStyle = i / 12 < (game.rpm || 0) ? (i > 8 ? "#ff2a3c" : "#19d3ff") : "#ffffff22";
    r.fillRect(i * 7.5, 2, 5, 8);
  }
  r.fillStyle = "#fff";
  r.font = "bold 8px system-ui";
  r.textAlign = "center";
  r.fillText(Math.round((game.rpm || 0) * 8000) + " RPM", 45, 18);
}
