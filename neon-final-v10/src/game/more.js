// multiplayer, online leaderboard, ghost, boss, ramp jump, graphics
import * as THREE from "three";
import { Peer } from "peerjs";

// Firebase Realtime Database ka link yahan likhein (aakhir mein / nahi)
const LEADERBOARD_URL = "https://neon-rush-3c57b-default-rtdb.asia-southeast1.firebasedatabase.app";
const GOAL = 2000;

const get = (k, d) => { try { return localStorage.getItem("neonrush." + k) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem("neonrush." + k, v); } catch {} };
let rival = get("rival", "none"), gfx = get("gfx", "auto");
let btn, panel, hud, other, ramp, peer, conn, friend = null, status = "";
let t = 0, last = 0, rec = [], ghost = [], won = false, running = false, rampAt = 400, sent = 0, air = -1;

const el = (tag, parent, text = "", css = "") => {
  const e = parent.appendChild(document.createElement(tag));
  e.textContent = text;
  e.style.cssText = css;
  return e;
};
const B = "border:0;border-radius:14px;padding:8px 12px;font:800 13px system-ui;";

function link(c) {
  conn = c;
  c.on("open", () => { status = "✅ Dost jud gaya! Dono Start Race dabayein."; draw(); });
  c.on("data", (m) => (friend = m));
  c.on("close", () => { status = "Dost chala gaya."; conn = friend = null; draw(); });
}
function room(code) {
  peer?.destroy();
  conn = friend = null;
  const mine = code || String(1000 + Math.floor(Math.random() * 9000));
  peer = new Peer(code ? undefined : "neonrush-" + mine);
  status = "Jud rahe hain...";
  peer.on("open", () => {
    if (code) link(peer.connect("neonrush-" + code));
    else { status = "Room code: " + mine + " (dost ko bhejein)"; peer.on("connection", link); }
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
  const pick = (r, label, on, fn) => (el("button", r, label, B + (on ? "background:#ff3b4e;color:#fff" : "")).onclick = fn);
  el("div", panel, `Race kiske saath (${GOAL} m)`);
  const a = row();
  for (const [id, label] of [["none", "Akele"], ["ghost", "👻 Ghost"], ["boss", "😈 Boss"], ["friend", "👥 Dost"]])
    pick(a, label, rival === id, () => { set("rival", (rival = id)); draw(); });
  if (rival === "friend") {
    const f = row();
    pick(f, "Room banao", false, () => room());
    const code = el("input", f, "", "width:90px;border-radius:10px;border:0;text-align:center");
    code.placeholder = "Code";
    code.inputMode = "numeric";
    pick(f, "Judo", false, () => code.value.trim() && room(code.value.trim()));
    el("div", panel, status);
  }
  el("div", panel, "Graphics");
  const g = row();
  for (const [id, label] of [["auto", "Auto"], ["low", "Low"], ["mid", "Medium"], ["high", "High"]])
    pick(g, label, gfx === id, () => { set("gfx", (gfx = id)); if (id === "auto") location.reload(); else draw(); });
  const list = el("div", panel, "", "text-align:center");
  const c = row();
  pick(c, "🏆 Leaderboard", false, () => board(list));
  pick(c, "✔ Ho gaya", false, () => { panel.remove(); panel = null; });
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
    btn = el("button", document.body, "🏁 Race · Graphics", B + "position:fixed;right:8px;top:48px;z-index:65;background:#19d3ff");
    btn.onclick = () => {
      panel = el("div", document.body, "", "position:fixed;inset:0;z-index:255;background:#05070ff5;color:#fff;display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px;overflow:auto;font:700 14px system-ui");
      draw();
    };
    hud = el("div", document.body, "", "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:45;color:#ffd23f;font:800 14px system-ui;text-shadow:0 1px 4px #000;pointer-events:none");
    other = car(0x8b5cf6);
    ramp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 5), new THREE.MeshBasicMaterial({ color: 0xffb020 }));
    ramp.rotation.x = 0.22;
  }
  btn.style.display = game.state === "menu" ? "" : "none";
  const ratio = { low: 0.6, mid: 1, high: Math.min(devicePixelRatio, 2) }[gfx];
  if (ratio && game.renderer && game.dpr !== ratio) game.renderer.setPixelRatio((game.dpr = ratio));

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
    return;
  }
  if (!running) {
    running = true;
    t = 0; rec = []; won = false; rampAt = 400; air = -1;
    try { ghost = JSON.parse(get("ghost", "[]")); } catch { ghost = []; }
  }
  t += dt;
  const d = game.distance;
  while (rec.length < t * 4 && rec.length < 2400) rec.push([Math.round(d), +game.playerX.toFixed(1)]);

  // saamne wali gaadi
  let o = null, label = "";
  if (rival === "ghost") { const s = ghost[Math.floor(t * 4)]; if (s) { o = { d: s[0], x: s[1] }; label = "👻 Ghost"; } }
  else if (rival === "boss") { o = { d: Math.max(0, t - 1) * 68, x: Math.sin(t * 0.7) * 4 }; label = "😈 Boss"; }
  else if (rival === "friend" && friend) { o = friend; label = "👥 " + String(friend.name || "Dost").slice(0, 12); }
  if (conn?.open && now - sent > 80) { sent = now; conn.send({ d, x: game.playerX, name: get("name", "Dost") }); }
  hud.textContent = "";
  if (o) {
    const gap = o.d - d;
    other.userData.mat.color.set(rival === "boss" ? 0xef4444 : 0x8b5cf6);
    if (!other.parent) game.scene.add(other);
    other.position.set(o.x, 0, -gap);
    other.visible = gap > -6 && gap < 250;
    hud.textContent = `${label}: ${Math.abs(Math.round(gap))} m ${gap > 0 ? "aage" : "peeche"}`;
    if (!won && rival !== "ghost" && (d >= GOAL || o.d >= GOAL)) {
      won = true;
      game._toast(d >= o.d ? "🏆 AAP JEET GAYE!" : label + " JEET GAYA", "lvl");
    }
  } else other.removeFromParent();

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
