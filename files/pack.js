// naam, naye map, missions aur power-ups
import * as THREE from "three";
import { coastTick } from "./coast.js";
import { CAR_PRESETS } from "./car.js";
import { ownedCars, priceOf } from "./collection.js";
import { customTick } from "./custom.js";
import { moreTick } from "./more.js";
const get = (k, d) => { try { return localStorage.getItem("neonrush." + k) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem("neonrush." + k, v); } catch {} };
const MAPS = { coast: "🌊 Samundar", city: "🏙 Sheher", hills: "⛰ Pahad", desert: "🏜 Registan", night: "🌙 Raat" };
const MISSIONS = [
  ["2 km bina takkar chalao", 1000, (g) => g.distance >= 2000 && g.shields >= 3],
  ["10 near miss karo", 1500, (g) => g.nearMisses >= 10],
  ["250 km/h ki speed pakdo", 1500, (g) => g.speed * 2.2 >= 250],
  ["Ek race mein 5 km chalao", 2500, (g) => g.distance >= 5000],
  ["Police se 3000 m tak bacho", 4000, (g) => g.settings.mode === "police" && g.distance >= 3000],
];
let map = get("map", "coast"), level = Number(get("mission", 0)) || 0;
let btn, panel, tag, scenery, applied, sand, grass, nextPower = 500;

const el = (type, css, parent = document.body, text = "") => {
  const e = parent.appendChild(document.createElement(type));
  e.style.cssText = css;
  e.textContent = text;
  return e;
};
const pill = "border:0;border-radius:20px;padding:8px 14px;font:800 13px system-ui;cursor:pointer;";

function openPanel() {
  panel?.remove();
  panel = el("div", "position:fixed;inset:0;z-index:250;background:#05070ff2;color:#fff;display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px;overflow:auto;font:700 14px system-ui");
  const name = el("input", "padding:8px 12px;border-radius:10px;border:0;font:700 14px system-ui;text-align:center;flex-shrink:0", panel);
  Object.assign(name, { placeholder: "Apna naam likhein", maxLength: 12, value: get("name", "") });
  name.oninput = () => set("name", name.value.trim());
  const row = el("div", "display:flex;gap:8px;flex-wrap:wrap;justify-content:center", panel);
  for (const [id, label] of Object.entries(MAPS))
    el("button", pill + (id === map ? "background:#ff3b4e;color:#fff" : "background:#dde;color:#000"), row, label).onclick = () => {
      set("map", (map = id));
      openPanel();
    };
  MISSIONS.forEach(([text, reward], i) =>
    el("div", "opacity:" + (i > level ? 0.45 : 1), panel, `${i < level ? "✅" : i === level ? "🎯" : "🔒"} Level ${i + 1}: ${text} · ${reward} 🪙`));
  el("button", pill + "background:#19d3ff;color:#000", panel, "✔ Ho gaya").onclick = () => { panel.remove(); panel = null; };
}

function buildScenery(kind) {
  const group = new THREE.Group();
  const hills = kind === "hills";
  const geo = new THREE.ConeGeometry(1, 1, hills ? 7 : 4);
  const mat = new THREE.MeshLambertMaterial({ color: hills ? 0x56705a : 0xd9a55b, flatShading: true });
  for (let i = 0; i < 28; i++) {
    const h = hills ? 22 + (i % 5) * 7 : 9 + (i % 4) * 4;
    const w = h * (hills ? 0.8 : 1.1);
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(w, h, w);
    m.position.set((i % 2 ? 1 : -1) * (w + 22 + (i % 3) * 8), h / 2 - 0.5, -i * 22);
    group.add(m);
  }
  return group;
}

function applyMap(game) {
  const w = game.world;
  if (!w?.ground || applied === map) return;
  applied = map;
  grass = grass || w.ground.material;
  sand = sand || new THREE.MeshLambertMaterial({ color: 0xc9a15f });
  w.ground.material = map === "desert" ? sand : grass;
  if (w.buildings) w.buildings.visible = map === "city" || map === "night";
  if (w.trees) w.trees.visible = map !== "desert" && map !== "coast";
  if (w.palms) w.palms.visible = map !== "hills";
  scenery?.removeFromParent();
  scenery = map === "hills" || map === "desert" ? buildScenery(map) : null;
  if (scenery) game.scene.add(scenery);
  const canvas = document.querySelector(".game-canvas");
  if (canvas) canvas.style.filter = map === "night" ? "brightness(0.55) saturate(1.3) hue-rotate(-12deg)" : "";
}

// level paar karne par ek nayi car muft
function giftCar(game) {
  const owned = ownedCars(game.settings);
  const car = CAR_PRESETS.filter((c) => !owned.includes(c.id)).sort((a, b) => priceOf(a) - priceOf(b))[0];
  if (!car) return "";
  try { localStorage.setItem("neonrush.owned", JSON.stringify([...owned, car.id])); } catch {}
  return " + NAYI CAR " + (car.name || car.id);
}
let horn, audio, dailyDone = false;
function beep() {
  audio ||= new AudioContext();
  audio.resume();
  for (const f of [370, 466]) {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = "square";
    o.frequency.value = f;
    g.gain.value = 0.08;
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + 0.45);
  }
}

export function packTick(game) {
  coastTick(game, map === "coast");
  customTick(game);
  moreTick(game);
  if (!horn) {
    horn = el("button", "position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:45;border:0;border-radius:18px;padding:6px 14px;font-size:18px;background:#0008", document.body, "📯");
    horn.onpointerdown = beep;
  }
  horn.style.display = game.state === "playing" ? "" : "none";
  applyMap(game);
  if (scenery) for (const [i, m] of scenery.children.entries()) m.position.z = ((game.distance - i * 22) % 616 + 616) % 616 - 560;
  if (!btn) {
    btn = el("button", pill + "position:fixed;top:8px;right:8px;z-index:65;background:#ffd23f;color:#000", document.body, "⭐ Naam · Map · Level");
    btn.onclick = openPanel;
    tag = el("div", "position:fixed;left:50%;bottom:4px;transform:translateX(-50%);z-index:45;color:#fff;font:800 12px system-ui;text-shadow:0 1px 4px #000;pointer-events:none");
  }
  btn.style.display = game.state === "menu" ? "" : "none";
  const playing = game.state === "playing";
  tag.style.display = playing ? "" : "none";
  if (!playing) {
    if (game.state === "countdown" || game.state === "menu") nextPower = 500;
    return;
  }
  const mission = MISSIONS[level];
  tag.textContent = `${get("name", "") || "Player"}${mission ? " · 🎯 " + mission[0] : ""}`;
  if (mission && mission[2](game)) {
    set("mission", ++level);
    game.totalCoins += mission[1];
    try { localStorage.setItem("racer-coins", String(game.totalCoins)); } catch {}
    game._toast(`LEVEL ${level} PAAR! +${mission[1]}${giftCar(game)}`, "lvl");
  }
  // daily challenge: har din alag doori, ek baar inaam
  const day = new Date().toDateString();
  const target = 1500 + (new Date().getDate() % 5) * 500;
  dailyDone = get("daily", "") === day;
  if (!dailyDone && game.distance >= target) {
    set("daily", day);
    game.totalCoins += 2000;
    try { localStorage.setItem("racer-coins", String(game.totalCoins)); } catch {}
    game._toast("DAILY CHALLENGE PURA! +2000", "lvl");
  }
  if (!dailyDone) tag.textContent += ` · 📅 Aaj: ${target} m`;
  // har 500 m par ek muft power-up
  if (game.distance >= nextPower) {
    nextPower += 500;
    const r = Math.floor(Math.random() * 3);
    if (r === 0 && game.shields < 3) game.shields++;
    else if (r === 1) game.invuln = 6;
    else game.boost = 4;
    game._toast(r === 0 ? "🛡 SHIELD" : r === 1 ? "👻 6s TAKKAR-PROOF" : "🔥 NITRO", "nitro");
  }
}
