import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PointerEvent as RPointerEvent } from "react";
import TouchControls from "./TouchControls";
import SteeringWheel from "./SteeringWheel";

const ITEMS: Record<string, [string, string]> = {
  left: [".tc-steer .wheelbtn:nth-child(1)", "LEFT"],
  right: [".tc-steer .wheelbtn:nth-child(2)", "RIGHT"],
  hand: [".handbrake", "HANDBRAKE"],
  brake: [".pedal.brake", "BRAKE"],
  gas: [".pedal.gas", "GAS"],
  wheel: [".cockpit-wheel", "STEERING WHEEL"],
};

// main menu ke hisse
const MENU: Record<string, [string, string]> = {
  m_title: [".menu-left > .title", "TITLE"],
  m_btns: [".menu-left > .menu-btns", "START / GARAGE"],
  ...Object.fromEntries(
    ["LEFT-RIGHT SPEED", "CAMERA", "WEATHER", "RACE MODE", "TILT", "VOLUME", "FULLSCREEN"].map((name, i) => [
      "m_" + i,
      [`.menu-left > .seg-group:nth-child(${i + 4})`, name],
    ])
  ),
  m_car: [".menu-right", "CAR CARD"],
  m_music: ["#music-bar", "MUSIC"],
};
const ALL = { ...ITEMS, ...MENU };

/** x, y = screen ka %, s = size */
export type Layout = Record<string, { x: number; y: number; s: number }>;
const KEY = "neon-layout";

export function loadLayout(): Layout {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    return {};
  }
}

export function layoutCss(l: Layout) {
  return Object.entries(l)
    .filter(([k]) => ALL[k])
    .map(([k, v]) => `${k === "m_music" ? "" : ".game-root "}${ALL[k][0]}{translate:${v.x}vw ${v.y}vh;scale:${v.s};}`)
    .join("\n");
}

type Props = {
  layout: Layout;
  onChange: (l: Layout) => void;
  onClose: () => void;
  mode: string;
  setMode: (m: string) => void;
  scale: number;
  wheelScale: number;
  swap: boolean;
};

const noop = () => {};

export default function LayoutEditor({ layout, onChange, onClose, mode, setMode, scale, wheelScale, swap }: Props) {
  const [sel, setSel] = useState(mode === "button" ? "gas" : "wheel");
  const drag = useRef<{ k: string; px: number; py: number; x: number; y: number; r: DOMRect } | null>(null);
  const get = (k: string) => layout[k] || { x: 0, y: 0, s: 1 };

  const save = (l: Layout) => {
    onChange(l);
    try {
      localStorage.setItem(KEY, JSON.stringify(l));
    } catch {
      /* storage band ho to sirf is baar ke liye */
    }
  };

  const down = (e: RPointerEvent) => {
    const t = e.target as Element;
    if (t.closest(".le-bar")) return;
    e.preventDefault();
    e.stopPropagation();
    const k = Object.keys(ITEMS).find((n) => t.closest(ITEMS[n][0]));
    if (!k) return;
    setSel(k);
    drag.current = { k, px: e.clientX, py: e.clientY, x: get(k).x, y: get(k).y, r: t.closest(ITEMS[k][0])!.getBoundingClientRect() };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const move = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    // button screen se bahar na jaye
    const fit = (v: number, min: number, max: number) => Math.max(min, Math.min(Math.max(min, max), v));
    const dx = fit(e.clientX - d.px, -d.r.left, window.innerWidth - d.r.right);
    const dy = fit(e.clientY - d.py, -d.r.top, window.innerHeight - d.r.bottom);
    const x = d.x + (dx / window.innerWidth) * 100;
    const y = d.y + (dy / window.innerHeight) * 100;
    save({ ...layout, [d.k]: { ...get(d.k), x, y } });
  };

  const resize = (step: number) => {
    const s = Math.round(Math.max(0.5, Math.min(2, get(sel).s + step)) * 10) / 10;
    save({ ...layout, [sel]: { ...get(sel), s } });
  };

  return (
    <div
      className="layout-editor"
      onPointerDownCapture={down}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <style>{`.layout-editor ${ITEMS[sel][0]}{outline:3px dashed #ffd23f;}`}</style>
      <TouchControls press={noop} scale={scale} swap={swap} hideSteer={mode !== "button"} />
      {mode !== "button" && <SteeringWheel onAxis={noop} scale={wheelScale} />}
      <div className="le-bar">
        <div>Button ko pakad kar khiskayein · chuna hua: <b>{ITEMS[sel][1]} {Math.round(get(sel).s * 100)}%</b></div>
        <div className="le-row">
          <button className="btn ghost" onClick={() => resize(-0.1)}>➖ Chhota</button>
          <button className="btn ghost" onClick={() => resize(0.1)}>➕ Bada</button>
          <button
            className="btn ghost"
            onClick={() => {
              const next = mode === "button" ? "wheel" : "button";
              setMode(next);
              setSel(next === "button" ? "left" : "wheel");
            }}
          >
            Steering: {mode === "button" ? "◀▶ Button" : "🛞 Wheel"}
          </button>
          <button className="btn ghost" onClick={() => save({})}>↺ Reset</button>
          <button className="btn primary" onClick={onClose}>✔ Done</button>
        </div>
      </div>
    </div>
  );
}

export function MenuEditor({ layout, onChange, onClose }: { layout: Layout; onChange: (l: Layout) => void; onClose: () => void }) {
  const [sel, setSel] = useState("m_btns");
  const [top, setTop] = useState(false);
  const drag = useRef<{ k: string; px: number; py: number; x: number; y: number; r: DOMRect } | null>(null);
  const get = (k: string) => layout[k] || { x: 0, y: 0, s: 1 };

  const save = (l: Layout) => {
    onChange(l);
    try {
      localStorage.setItem(KEY, JSON.stringify(l));
    } catch {
      /* storage band ho to sirf is baar ke liye */
    }
  };

  const down = (e: RPointerEvent) => {
    if ((e.target as Element).closest(".le-bar")) return;
    for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
      const k = Object.keys(MENU).find((n) => el.closest(MENU[n][0]));
      if (!k) continue;
      setSel(k);
      drag.current = { k, px: e.clientX, py: e.clientY, x: get(k).x, y: get(k).y, r: el.closest(MENU[k][0])!.getBoundingClientRect() };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
  };

  const move = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const fit = (v: number, min: number, max: number) => Math.max(Math.min(0, min), Math.min(Math.max(0, max), v));
    const dx = fit(e.clientX - d.px, -d.r.left, window.innerWidth - d.r.right);
    const dy = fit(e.clientY - d.py, -d.r.top, window.innerHeight - d.r.bottom);
    save({ ...layout, [d.k]: { ...get(d.k), x: d.x + (dx / window.innerWidth) * 100, y: d.y + (dy / window.innerHeight) * 100 } });
  };

  const resize = (step: number) => {
    const s = Math.round(Math.max(0.5, Math.min(2, get(sel).s + step)) * 10) / 10;
    save({ ...layout, [sel]: { ...get(sel), s } });
  };
  const scroll = (dir: number) => document.querySelector(".screen.menu")?.scrollBy({ top: dir * window.innerHeight * 0.5 });
  // Reset sirf menu ka, race wale controls waise hi rahenge
  const reset = () => save(Object.fromEntries(Object.entries(layout).filter(([k]) => !MENU[k])));

  return createPortal(
    <div
      className="menu-editor"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <style>{`${MENU[sel][0]}{outline:3px dashed #ffd23f;}`}</style>
      <div className={"le-bar menu-bar" + (top ? " top" : "")}>
        <div>Pakad kar khiskayein · <b>{MENU[sel][1]} {Math.round(get(sel).s * 100)}%</b></div>
        <div className="le-row">
          <button className="btn ghost" onClick={() => resize(-0.1)}>➖</button>
          <button className="btn ghost" onClick={() => resize(0.1)}>➕</button>
          <button className="btn ghost" onClick={() => scroll(-1)}>▲</button>
          <button className="btn ghost" onClick={() => scroll(1)}>▼</button>
          <button className="btn ghost" onClick={() => setTop(!top)}>⇅ Patti</button>
          <button className="btn ghost" onClick={reset}>↺ Reset</button>
          <button className="btn primary" onClick={onClose}>✔ Done</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
