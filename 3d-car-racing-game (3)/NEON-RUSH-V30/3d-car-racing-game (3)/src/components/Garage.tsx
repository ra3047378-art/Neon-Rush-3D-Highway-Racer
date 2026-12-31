import { useState } from "react";
import Collection from "./Collection";
import { priceOf } from "../game/collection.js";
import { UPGRADES, lv, perf } from "../game/mods.js";

const css = `
.ng{position:absolute;inset:0;z-index:20;color:#fff;font:italic 800 14px system-ui;pointer-events:none}
.ng button{pointer-events:auto;font:inherit;color:#fff;cursor:pointer;border:1px solid #ffffff33;background:#0b1024dd;border-radius:10px}
.ng .logo{position:absolute;left:2%;top:2%;font-size:clamp(18px,3vw,38px);line-height:.85}.ng .logo b{display:block;color:#ff2fd0;text-shadow:0 0 14px #ff2fd0}
.ng .top{position:absolute;top:3%;left:50%;transform:translateX(-50%);display:flex;gap:8px;white-space:nowrap}.ng .top span{background:#0b1024dd;padding:6px 16px;border-radius:8px}
.ng .menu{position:absolute;left:2%;top:20%;display:flex;flex-direction:column;gap:8px;width:clamp(110px,14vw,210px)}.ng .menu button{padding:clamp(5px,1.4vh,13px) 14px;text-align:left}
.ng .menu button.on,.ng .go{background:#ffc21a!important;color:#111!important;box-shadow:0 0 18px #ffc21a}
.ng .nstats{position:absolute;right:2%;top:17%;width:clamp(150px,19vw,290px);background:#0b1024dd;border-radius:12px;padding:12px;bottom:17%;overflow-y:auto;pointer-events:auto}
.ng .row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px}.ng .row button{padding:5px 9px}.ng .row button.on{background:#ffc21a;color:#111}.ng .row .sw{width:26px;height:26px;padding:0}.ng .row button:disabled{opacity:.5}.ng input{pointer-events:auto;width:100%;padding:6px}
.ng .zoom{position:absolute;white-space:nowrap;transform:translateX(-50%);left:50%;bottom:18%;display:flex;gap:8px}.ng .zoom button{width:38px;height:38px}
.ng .nbar{height:6px;background:#ffffff22;margin:2px 0 8px}.ng .nbar i{display:block;height:100%;background:#19d3ff}
.ng .arrow{position:absolute;right:calc(clamp(150px,19vw,290px) + 4%);top:55%;font-size:44px;width:52px;color:#ff2fd0}.ng .arrow.l{right:auto;left:calc(clamp(110px,14vw,210px) + 4%)}
.ng .cars{position:absolute;left:2%;right:calc(clamp(130px,18vw,270px) + 4%);bottom:3%;display:flex;gap:8px;overflow-x:auto;pointer-events:auto}
.ng .cars button{flex:0 0 clamp(90px,11vw,160px);padding:12px 4px}.ng .cars button.on{border:2px solid #ffc21a;box-shadow:0 0 14px #ffc21a inset}
.ng .go{position:absolute;right:2%;bottom:3%;width:clamp(130px,18vw,270px);padding:14px 0;font-size:clamp(14px,2vw,26px)!important}
.ng .pop{position:absolute;left:50%;bottom:19%;transform:translateX(-50%);background:#0b1024ee;padding:12px;border-radius:12px;display:flex;gap:8px;align-items:center;pointer-events:auto;flex-wrap:wrap;justify-content:center;max-width:70%}
.ng .sw{width:32px;height:32px;border-radius:50%}.ng .sw.on{outline:3px solid #ffc21a}
`;

export default function Garage({ cars, car, paints, paint, coins, owned, onBuyCar, cfg, zoom, onView, onBuy, onMod, onCar, onPaint, onRace, onSettings, onExit }: any) {
  const [tab, setTab] = useState("garage");
  const index = cars.findIndex((c: any) => c.id === car.id);
  const [ask, setAsk] = useState("");
  const [all, setAll] = useState(false);
  const has = owned.includes(car.id);
  const price = priceOf(car);
  const up = perf(cfg);
  const total = UPGRADES.reduce((n: number, u: any) => n + lv(cfg, u[0]), 0);
  const pct = (v: number) => Math.round(Math.max(10, Math.min(100, v)));
  const stats = [
    ["SPEED", pct((car.stats.top / 400) * 100 * up.maxSpeed)],
    ["ACCELERATION", pct((100 - (car.stats.accel - 2) * 12) * up.accel)],
    ["HANDLING", pct(car.stats.handling * 10 * up.grip)],
    ["BRAKING", pct(car.stats.braking * 10 * up.brake)],
    ["GRIP", pct(car.perf.grip * 75 * up.grip)],
    ["NITRO", pct(up.nitro * 25)],
  ];
  const swatches = (label: string, key: string, colors: string[]) => (
    <div className="row">{label}{colors.map((c) => (
      <button key={c} className={"sw" + (cfg[key] === c ? " on" : "")} style={{ background: c }} onClick={() => onMod(key, c)} aria-label={label + " " + c} />
    ))}</div>
  );
  const choices = (label: string, key: string, list: string[], locked = false) => (
    <div className="row">{label}{list.map((v) => (
      <button key={v} disabled={locked} className={cfg[key] === v ? "on" : ""} onClick={() => onMod(key, v)}>{locked ? "🔒 " : ""}{v}</button>
    ))}</div>
  );
  const item = (id: string, label: string, act = () => setTab(id)) => (
    <button className={tab === id ? "on" : ""} onClick={act}>{label}</button>
  );
  return (
    <div className="ng">
      <style>{css}</style>
      <div className="logo">NEON<b>RUSHH</b></div>
      <div className="top"><span>🪙 {coins}</span><span>⭐ Upgrade Lv. {total}</span></div>
      <div className="menu">
        {item("garage", "🚘 GARAGE")}
        {item("race", "🏁 RACE", onRace)}
        {item("cars", "🚗 ALL CARS", () => setAll(true))}
        {has && item("upgrade", "🔧 UPGRADE")}
        {has && item("custom", "🎨 CUSTOMIZE")}
        {item("settings", "⚙️ SETTINGS", onSettings)}
        {item("exit", "↩ EXIT", onExit)}
      </div>
      <div className="nstats">
        <div style={{ fontSize: 18, marginBottom: 8 }}>{car.name} <span style={{ color: "#ffc21a" }}>{car.cls}</span></div>
        <small>{car.hp} HP · {has ? "OWNED" : "🔒 LOCKED"}</small>
        {stats.map(([k, v]) => (
          <div key={k}>{k} <span style={{ float: "right" }}>{v}</span><div className="nbar"><i style={{ width: v + "%" }} /></div></div>
        ))}
        {has && tab === "upgrade" && UPGRADES.map(([id, icon, name, max, base, what]: any) => {
          const level = lv(cfg, id), cost = base * (level + 1);
          return (
            <div key={id} className="row" data-up={id}>
              <span style={{ flex: 1 }}>{icon} {name}<br /><small>Lv {level}{level < max ? " → " + (level + 1) : " MAX"} · {what}</small></span>
              {level < max && (
                <button className={ask === id ? "on" : ""} disabled={coins < cost} onClick={() => { if (ask === id) { onBuy(id); setAsk(""); } else setAsk(id); }}>
                  {coins < cost ? "🔒 " : ""}{ask === id ? "CONFIRM" : "🪙 " + cost}
                </button>
              )}
            </div>
          );
        })}
        {has && tab === "custom" && (
          <>
            <div className="row">PAINT{paints.map((p: any) => (
              <button key={p.id} className={"sw" + (paint === p.id ? " on" : "")} style={{ background: p.swatch }} onClick={() => onPaint(p.id)} aria-label={p.name} />
            ))}</div>
            {choices("FINISH", "finish", ["gloss", "metallic", "matte"])}
            {swatches("RIMS", "rim", ["#e8ecf2", "#222222", "#d4a52a", "#e0141f"])}
            {swatches("TINT", "tint", ["#ffffff", "#444a55", "#2a6cff", "#8a2be2"])}
            {swatches("UNDERGLOW", "glow", ["#ff2f7e", "#19d3ff", "#7dff3a", "#ffc21a"])}
            {swatches("HEADLIGHT", "head", ["#ffffff", "#5ab4ff", "#ffd23a", "#c46bff"])}
            {choices("SPOILER", "spoiler", ["wing", "lip", "none"], lv(cfg, "body") < 1)}
            <div className="row">NUMBER PLATE
              <input maxLength={10} value={cfg.plate || ""} placeholder="NEON 01" onChange={(e) => onMod("plate", e.target.value.toUpperCase())} onKeyDown={(e) => e.stopPropagation()} />
            </div>
          </>
        )}
      </div>
      <div className="zoom">
        {[["FRONT", Math.PI + 0.65, 2.5], ["SIDE", Math.PI / 2, 1.6], ["REAR", 0.4, 2.5], ["TOP", Math.PI / 2, 9.5]].map(([n, turn, h]: any) => (
          <button key={n} style={{ width: "auto", padding: "0 10px" }} onClick={() => onView({ turn, h })}>{n}</button>
        ))}
        <button onClick={() => onView(null)}>⟳</button>
        <button onClick={() => zoom(-0.1)}>＋</button>
        <button onClick={() => zoom(0.1)}>－</button>
      </div>
      <button className="arrow l" onClick={() => onCar(index - 1)} aria-label="previous car">‹</button>
      <button className="arrow" onClick={() => onCar(index + 1)} aria-label="next car">›</button>
      <div className="cars">
        {cars.map((c: any, i: number) => (
          <button key={c.id} className={i === index ? "on" : ""} onClick={() => onCar(i)}>{owned.includes(c.id) ? "🏎️" : "🔒"}<br />{c.name.replace(/^NEON\s+/, "")}</button>
        ))}
      </div>
      {has ? (
        <button className="go" onClick={onRace}>SELECT CAR »</button>
      ) : (
        <button className="go" onClick={() => {
          if (coins < price) setAsk("poor");
          else if (ask === "car" + car.id) { onBuyCar(); setAsk("bought"); }
          else setAsk("car" + car.id);
        }}>{ask === "car" + car.id ? "CONFIRM" : "BUY"} 🪙 {price.toLocaleString()}</button>
      )}
      {(ask === "poor" && !has) && <div className="pop">Coins kam hain. Race modes khel kar coins jeetiye.<button onClick={onRace}>RACE</button></div>}
      {(ask === "bought" && has) && <div className="pop">✅ {car.name} ab aapki hai!<button onClick={() => setAsk("")}>OK</button></div>}
      {all && <Collection cars={cars} current={car.id} owned={owned} coins={coins} onPick={(i: number) => { onCar(i); setAll(false); }} onClose={() => setAll(false)} />}
    </div>
  );
}
