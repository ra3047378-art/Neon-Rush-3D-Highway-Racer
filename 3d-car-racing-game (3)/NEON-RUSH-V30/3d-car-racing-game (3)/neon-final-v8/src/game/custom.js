// Dashboard Customize: koi bhi ek button ya HUD hissa alag se khiskao, chhota-bada karo
const KEY = "neonrush.dash";
let data = {};
try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
let btn, ui, sheet, sel = null, drag = null;
const el = (tag, parent, text = "") => {
  const e = parent.appendChild(document.createElement(tag));
  e.textContent = text;
  return e;
};
const save = () => {
  sheet.textContent = Object.entries(data)
    .map(([k, v]) => `${k}{translate:${v.x}vw ${v.y}vh;scale:${v.s};}`).join("\n");
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
};
function path(e) {
  const parts = [];
  while (e && e !== document.body) {
    if (e.id && e.id !== "root") return ["#" + e.id, ...parts].join(" > ");
    const same = [...e.parentElement.children].filter((c) => c.tagName === e.tagName);
    parts.unshift(`${e.tagName.toLowerCase()}:nth-of-type(${same.indexOf(e) + 1})`);
    e = e.parentElement;
  }
  return ["body", ...parts].join(" > ");
}
// ungli ke neeche wala sabse chhota hissa: button, ya HUD ka ek box
function pick(x, y) {
  for (let e of document.elementsFromPoint(x, y)) {
    if (ui.contains(e) || ["CANVAS", "HTML", "BODY"].includes(e.tagName)) continue;
    const button = e.closest("button,input,h1,#music-bar");
    if (button) return button;
    if (e.getBoundingClientRect().width > innerWidth * 0.45) continue;
    while (e.parentElement && e.parentElement.getBoundingClientRect().width < innerWidth * 0.3 &&
      e.parentElement.getBoundingClientRect().height < innerHeight * 0.45) e = e.parentElement;
    return e;
  }
  return null;
}
function open() {
  ui = el("div", document.body);
  ui.style.cssText = "position:fixed;inset:0;z-index:260;touch-action:none;user-select:none";
  const force = el("style", ui, "#root *,#music-bar{pointer-events:auto!important}.screen:not(.menu){background:none!important;backdrop-filter:none!important}");
  const paused = !document.querySelector(".screen.menu");
  if (paused) force.textContent += ".screen{visibility:hidden}";
  const bar = el("div", ui);
  bar.style.cssText = "position:absolute;left:50%;top:45%;transform:translateX(-50%);display:flex;gap:6px;background:#05070fee;padding:8px;border-radius:12px";
  const action = (label, fn) => {
    const b = el("button", bar, label);
    b.style.cssText = "border:0;border-radius:9px;padding:8px 11px;font:800 13px system-ui";
    b.onclick = fn;
  };
  const resize = (d) => {
    if (!sel) return;
    const v = (data[sel] ||= { x: 0, y: 0, s: 1 });
    v.s = Math.round(Math.max(0.5, Math.min(2, v.s + d)) * 10) / 10;
    save();
  };
  action("➖", () => resize(-0.1));
  action("➕", () => resize(0.1));
  if (!paused) {
    action("▲", () => document.querySelector(".screen.menu").scrollBy(0, -innerHeight / 2));
    action("▼", () => document.querySelector(".screen.menu").scrollBy(0, innerHeight / 2));
  }
  action("↺ Reset", () => { data = {}; save(); });
  action("✔ Done", () => { mark(null); ui.remove(); ui = null; });
  ui.onpointerdown = (ev) => {
    if (bar.contains(ev.target)) return;
    const t = pick(ev.clientX, ev.clientY);
    if (!t) return;
    mark(t);
    sel = path(t);
    const v = (data[sel] ||= { x: 0, y: 0, s: 1 });
    drag = { px: ev.clientX, py: ev.clientY, x: v.x, y: v.y, r: t.getBoundingClientRect() };
    ui.setPointerCapture(ev.pointerId);
  };
  ui.onpointermove = (ev) => {
    if (!drag) return;
    const fit = (n, a, b) => Math.max(Math.min(0, a), Math.min(Math.max(0, b), n));
    data[sel].x = drag.x + (fit(ev.clientX - drag.px, -drag.r.left, innerWidth - drag.r.right) / innerWidth) * 100;
    data[sel].y = drag.y + (fit(ev.clientY - drag.py, -drag.r.top, innerHeight - drag.r.bottom) / innerHeight) * 100;
    save();
  };
  ui.onpointerup = ui.onpointercancel = () => (drag = null);
}
let marked;
function mark(t) {
  if (marked) marked.style.outline = "";
  marked = t;
  if (t) t.style.outline = "3px dashed #ffd23f";
}
export function customTick(game) {
  if (!btn) {
    sheet = el("style", document.head);
    save();
    btn = el("button", document.body, "⚙ Dashboard Customize");
    btn.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:65;border:0;border-radius:14px;padding:5px 9px;font:800 10px system-ui;background:#19d3ff;color:#000";
    btn.onclick = open;
  }
  btn.style.display = !ui && (game.state === "menu" || game.state === "paused") ? "" : "none";
}
