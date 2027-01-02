// multiplayer, online leaderboard, ghost, boss, ramp jump, graphics
import * as THREE from "three";
import { Peer } from "peerjs";
import { createCar } from "./car.js";
import { polish } from "./carlook.js";

// Firebase Realtime Database ka link yahan likhein (aakhir mein / nahi)
const LEADERBOARD_URL = "https://neon-rush-3c57b-default-rtdb.asia-southeast1.firebasedatabase.app";
let GOAL = 2000;
const COLORS = [["a", "#ff3b4e", "#7f0d1c"], ["b", "#22b8ff", "#0a3a70"], ["c", "#34d399", "#065f46"], ["e", "#c084fc", "#581c87"]];
const CHAT = ["👋", "😂", "🔥", "😡", "👍", "Aa jao!", "Bye bye!"];

const get = (k, d) => { try { return localStorage.getItem("neonrush." + k) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem("neonrush." + k, v); } catch {} };
let rival = get("rival", "none"), gfx = get("gfx", "auto");
let btn, panel, hud, other, ramp, peer, status = "";
let t = 0, last = 0, rec = [], ghost = [], won = false, running = false, rampAt = 400, sent = 0, air = -1;

const el = (tag, parent, text = "", css = "") => {
  const e = parent.appendChild(document.createElement(tag));
  e.textContent = text;
  e.style.cssText = css;
  return e;
};
const B = "border:1px solid #ffffff30;border-radius:16px;padding:11px 18px;font:900 14px system-ui;cursor:pointer;background:linear-gradient(180deg,#334155,#111827);color:#fff;";

let links = [], players = {}, finish, result = "", winners = [], chat, say, sayTimer, myId = Math.random().toString(36).slice(2, 7);
const cars = {};
function friendCar(game, id, f) {
  const car = f.car || game.preset.id, color = f.color ?? "#1e90ff";
  if (cars[id]?.key !== car + color) {
    cars[id]?.mesh.removeFromParent();
    cars[id] = { key: car + color, mesh: createCar(car, color, true) };
  }
  polish(cars[id].mesh);
  return cars[id].mesh;
}
function finishLine() {
  const g = new THREE.Group();
  const add = (w, h, d, color, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    g.add(m);
  };
  for (let x = 0; x < 18; x++)
    for (let z = 0; z < 3; z++) add(1, 0.05, 1, (x + z) % 2 ? 0x000000 : 0xffffff, x - 8.5, 0.06, z - 1);
  for (const x of [-9.5, 9.5]) add(0.5, 7, 0.5, 0xff2d55, x, 3.5, 0);
  add(19.5, 1.2, 0.5, 0xff2d55, 0, 7, 0);
  return g;
}
function start() {
  panel?.remove();
  panel = null;
  [...document.querySelectorAll("button")].find((b) => /start race/i.test(b.textContent))?.click();
}
// racing driver: helmet, visor aur suit (SVG)
function driver(c) {
  return `<svg viewBox="0 0 120 140" width="96" height="112">
<defs><radialGradient id="h${c[0]}" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient>
<linearGradient id="v${c[0]}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9be7ff"/><stop offset=".4" stop-color="#1b2a4a"/><stop offset="1" stop-color="#02040a"/></linearGradient></defs>
<path d="M8 140C10 108 30 94 45 90h30c15 4 35 18 37 50z" fill="${c[2]}"/>
<path d="M45 90l15 22 15-22 8 3-18 47H55L37 93z" fill="${c[1]}"/>
<path d="M58 112h4v28h-4z" fill="#e5e7eb"/>
<ellipse cx="60" cy="52" rx="42" ry="45" fill="url(#h${c[0]})"/>
<path d="M22 47c10-14 66-14 76 0 2 16-6 27-16 29-14 3-30 3-44 0-10-2-18-13-16-29z" fill="url(#v${c[0]})" stroke="#111" stroke-width="3"/>
<path d="M30 47c10-8 28-9 40-6" stroke="#fff" stroke-width="4" fill="none" opacity=".55" stroke-linecap="round"/>
<path d="M52 8h16l-2 30H54z" fill="#fff" opacity=".85"/>
<path d="M40 84h40l-6 10H46z" fill="#111827"/></svg>`;
}
function lobby() {
  const row = el("div", panel, "", "display:flex;gap:8px;flex-wrap:wrap;justify-content:center");
  const mates = Object.values(players);
  COLORS.forEach((colors, i) => {
    const p = i ? mates[i - 1] : { name: get("name", "") || "Aap" };
    const c = el("div", row, "", `width:104px;padding:6px;border-radius:16px;text-align:center;background:#0f172a;border:2px solid ${p ? colors[1] : "#334155"};opacity:${p ? 1 : 0.4}`);
    c.innerHTML = driver(colors);
    el("div", c, p ? p.name || "Dost" : "Khali", "font:900 14px system-ui");
  });
}
const send = (m, skip) => links.forEach((c) => c !== skip && c.open && c.send(m));
function chatShow(text) {
  say.textContent = text;
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => (say.textContent = ""), 3000);
}
function link(c, host) {
  links.push(c);
  c.on("open", () => {
    c.send({ type: "hello", id: myId, name: get("name", "Player") });
    // host naye dost ko pehle wale doston ke naam bhejta hai
    if (host) for (const [id, p] of Object.entries(players)) c.send({ type: "hello", id, name: p.name });
    status = "✅ Dost aa gaya! Sab aa jayein to PLAY dabayein.";
    draw();
  });
  c.on("data", (m) => {
    if (host) send(m, c); // baaki doston tak pahunchao
    if (m.type === "go") { GOAL = m.goal; start(); }
    else if (m.type === "chat") chatShow(`${m.name}: ${m.text}`);
    else if (m.id && m.id !== myId) {
      c.friendId ||= m.id;
      players[m.id] = { ...players[m.id], ...m, name: String(m.name || "Dost").slice(0, 12) };
      if (m.type === "hello") draw();
    }
  });
  c.on("close", () => {
    links = links.filter((x) => x !== c);
    // host gaya to sab gaye, warna sirf wahi dost
    for (const id of host ? [c.friendId] : Object.keys(players)) {
      delete players[id];
      cars[id]?.mesh.removeFromParent();
      if (host) send({ type: "left", id }, c);
    }
    status = "Dost chala gaya.";
    draw();
  });
}
function reset() {
  peer?.destroy();
  Object.values(cars).forEach((c) => c.mesh.removeFromParent());
  links = [];
  players = {};
}
function room(code) {
  reset();
  const mine = code || String(1000 + Math.floor(Math.random() * 9000));
  peer = new Peer(code ? undefined : "neonrush-" + mine);
  status = "Jud rahe hain...";
  peer.on("open", () => {
    if (code) link(peer.connect("neonrush-" + code), false);
    else {
      status = `Room code: ${mine} (3 dost tak jud sakte hain)`;
      peer.on("connection", (c) => (links.length < 3 ? link(c, true) : c.on("open", () => c.close())));
    }
    draw();
  });
  peer.on("error", () => { status = "Connect nahi hua. Code aur net check karein."; draw(); });
  rival = "friend";
  draw();
}
async function board(box) {
  if (!LEADERBOARD_URL) return (box.textContent = "Online leaderboard abhi set nahi hai (Firebase link daalna baaki).");
  box.textContent = "Load ho raha hai...";
  try {
    const all = Object.values((await (await fetch(LEADERBOARD_URL + "/scores.json")).json()) || {});
    box.textContent = "";
    all.sort((a, b) => b.dist - a.dist).slice(0, 10)
      .forEach((r, i) => el("div", box, `${i + 1}. ${String(r.name).slice(0, 12)} · ${Number(r.dist)} m`));
  } catch { box.textContent = "Leaderboard load nahi hua."; }
}
function draw() {
  if (!panel) return;
  panel.textContent = "";
  const row = () => el("div", panel, "", "display:flex;gap:6px;flex-wrap:wrap;justify-content:center");
  const pick = (r, label, on, fn) => (el("button", r, label, B + (on ? "background:linear-gradient(90deg,#ff2d55,#ff8a2b);box-shadow:0 0 16px #ff4d4d99" : "")).onclick = fn);
  el("div", panel, "🏁 RACE KISKE SAATH", "font:italic 900 22px system-ui;color:#19d3ff;text-shadow:0 0 14px #19d3ff");
  const a = row();
  for (const [id, label] of [["none", "Akele"], ["ghost", "👻 Ghost"], ["boss", "😈 Boss"], ["friend", "👥 Dost"]])
    pick(a, label, rival === id, () => { set("rival", (rival = id)); draw(); });
  if (rival === "friend") {
    const f = row();
    pick(f, "Room banao", false, () => room());
    const code = el("input", f, "", "width:110px;border-radius:12px;border:2px solid #38bdf8;background:#fff;color:#000;font:900 16px system-ui;text-align:center");
    code.placeholder = "Code";
    code.inputMode = "numeric";
    pick(f, "Judo", false, () => code.value.trim() && room(code.value.trim()));
    el("div", panel, status, "color:#ffd23f");
    lobby();
    const ch = row();
    for (const text of CHAT) pick(ch, text, false, () => { send({ type: "chat", name: get("name", "Dost"), text }); status = "Bheja: " + text; draw(); });
  }
  el("div", panel, "Finish ki doori (room banane wale ki chalegi)");
  const k = row();
  for (const m of [1000, 2000, 5000])
    pick(k, m / 1000 + " km", GOAL === m, () => { GOAL = m; draw(); });
  el("div", panel, "Graphics");
  const g = row();
  for (const [id, label] of [["auto", "Auto"], ["low", "Low"], ["mid", "Medium"], ["high", "High"]])
    pick(g, label, gfx === id, () => { set("gfx", (gfx = id)); if (id === "auto") location.reload(); else draw(); });
  const list = el("div", panel, "", "text-align:center");
  const c = row();
  pick(c, "🏆 Leaderboard", false, () => board(list));
  pick(c, "✖ Band", false, () => { panel.remove(); panel = null; });
  const play = el("button", panel, "▶ PLAY", B + "position:sticky;bottom:0;z-index:2;flex-shrink:0;font-size:24px;padding:12px 64px;background:linear-gradient(90deg,#ff2d55,#ff8a2b);box-shadow:0 0 24px #ff4d4daa");
  play.onclick = () => { send({ type: "go", goal: GOAL }); start(); };
}
function car(color) {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6 });
  for (const [w, h, d, y] of [[1.9, 0.6, 4.2, 0.6], [1.6, 0.5, 2, 1.15]]) {
    const m = group.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)).children.at(-1);
    m.position.y = y;
  }
  group.userData.mat = mat;
  return group;
}

export function moreTick(game) {
  if (!btn) {
    btn = el("button", document.body, "🏁 RACE · GRAPHICS", B + "position:fixed;right:10px;top:52px;z-index:65;font-size:17px;padding:14px 22px;background:linear-gradient(90deg,#0ea5e9,#6366f1);box-shadow:0 0 20px #38bdf8aa");
    btn.onclick = () => {
      panel = el("div", document.body, "", "position:fixed;inset:0;z-index:255;background:radial-gradient(circle at 50% 0,#1b2350,#05070f 70%);color:#fff;display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px;overflow:auto;font:700 14px system-ui");
      draw();
    };
    hud = el("div", document.body, "", "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:45;color:#ffd23f;font:800 14px system-ui;text-shadow:0 1px 4px #000;pointer-events:none");
    other = car(0x8b5cf6);
    ramp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 5), new THREE.MeshBasicMaterial({ color: 0xffb020 }));
    ramp.rotation.x = 0.22;
    say = el("div", document.body, "", "position:fixed;left:50%;top:170px;transform:translateX(-50%);z-index:46;color:#fff;font:900 20px system-ui;text-shadow:0 2px 6px #000;pointer-events:none");
    chat = el("div", document.body, "", "position:fixed;left:50%;top:126px;transform:translateX(-50%);z-index:45;display:flex;gap:10px");
    for (const text of CHAT.slice(0, 5))
      el("button", chat, text, "border:0;border-radius:50%;width:34px;height:34px;background:#0009;font-size:16px").onpointerdown = () => {
        send({ type: "chat", name: get("name", "Dost"), text });
        chatShow("Aap: " + text);
      };
  }
  btn.style.display = game.state === "menu" ? "" : "none";
  const ratio = { low: 0.6, mid: 1, high: Math.min(devicePixelRatio, 2) }[gfx];
  if (ratio && game.renderer && game.dpr !== ratio) game.renderer.setPixelRatio((game.dpr = ratio));

  // dost wali race: road par sirf do gaadi, koi traffic nahi
  const duel = rival === "friend" && links.some((c) => c.open);
  chat.style.display = duel && game.state === "playing" ? "flex" : "none";
  if (duel && game.state !== "menu")
    for (const car of game.traffic || []) { car.active = false; car.mesh.visible = false; }

  const now = performance.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const playing = game.state === "playing";
  hud.style.display = playing ? "" : "none";
  if (game.state === "paused") return;
  if (!playing) {
    // race khatam: ghost aur leaderboard save
    if (running) {
      running = false;
      const dist = Math.floor(game.distance);
      if (dist > Number(get("ghostBest", 0))) { set("ghostBest", dist); set("ghost", JSON.stringify(rec)); }
      if (LEADERBOARD_URL && dist > Number(get("sentBest", 0)))
        fetch(LEADERBOARD_URL + "/scores.json", { method: "POST", body: JSON.stringify({ name: get("name", "Player"), dist }) })
          .then((r) => r.ok && set("sentBest", dist)).catch(() => {});
    }
    other.removeFromParent();
    ramp.removeFromParent();
    Object.values(cars).forEach((c) => c.mesh.removeFromParent());
    finish?.removeFromParent();
    return;
  }
  if (!running) {
    running = true;
    t = 0; rec = []; won = false; result = ""; winners = []; Object.values(players).forEach((p) => (p.d = p.x = undefined)); rampAt = 400; air = -1;
    try { ghost = JSON.parse(get("ghost", "[]")); } catch { ghost = []; }
  }
  t += dt;
  const d = game.distance;
  while (rec.length < t * 4 && rec.length < 2400) rec.push([Math.round(d), +game.playerX.toFixed(1)]);

  // saamne wali gaadi
  let o = null, label = "";
  if (rival === "ghost") { const s = ghost[Math.floor(t * 4)]; if (s) { o = { d: s[0], x: s[1] }; label = "👻 Ghost"; } }
  else if (rival === "boss") { o = { d: Math.max(0, t - 1) * 68, x: Math.sin(t * 0.7) * 4 }; label = "😈 Boss"; }
  
  if (duel && now - sent > 80) { sent = now; send({ id: myId, d, x: game.playerX, name: get("name", "Dost"), car: game.preset.id, color: game.paint.hex }); }
  hud.textContent = "";
  if (o) {
    const gap = o.d - d;
    other.userData.mat.color.set(rival === "boss" ? 0xef4444 : 0x8b5cf6);
    const mesh = other; // boss / ghost
    if (!mesh.parent) game.scene.add(mesh);
    mesh.position.set(o.x, 0, -gap);
    mesh.visible = gap > -6 && gap < 250;
    hud.textContent = `${label}: ${Math.abs(Math.round(gap))} m ${gap > 0 ? "aage" : "peeche"}`;
    if (!won && rival !== "ghost" && (d >= GOAL || o.d >= GOAL)) {
      won = true;
      result = d >= o.d ? "🏆 AAP JEET GAYE!" : label + " JEET GAYA";
      game._toast(result, "lvl");
    }
  } else other.removeFromParent();

  // doston ki gaadiyan
  const lines = [];
  if (duel)
    for (const [id, p] of Object.entries(players)) {
      if (p.d === undefined) continue;
      const gap = p.d - d, mesh = friendCar(game, id, p);
      if (!mesh.parent) game.scene.add(mesh);
      mesh.position.set(p.x, 0, -gap);
      mesh.visible = gap > -6 && gap < 250;
      lines.push(`👥 ${p.name} ${Math.abs(Math.round(gap))} m ${gap > 0 ? "aage" : "peeche"}`);
      if (p.d >= GOAL && !winners.includes(p.name)) winners.push(p.name);
    }
  // finish line: dost wali aur boss race
  if (duel || rival === "boss") {
    finish ||= finishLine();
    if (!finish.parent) game.scene.add(finish);
    finish.position.z = d - GOAL;
    finish.visible = GOAL - d < 300 && d - GOAL < 20;
  } else finish?.removeFromParent();
  if (duel) {
    if (!result && d >= GOAL) {
      const place = winners.length + 1;
      result = place === 1 ? "🏆 AAP JEET GAYE!" : `🏁 Aap ${place} number par aaye`;
      game._toast(result, "lvl");
    }
    hud.textContent = result || `${lines.join(" · ") || "Dost ka intezaar"} · 🏁 ${Math.max(0, Math.ceil(GOAL - d))} m`;
    ramp.removeFromParent();
    return;
  }

  if (air >= 0) {
    air += dt;
    game.player.position.y = air < 1 ? 0.02 + Math.sin(air * Math.PI) * 2.6 : 0.02;
    if (air >= 1) air = -1;
  }

  // ramp: har 400 m par
  const z = d - rampAt;
  if (!ramp.parent) { game.scene.add(ramp); ramp.position.x = 0; }
  ramp.position.set(ramp.position.x, 0.45, z);
  if (z >= -1) {
    if (Math.abs(game.playerX - ramp.position.x) < 2.4) {
      air = 0;
      game.invuln = Math.max(game.invuln, 1.2); // hawa mein takkar nahi
      game.totalCoins += 200;
      try { localStorage.setItem("racer-coins", String(game.totalCoins)); } catch {}
      game._toast("🛫 JUMP! +200", "nitro");
    }
    rampAt += 400;
    ramp.position.x = (Math.floor(Math.random() * 3) - 1) * 3.5;
  }
}
