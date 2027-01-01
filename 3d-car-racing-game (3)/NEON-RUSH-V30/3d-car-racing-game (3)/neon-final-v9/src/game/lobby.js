import { packTick } from "./pack.js";
// first-run tutorial, daily reward and background music (synthesised, no audio files)
const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const day = (offset = 0) => new Date(Date.now() + offset * 864e5).toDateString();

let volume = Number(read("neonrush.music") ?? 0.4);
let ac = null, gain = null, step = 0, next = 0, slider = null, popup = null, ready = false;

// audio may only start after a tap or key press
function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!ac && AC) {
    ac = new AC();
    gain = ac.createGain();
    gain.connect(ac.destination);
  }
  ac?.resume();
}
["pointerdown", "keydown", "touchend"].forEach((e) => window.addEventListener(e, unlock, true));
document.addEventListener("visibilitychange", () => (document.hidden ? ac?.suspend() : ac?.resume()));

function note(midi, at, len, type, level) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  g.gain.setValueAtTime(level, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + len);
  o.connect(g).connect(gain);
  o.start(at);
  o.stop(at + len);
}

// menu: slow soft chords. race: fast bass and arpeggio
function music(game) {
  if (!ac || ac.state !== "running") return;
  const race = ["playing", "countdown", "crash"].includes(game.state);
  gain.gain.value = game.muted || game.state === "paused" ? 0 : volume;
  if (next < ac.currentTime) next = ac.currentTime + 0.05;
  const len = race ? 0.11 : 0.3;
  while (next < ac.currentTime + 0.25) {
    const root = [45, 41, 48, 43][Math.floor(step / 16) % 4];
    if (race) {
      if (step % 2 === 0) note(root - 12, next, 0.18, "sawtooth", 0.09);
      if (step % 4 === 0) note(24, next, 0.12, "sine", 0.3);
      note(root + [12, 19, 24, 19, 15, 19, 27, 24][step % 8], next, 0.1, "square", 0.03);
    } else {
      if (step % 8 === 0) [0, 7, 15].forEach((n) => note(root + 12 + n, next, 2.3, "triangle", 0.07));
      if (step % 4 === 2) note(root + [31, 27, 36, 34][(step >> 2) % 4], next, 0.7, "sine", 0.05);
    }
    step++;
    next += len;
  }
}

function card(title, lines, label, done) {
  popup = document.createElement("div");
  popup.style.cssText = "position:fixed;inset:0;z-index:300;background:#05070fee;color:#fff;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:safe center;overflow:auto;padding:16px;text-align:center;font:600 15px system-ui";
  const add = (tag, text, css) => {
    const d = popup.appendChild(document.createElement(tag));
    d.textContent = text;
    d.style.cssText = css;
    return d;
  };
  add("div", title, "font-size:24px;font-weight:900;color:#19d3ff");
  lines.forEach((l) => add("div", l, "max-width:520px"));
  add("button", label, "padding:12px 40px;border:0;border-radius:30px;background:#19d3ff;color:#000;font:800 16px system-ui;cursor:pointer").onclick = () => {
    popup.remove();
    popup = null;
    done();
  };
  document.body.appendChild(popup);
}

function tutorial() {
  const touch = "ontouchstart" in window;
  card("KAISE KHELEIN", [
    touch ? "📱 Screen ke buttons ya steering wheel se gaadi chalayein, TILT se phone ghuma kar." : "⌨️ Arrows / WASD: gaadi · Space: handbrake · C: camera · P: pause · M: mute · G: garage",
    "🔵 Road par nitro aur coins uthayein",
    "💚 Hara crystal: 60 second tak accident hua to wahi se dobara chalu",
    "↩️ Mod (curve) par steering se khud gaadi modein, warna gaadi bahar chali jayegi",
    "📷 Camera button se photo mode",
  ], "SHURU KAREIN", () => write("neonrush.tutorial", "1"));
}

// 200, 300 ... 700 coins, then 1500 on the seventh day in a row
function daily(game) {
  const last = read("neonrush.daily");
  if (last === day()) return;
  const streak = last === day(-1) ? (Number(read("neonrush.streak")) % 7) + 1 : 1;
  const reward = streak === 7 ? 1500 : 100 + streak * 100;
  card("DAILY REWARD", [`Din ${streak} / 7`, `+${reward} 🪙`], "CLAIM", () => {
    game.totalCoins = game.getCoins() + reward;
    write("racer-coins", String(game.totalCoins));
    write("neonrush.daily", day());
    write("neonrush.streak", String(streak));
  });
}

export function lobbyTick(game) {
  packTick(game);
  if (!slider) {
    slider = document.createElement("label");
    slider.id = "music-bar";
    slider.style.cssText = "position:fixed;left:50%;bottom:6px;transform:translateX(-50%);z-index:60;display:flex;gap:6px;align-items:center;color:#fff;font:700 12px system-ui;background:#000a;padding:4px 10px;border-radius:20px";
    slider.textContent = "🎵";
    const input = slider.appendChild(document.createElement("input"));
    Object.assign(input, { type: "range", min: 0, max: 1, step: 0.05, value: volume });
    input.style.width = "110px";
    input.oninput = () => write("neonrush.music", String((volume = Number(input.value))));
    document.body.appendChild(slider);
  }
  slider.style.display = ["menu", "paused", "garage"].includes(game.state) ? "flex" : "none";
  if (game.state === "menu" && !popup) {
    if (!read("neonrush.tutorial")) tutorial();
    else if (!ready) {
      daily(game);
      ready = true;
    }
  }
  music(game);
}
