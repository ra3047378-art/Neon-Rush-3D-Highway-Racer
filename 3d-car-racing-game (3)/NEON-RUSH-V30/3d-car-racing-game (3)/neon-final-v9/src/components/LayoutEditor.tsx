import { useRef, useState } from "react";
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
    .filter(([k]) => ITEMS[k])
    .map(([k, v]) => `.game-root ${ITEMS[k][0]}{translate:${v.x}vw ${v.y}vh;scale:${v.s};}`)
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

