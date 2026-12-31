import { useState } from "react";
import { CATEGORIES, priceOf } from "../game/collection.js";

const side = (c: any) => {
  const line = (rows: any[]) => rows.map((r) => `${r[0] * 20 + 60},${42 - r[4] * 20}`).join(" ");
  const floor = (rows: any[]) => [...rows].reverse().map((r) => `${r[0] * 20 + 60},${42 - r[3] * 20}`).join(" ");
  return (
    <svg viewBox="0 0 120 46" width="100%">
      <polygon points={line(c.cabin) + " " + floor(c.cabin)} fill="#2a3552" />
      <polygon points={line(c.body) + " " + floor(c.body)} fill="currentColor" />
      {c.axles.map((z: number) => <circle key={z} cx={z * 20 + 60} cy={36} r={c.wheelR * 19} fill="#05070f" stroke="#cfd6e4" />)}
    </svg>
  );
};

export default function Collection({ cars, current, owned, coins, onPick, onClose }: any) {
  const [cat, setCat] = useState("all");
  const [query, setQuery] = useState("");
  const list = cars.filter((c: any) => (cat === "all" || c.cat === cat) && c.name.toLowerCase().includes(query.toLowerCase()));
  return (
    <div style={{ position: "absolute", inset: 0, background: "#05070ff5", pointerEvents: "auto", display: "flex", flexDirection: "column", padding: 12, gap: 8, zIndex: 5 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        <b style={{ color: "#19d3ff" }}>COLLECTION {owned.length}/{cars.length} · 🪙 {coins}</b>
        {[["all", "All"], ...Object.entries(CATEGORIES).map(([k, v]: any) => [k, v[0]])].map(([k, label]) => (
          <button key={k} className={cat === k ? "on" : ""} style={{ padding: "4px 10px", ...(cat === k ? { background: "#19d3ff", color: "#000" } : {}) }} onClick={() => setCat(k)}>{label}</button>
        ))}
        <input style={{ width: 140 }} placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
        <button style={{ padding: "4px 14px", marginLeft: "auto" }} onClick={onClose}>✕</button>
      </div>
      <div style={{ overflowY: "auto", display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 8 }}>
        {list.map((c: any) => {
          const has = owned.includes(c.id);
          return (
            <button key={c.id} data-car={c.id} onClick={() => onPick(cars.indexOf(c))} style={{ padding: 8, border: c.id === current ? "2px solid #19d3ff" : "1px solid #ffffff22" }}>
              <div style={{ color: has ? "#19d3ff" : "#6b7280" }}>{side(c)}</div>
              <div>{c.name.replace(/^NEON\s+/, "")}</div>
              <small style={{ color: has ? "#7dff3a" : "#ffc21a" }}>{has ? "OWNED" : "🔒 " + priceOf(c).toLocaleString()}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}
