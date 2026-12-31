// timed race modes layered on the endless road: countdown (the game's own), progress, finish, reward, replay
import * as THREE from "three";

export const MODES = [
  ["free", "ENDLESS"],
  ["cruise", "FREE DRIVE"],
  ["drag", "DRAG 800M"],
  ["time", "TIME TRIAL"],
  ["check", "CHECKPOINT"],
  ["drift", "DRIFT 60S"],
  ["speed", "SPEED 30S"],
  ["police", "🚓 POLICE"],
];
const DRAG = 800, TRIAL = 2000, GAP = 400;
let hud = null, panel = null;

// police ki gaadi: simple boxes se bani
let cop = null;
function copCar() {
  if (cop) return cop;
  cop = new THREE.Group();
  const box = (w, h, d, color, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    cop.add(m);
    return m;
  };
  box(1.9, 0.6, 4.2, 0x111827, 0, 0.65, 0);
  box(1.7, 0.55, 2, 0xf3f4f6, 0, 1.2, 0.2);
  for (const x of [-0.95, 0.95]) for (const z of [-1.4, 1.4]) box(0.3, 0.7, 0.8, 0x050505, x, 0.35, z);
  cop.userData.red = box(0.6, 0.22, 0.4, 0xff2233, -0.4, 1.6, 0.2);
  cop.userData.blue = box(0.6, 0.22, 0.4, 0x2266ff, 0.4, 1.6, 0.2);
  return cop;
}

const el = (css) => {
  const d = document.createElement("div");
  d.style.cssText = css;
  document.body.appendChild(d);
  return d;
};
const clear = () => {
  hud?.remove();
  panel?.remove();
  hud = panel = null;
};

// called every rendered frame so overlays never outlive the race
export function watchModes(game) {
  if (cop?.parent && game.state !== "playing" && game.state !== "paused") cop.removeFromParent();
  if (panel && game.state !== "paused") clear();
  if (hud && game.state !== "playing" && game.state !== "paused") clear();
}

export function stepMode(game, dt) {
  const mode = game.settings.mode || "free";
  if (mode === "free" || mode === "cruise" || game.state !== "playing") return;
  const run = game.run || (game.run = { t: 0, points: 0, limit: 20, next: GAP, done: false });
  if (run.done) return;
  run.t += dt;
  if (game.drifting) run.points += 100 * dt;
  const d = game.distance;
  let info = "", result = null;
  // medal times or scores: gold, silver
  const timed = (gold, silver) => (run.t <= gold ? "GOLD" : run.t <= silver ? "SILVER" : "BRONZE");
  if (mode === "drag" || mode === "time") {
    const goal = mode === "drag" ? DRAG : TRIAL;
    info = `${run.t.toFixed(1)}s · ${Math.max(0, Math.ceil(goal - d))} m to finish`;
    if (d >= goal) result = [mode === "drag" ? timed(14, 18) : timed(36, 46), run.t.toFixed(2) + " s", run.t, false];
  } else if (mode === "check") {
    if (d >= run.next && run.next < TRIAL) {
      run.next += GAP;
      run.limit += 10;
      game.sound.pickup();
    }
    const left = run.limit - run.t;
    info = `⏱ ${Math.max(0, left).toFixed(1)}s · checkpoint ${Math.max(0, Math.ceil(run.next - d))} m`;
    if (d >= TRIAL) result = [timed(36, 46), run.t.toFixed(2) + " s", run.t, false];
    else if (left <= 0) result = ["TIME UP", Math.floor(d) + " m", null, false];
  } else if (mode === "police") {
    if (run.gap == null) Object.assign(run, { gap: 60, shields: game.shields });
    // 4 second baad peecha shuru: 140 km/h se dheere chale to police paas aati hai
    if (run.t > 4) run.gap += Math.max(-12, Math.min(6, (game.speed - 64) * 0.25)) * dt;
    if (game.shields < run.shields) run.gap -= 22; // takkar
    run.shields = game.shields;
    run.gap = Math.min(100, run.gap);
    const car = copCar();
    if (!car.parent) game.scene.add(car);
    const x = car.position.x + (game.playerX + (run.gap < 8 ? 0 : 3.3) - car.position.x) * Math.min(1, dt * 2.5);
    car.position.set(x, 0, 0.5 + run.gap * 0.14); // paas aate hi screen par dikhe
    const on = Math.floor(run.t * 6) % 2 === 0;
    car.userData.red.visible = on;
    car.userData.blue.visible = !on;
    info = `🚓 POLICE ${Math.max(0, Math.ceil(run.gap))} m peeche · bachne ko ${Math.max(0, Math.ceil(3000 - d))} m`;
    if (run.gap <= 0) result = ["PAKDE GAYE", Math.floor(d) + " m", null, true];
    else if (d >= 3000) result = ["GOLD", "Police se bach gaye!", null, true];
  } else if (mode === "speed") {
    run.top = Math.max(run.top || 0, Math.round(game.speed * 2.2));
    const left = 30 - run.t;
    info = `⏱ ${Math.max(0, left).toFixed(0)}s · TOP ${run.top} km/h`;
    if (left <= 0) result = [run.top >= 300 ? "GOLD" : run.top >= 250 ? "SILVER" : "BRONZE", run.top + " km/h", run.top, true];
  } else {
    const left = 60 - run.t;
    info = `⏱ ${Math.max(0, left).toFixed(0)}s · DRIFT ${Math.floor(run.points)}`;
    if (left <= 0) {
      const p = Math.floor(run.points);
      result = [p >= 1500 ? "GOLD" : p >= 800 ? "SILVER" : p >= 300 ? "BRONZE" : "TRY AGAIN", p + " points", p >= 300 ? p : null, true];
    }
  }
  if (!hud) hud = el("position:fixed;top:78px;left:50%;transform:translateX(-50%);z-index:50;background:#000b;color:#fff;padding:8px 18px;border-radius:20px;font:800 16px system-ui;pointer-events:none;white-space:nowrap");
  hud.textContent = info;
  // no countdown strip in drag and time trial
  hud.hidden = mode === "drag" || mode === "time";
  if (result) finish(game, mode, run, result);
}

function finish(game, mode, run, [medal, text, score, higher]) {
  run.done = true;
  const reward = { GOLD: 2500, SILVER: 1500, BRONZE: 800 }[medal] || 0;
  let best = null;
  try {
    const key = "neonrush.best." + mode;
    best = Number(localStorage.getItem(key)) || null;
    if (score != null && (best == null || (higher ? score > best : score < best))) localStorage.setItem(key, String((best = score)));
    game.totalCoins += reward;
    localStorage.setItem("racer-coins", String(game.totalCoins));
  } catch (e) {}
  game.pause();
  clear();
  panel = el("position:fixed;inset:0;z-index:100;background:#05070f;color:#fff;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;font:800 20px system-ui");
  const bestText = best == null ? "" : `BEST ${higher ? Math.floor(best) + (mode === "speed" ? " km/h" : " points") : best.toFixed(2) + " s"}`;
  for (const line of [medal, text, `+${reward} 🪙`, bestText]) panel.appendChild(document.createElement("div")).textContent = line;
  for (const [label, act] of [["REPLAY", () => game.restart()], ["MENU", () => game.quitToMenu()]]) {
    const b = panel.appendChild(document.createElement("button"));
    b.textContent = label;
    b.style.cssText = "padding:12px 40px;border-radius:30px;border:0;background:#19d3ff;color:#000;font:800 16px system-ui;cursor:pointer";
    b.onclick = () => {
      clear();
      act();
    };
  }
}
