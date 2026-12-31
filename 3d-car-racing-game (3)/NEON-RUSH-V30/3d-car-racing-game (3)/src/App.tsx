import Garage from "./components/Garage";
import { MODES } from "./game/modes.js";
import { useCallback, useEffect, useRef, useState } from "react";
import "./game/style.css";
import TouchControls from "./components/TouchControls";
import RotateOverlay from "./components/RotateOverlay";
import SteeringWheel from "./components/SteeringWheel";
import LayoutEditor, { MenuEditor, loadLayout, layoutCss } from "./components/LayoutEditor";
// @ts-ignore - plain JS engine modules
import { RacingGame, loadScores, loadMuted, loadSettings, bestDistance } from "./game/game.js";
// @ts-ignore
import { CAR_PRESETS, PAINTS } from "./game/car.js";
// @ts-ignore
import { detectTouch, supportsTouch, isLandscape, onViewportChange } from "./game/device.js";

type Screen = "menu" | "garage" | "countdown" | "playing" | "paused" | "crash" | "over";
type ScoreRow = { score: number; dist: number; date: string };
type Summary = {
  score: number;
  distance: number;
  topSpeed: number;
  nearMisses: number;
  level: number;
  isRecord: boolean;
  table: ScoreRow[];
};
type Preset = {
  id: string;
  name: string;
  year: string;
  drive: string;
  hp: number;
  cls?: string;
  stats: { top: number; accel: number; handling: number; braking: number };
};
type Paint = { id: string; name: string; swatch: string };

const CARS = CAR_PRESETS as Preset[];
const COLORS = PAINTS as Paint[];
const CAMS = [
  { id: "chase", label: "CHASE", icon: "🎥" },
  { id: "front", label: "FRONT", icon: "🔭" },
  { id: "top", label: "TOP", icon: "🛰️" },
  { id: "hood", label: "HOOD", icon: "🚘" },
  { id: "cockpit", label: "COCKPIT", icon: "🪟" },
];
const WEATHERS = [
  { id: "auto", label: "AUTO", icon: "🎲" },
  { id: "clear", label: "CLEAR", icon: "☀️" },
  { id: "rain", label: "RAIN", icon: "🌧️" },
];

const fmt = (n: number) => n.toLocaleString("en-US");
const fmtDist = (m: number) => (m < 1000 ? `${m} M` : `${(m / 1000).toFixed(2)} KM`);

export default function App() {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const toastRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<any>(null);

  const [screen, setScreen] = useState<Screen>("menu");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [scores, setScores] = useState<ScoreRow[]>(() => loadScores());
  const [muted, setMuted] = useState<boolean>(() => loadMuted());
  const [settings, setSettings] = useState(() => loadSettings());
  const [touch, setTouch] = useState(() => detectTouch());
  const [canTouch] = useState(() => supportsTouch());
  const [landscape, setLandscape] = useState(() => isLandscape());
  const [showCtrlPanel, setShowCtrlPanel] = useState(false);
  const [layout, setLayout] = useState(loadLayout);
  const [editLayout, setEditLayout] = useState(false);
  const [editMenu, setEditMenu] = useState(false);
  const [tiltOn, setTiltOn] = useState(false);
  const [tiltState, setTiltState] = useState<string>("prompt");

  const carIndex = Math.max(0, CARS.findIndex((c) => c.id === settings.car));
  const car = CARS[carIndex] || CARS[0];

  const [fatal, setFatal] = useState<string | null>(null);

  useEffect(() => {
    let game: any = null;
    try {
      game = new RacingGame({
        canvas: canvasRef.current,
        root: rootRef.current,
        toastLayer: toastRef.current,
        onState: (s: Screen) => setScreen(s),
        onSummary: (s: Summary) => {
          setSummary(s);
          setScores(s.table);
        },
        onMute: (m: boolean) => setMuted(m),
        onGarage: () => setSettings(loadSettings()),
        onCamera: () => setSettings(loadSettings()),
        onWeather: () => setSettings(loadSettings()),
        onSettings: (s: any) => setSettings({ ...s }),
        onTilt: (t: { enabled: boolean; permission: string }) => {
          setTiltOn(t.enabled);
          setTiltState(t.permission);
        },
      });
      gameRef.current = game;
      setTouch(game.isTouch);
      setTiltOn(!!game.tiltEnabled);
      game.resize();
    } catch (err) {
      // never let a construction failure unmount the app into a black screen
      console.error("[app] game failed to start", err);
      setFatal(err instanceof Error ? err.message : String(err));
      return;
    }
    return () => {
      try {
        game.dispose();
      } catch (err) {
        console.error("[app] dispose failed", err);
      }
      gameRef.current = null;
    };
  }, []);

  const press = useCallback((name: string, val: boolean) => {
    gameRef.current?.setInput(name, val);
  }, []);

  /**
   * Track orientation + viewport for every device. The engine owns renderer
   * resizing; here we only mirror the state React needs for layout decisions.
   */
  useEffect(() => {
    const sync = () => {
      const land = isLandscape();
      setLandscape((prev: boolean) => (prev === land ? prev : land));
      // keep the engine's canvas/camera in step even if it mounted late
      gameRef.current?.resize();
    };
    sync();
    return onViewportChange(sync);
  }, []);

  // Auto-pause when the player rotates to portrait mid-race so they never
  // crash while the rotate overlay is up. Gameplay resumes intact.
  useEffect(() => {
    if (!touch || landscape) return;
    const gm = gameRef.current;
    if (gm && (gm.state === "playing" || gm.state === "countdown")) gm.pause();
  }, [touch, landscape]);

  const showTouchUI =
    (settings.touchUI === "on" || (settings.touchUI !== "off" && touch)) &&
    (screen === "playing" || screen === "countdown") &&
    !(touch && !landscape);

  const g = () => gameRef.current;
  const play = () => g()?.start();
  const restart = () => g()?.restart();
  const pause = () => g()?.pause();
  const resume = () => g()?.resume();
  const quit = () => g()?.quitToMenu();
  const toggleMute = () => g()?.setMuted(!muted);
  const openGarage = () => g()?.openGarage();
  const closeGarage = () => g()?.closeGarage();
  const pickCar = (i: number) => g()?.selectCar(CARS[(i + CARS.length) % CARS.length].id);
  const pickPaint = (id: string) => g()?.selectPaint(id);
  const setCam = (id: string) => g()?.setCameraMode(id);
  const setWeather = (id: string) => g()?.setWeather(id);
  const cycleCam = () => g()?.cycleCamera();
  const setOpt = (k: string, v: any) => g()?.setSetting(k, v);

  /** analog steering from the cockpit wheel — straight into the engine */
  const setWheelAxis = useCallback((v: number) => {
    gameRef.current?.setWheelAxis(v);
  }, []);

  /** engine-side steering angle, so the wheel mirrors keyboard/tilt input */
  const engineAngle = useCallback(() => gameRef.current?.steerAngleDeg?.() ?? 0, []);

  const toggleTilt = useCallback(async () => {
    const gm = gameRef.current;
    if (!gm) return;
    const next = !gm.tiltEnabled;
    const res = await gm.setTilt(next);
    setTiltOn(!!gm.tiltEnabled);
    setTiltState(res);
  }, []);

  const tiltCapable = !!gameRef.current?.tiltAvailable?.() || (typeof window !== "undefined" && "DeviceOrientationEvent" in window);
  const inCockpit = settings.camera === "cockpit";
  const racing = screen === "playing" || screen === "countdown";
  // The wheel is an INTERIOR control: cockpit view only, never chase/hood.
  // Shown on desktop too, where it mirrors A/D steering for immersion.
  const useButtons = (settings as any).steerMode === "button";
  const chaseWheel = !useButtons && !inCockpit && settings.camera !== "hood" && racing && touch && landscape && showTouchUI;
  const showWheel = (!useButtons && inCockpit && racing && !(touch && !landscape)) || chaseWheel;

  const best = scores.length ? scores[0].score : 0;
  const bestDist = bestDistance();
  const camIcon = CAMS.find((c) => c.id === settings.camera)?.icon || "🎥";

  const table = (rows: ScoreRow[], highlight?: number) => (
    <div className="table">
      <div className="row head">
        <span>#</span>
        <span>SCORE</span>
        <span>DIST</span>
        <span>DATE</span>
      </div>
      {rows.length === 0 && <div className="empty">No runs yet — set the first record!</div>}
      {rows.map((r, i) => (
        <div key={i} className={"row" + (highlight !== undefined && r.score === highlight ? " me" : "")}>
          <span className="rank">{i + 1}</span>
          <span className="sc">{fmt(r.score)}</span>
          <span className="dt">{fmtDist(r.dist)}</span>
          <span className="dt">{(r as any).name || r.date}</span>
        </div>
      ))}
    </div>
  );


  return (
    <div
      className={"game-root" + (touch ? " touch" : "") + (showTouchUI ? " tc-on" : "")}
      data-orient={landscape ? "landscape" : "portrait"}
      data-cockpit={showWheel && inCockpit ? "1" : "0"}
      data-chasewheel={chaseWheel || (editLayout && !useButtons) ? (settings.touchSide === "swap" ? "right" : "left") : "0"}
      ref={rootRef}
    >
      <canvas className="game-canvas" ref={canvasRef} />
      {screen === "menu" && (
        <div style={{ position: "absolute", bottom: 2, right: 6, zIndex: 50, fontSize: 9, opacity: 0.6, pointerEvents: "none" }}>
          Car: “Car Concept” © 2024 Darmstadt Graphics Group, Eric Chadwick · CC BY 4.0 (modified)
        </div>
      )}

      <div className="fx fx-speedlines" />
      <div className="fx fx-boost" />
      <div className="fx fx-rain" />
      <div className="fx fx-vignette" />
      <div className="fx fx-flash" />

      {fatal && (
        <div className="screen">
          <h2 className="screen-title bad">ENGINE FAULT</h2>
          <div className="hint" style={{ maxWidth: 460, lineHeight: 1.6 }}>
            The 3D renderer could not start on this device.
            <br />
            <code style={{ color: "#ff9db0" }}>{fatal}</code>
          </div>
          <button className="btn primary" onClick={() => window.location.reload()}>
            ↻ Reload
          </button>
        </div>
      )}

      {/* ------------------------------- HUD ------------------------------- */}
      <div className="hud">
        <div className="stat-stack">
          <div className="sbox">
            <div className="sk">SCORE</div>
            <div className="sv" id="hud-score">
              0
            </div>
          </div>
          <div className="sbox">
            <div className="sk">DISTANCE</div>
            <div className="sv sm" id="hud-dist">
              0 M
            </div>
          </div>
          <div className="sbox">
            <div className="sk">HIGH SCORE</div>
            <div className="sv sm green" id="hud-high">
              {fmtDist(bestDist)}
            </div>
          </div>
        </div>

        <div className="hud-center">
          <div style={{ color: "#ffc83d", fontWeight: 700 }}>🪙 <span id="hud-coins">0 / 0</span></div>
          <div className="shields">
            <i className="shield" id="shield-0" />
            <i className="shield" id="shield-1" />
            <i className="shield" id="shield-2" />
          </div>
          <div className="chips">
            <span className="chip">
              LV <b id="hud-level">1</b>
            </span>
            <span className="chip mult">
              <b id="hud-mult">x1</b>
            </span>
          </div>
        </div>

        <div className="hud-right">
          <div className="top-btns">
            <button className="icon-btn" onClick={cycleCam} aria-label="camera">
              {camIcon}
            </button>
            <button className="icon-btn" onClick={toggleMute} aria-label="sound">
              {muted ? "🔇" : "🔊"}
            </button>
            <button className="icon-btn" onClick={pause} aria-label="pause">
              ❚❚
            </button>
          </div>

          <div className="speedo">
            <svg viewBox="0 0 130 130" aria-hidden="true">
              <defs>
                <linearGradient id="spdgrad" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#ff5a3c" />
                  <stop offset="60%" stopColor="#ff2436" />
                  <stop offset="100%" stopColor="#ff0a4a" />
                </linearGradient>
              </defs>
              <circle
                className="track"
                cx="65"
                cy="65"
                r="54"
                pathLength={100}
                strokeDasharray="42 100"
                transform="rotate(-72 65 65)"
              />
              <circle
                id="hud-arc"
                className="arc"
                cx="65"
                cy="65"
                r="54"
                pathLength={100}
                strokeDasharray="0 100"
                transform="rotate(-72 65 65)"
              />
            </svg>
            <div className="digits">
              <div className="lab">SPEED</div>
              <div className="kmh" id="hud-speed">
                0
              </div>
              <div className="unit">KM/H</div>
            </div>
            <div className="needle-wrap">
              <div className="needle" id="hud-needle" />
            </div>
          </div>

          <div className="gearbox">
            <div className="lab">GEAR</div>
            <div className="gear" id="hud-gear">
              N
            </div>
          </div>

          <div className="boost-bar">
            <i id="hud-boost" />
          </div>
        </div>
      </div>

      <div className="toasts" ref={toastRef} />
      <div className="countdown" id="countdown" />

      <style>{layoutCss(layout)}</style>
      {editMenu && screen === "menu" && <MenuEditor layout={layout} onChange={setLayout} onClose={() => setEditMenu(false)} />}
      {editLayout && screen === "menu" && (
        <LayoutEditor
          layout={layout}
          onChange={setLayout}
          onClose={() => setEditLayout(false)}
          mode={useButtons ? "button" : "wheel"}
          setMode={(m) => setOpt("steerMode", m)}
          scale={Number(settings.touchScale) || 1}
          wheelScale={Number(settings.wheelSize) || 1}
          swap={settings.touchSide === "swap"}
        />
      )}

      {/* --------------------------- touch controls ------------------------ */}
      {showTouchUI && (
        <>
        
        <TouchControls
          press={press}
          scale={Number(settings.touchScale) || 1}
          swap={settings.touchSide === "swap"}
          /* in cockpit the wheel replaces the arrow buttons */
          hideSteer={!useButtons && (inCockpit || chaseWheel)}
        />
        </>
      )}

      {/* cockpit-only interior steering wheel */}
      {showWheel && (
        <SteeringWheel onAxis={setWheelAxis} externalAngle={engineAngle} scale={Number(settings.wheelSize) || 1} />
      )}

      {/* TILT toggle — only where a gyroscope could exist, and only in-race */}
      {racing && touch && landscape && tiltCapable && showTouchUI && (
        <button
          className={"tilt-btn" + (tiltOn ? " on" : "")}
          onClick={toggleTilt}
          aria-pressed={tiltOn}
          aria-label="Toggle tilt steering"
        >
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <ellipse cx="16" cy="16" rx="7" ry="12.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
            <ellipse cx="16" cy="16" rx="12.5" ry="7" fill="none" stroke="currentColor" strokeWidth="2.4" opacity="0.55" />
            <circle cx="16" cy="16" r="3" fill="currentColor" />
          </svg>
          <span>
            TILT
            <b>{tiltOn ? "ON" : tiltState === "denied" ? "N/A" : "OFF"}</b>
          </span>
        </button>
      )}

      {/* portrait blocker — real touch devices only, never desktop */}
      {touch && !landscape && <RotateOverlay />}

      {/* ------------------------------ screens ---------------------------- */}
      {screen === "menu" && (
        <div className="screen menu">
          <div className="menu-left">
            <h1 className="title">
              NEON<span>RUSH</span>
            </h1>
            <div className="tagline">Endless City Highway</div>
            <div className="menu-btns">
              <button className="btn primary" onClick={play}>
                ▶ Start Race
              </button>
              <button className="btn ghost" onClick={openGarage}>
                🔧 Garage
              </button>
              <button className="btn ghost" onClick={() => setEditLayout(true)}>
                🎮 Controls
              </button>
              <button className="btn ghost" onClick={() => setEditMenu(true)}>
                ✏️ Menu
              </button>
            </div>
            <div className="seg-group">
              <div className="seg-label">LEFT-RIGHT SPEED {Math.round((Number(settings.steerSens) || 1) * 100)}%</div>
              <input type="range" min={0.4} max={3} step={0.1} value={Number(settings.steerSens) || 1}
                onChange={(e) => setOpt("steerSens", Number(e.target.value))}
                aria-label="Left right speed" style={{ width: 240 }} />
            </div>
            <div className="seg-group">
              <div className="seg-label">CAMERA</div>
              <div className="seg">
                {CAMS.map((c) => (
                  <button
                    key={c.id}
                    className={"segbtn" + (settings.camera === c.id ? " on" : "")}
                    onClick={() => setCam(c.id)}
                  >
                    {c.icon} {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="seg-group">
              <div className="seg-label">WEATHER</div>
              <div className="seg">
                {WEATHERS.map((w) => (
                  <button
                    key={w.id}
                    className={"segbtn" + (settings.weather === w.id ? " on" : "")}
                    onClick={() => setWeather(w.id)}
                  >
                    {w.icon} {w.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="seg-group">
              <div className="seg-label">RACE MODE</div>
              <div className="seg">
                {MODES.map(([id, label]) => (
                  <button key={id} className={"segbtn" + (((settings as any).mode || "free") === id ? " on" : "")} onClick={() => setOpt("mode", id)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {(
              [
                ["TILT SENSITIVITY", "tiltSens", [["LOW", 0.7], ["NORMAL", 1], ["HIGH", 1.4]]],
                ["VOLUME", "volume", [["25%", 0.25], ["50%", 0.5], ["100%", 1]]],
              ] as [string, string, [string, number][]][]
            ).map(([title, key, list]) => (
              <div className="seg-group" key={key}>
                <div className="seg-label">{title}</div>
                <div className="seg">
                  {list.map(([label, v]) => (
                    <button key={label} className={"segbtn" + (((settings as any)[key] ?? 1) === v ? " on" : "")} onClick={() => setOpt(key, v)}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="seg-group">
              <div className="seg">
                <button className="segbtn" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {})}>
                  ⛶ FULLSCREEN
                </button>
              </div>
            </div>
            <div className="seg-group">
              <div className="seg-label">GRAPHICS</div>
              <div className="seg">
                {["low", "medium", "high", "ultra"].map((q) => (
                  <button key={q} className={"segbtn" + ((settings as any).gfx === q ? " on" : "")} onClick={() => setOpt("gfx", q)}>
                    {q.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="menu-foot">
              <span className="best-chip">
                BEST <b>{fmt(best)}</b>
              </span>
              <button className="icon-btn sm" onClick={toggleMute} aria-label="sound">
                {muted ? "🔇" : "🔊"}
              </button>
              {canTouch && (
                <button
                  className="icon-btn sm"
                  onClick={() => setShowCtrlPanel((v) => !v)}
                  aria-label="control settings"
                >
                  🎮
                </button>
              )}
            </div>

            {canTouch && showCtrlPanel && (
              <div className="ctrl-panel">
                <div className="cp-row">
                  <span className="cp-k">TOUCH CONTROLS</span>
                  <div className="seg tight">
                    {["auto", "on", "off"].map((v) => (
                      <button
                        key={v}
                        className={"segbtn" + (settings.touchUI === v ? " on" : "")}
                        onClick={() => setOpt("touchUI", v)}
                      >
                        {v.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="cp-row">
                  <span className="cp-k">STEERING {Math.round((Number(settings.steerSens) || 1) * 100)}%</span>
                  <input type="range" min={0.4} max={3} step={0.1} value={Number(settings.steerSens) || 1}
                    onChange={(e) => setOpt("steerSens", Number(e.target.value))}
                    aria-label="Steering sensitivity" style={{ flex: 1, minWidth: 140, maxWidth: 240 }} />
                </div>
                <div className="cp-row">
                  <span className="cp-k">BUTTON SIZE</span>
                  <div className="seg tight">
                    {[
                      { v: 0.85, l: "S" },
                      { v: 1, l: "M" },
                      { v: 1.15, l: "L" },
                      { v: 1.3, l: "XL" },
                    ].map((o) => (
                      <button
                        key={o.l}
                        className={"segbtn" + (Number(settings.touchScale) === o.v ? " on" : "")}
                        onClick={() => setOpt("touchScale", o.v)}
                      >
                        {o.l}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="cp-row">
                  <span className="cp-k">LAYOUT</span>
                  <div className="seg tight">
                    {[
                      { v: "normal", l: "RIGHT GAS" },
                      { v: "swap", l: "LEFT GAS" },
                    ].map((o) => (
                      <button
                        key={o.v}
                        className={"segbtn" + (settings.touchSide === o.v ? " on" : "")}
                        onClick={() => setOpt("touchSide", o.v)}
                      >
                        {o.l}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="cp-row">
                  <span className="cp-k">COCKPIT WHEEL</span>
                  <div className="seg tight">
                    {[
                      { v: 0.85, l: "S" },
                      { v: 1, l: "M" },
                      { v: 1.15, l: "L" },
                    ].map((o) => (
                      <button
                        key={o.l}
                        className={"segbtn" + (Number(settings.wheelSize) === o.v ? " on" : "")}
                        onClick={() => setOpt("wheelSize", o.v)}
                      >
                        {o.l}
                      </button>
                    ))}
                  </div>
                </div>
                {tiltCapable && (
                  <div className="cp-row">
                    <span className="cp-k">TILT STEERING</span>
                    <div className="seg tight">
                      <button className={"segbtn" + (!tiltOn ? " on" : "")} onClick={() => tiltOn && toggleTilt()}>
                        OFF
                      </button>
                      <button className={"segbtn" + (tiltOn ? " on" : "")} onClick={() => !tiltOn && toggleTilt()}>
                        ON
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="menu-right">
            <div className="card-mini">
              <div className="cm-head">YOUR CAR</div>
              <div className="cm-name">{car.name}</div>
              <div className="cm-sub">
                {car.drive} · {car.hp} HP
              </div>
              <div className="swatches sm">
                {COLORS.slice(0, 6).map((p) => (
                  <button
                    key={p.id}
                    className={"sw" + (settings.paint === p.id ? " on" : "")}
                    style={{ background: p.swatch }}
                    onClick={() => pickPaint(p.id)}
                    aria-label={p.name}
                  />
                ))}
              </div>
            </div>
            {scores.length > 0 && table(scores.slice(0, 3))}
            <div className="hint">
              <kbd>WASD</kbd> drive · <kbd>Space</kbd> handbrake · <kbd>C</kbd> camera · <kbd>P</kbd> pause
            </div>
          </div>
        </div>
      )}

      {screen === "garage" && (
        <Garage
          cars={CARS} car={CARS.find((c) => c.id === (g() as any)?.preset.id) || car} paints={COLORS} paint={settings.paint}
          coins={g()?.getCoins() ?? 0} owned={g()?.owned() ?? []} onBuyCar={() => g()?.buy()} cfg={g()?.carConfig() ?? {}} zoom={(d: number) => { const x = g() as any; if (x) x.zoom = Math.min(1.4, Math.max(0.7, (x.zoom || 1) + d)); }}
          onView={(v: any) => { const x = g() as any; if (x) x.view = v; }}
          onBuy={(id: string) => g()?.buyUpgrade(id)} onMod={(k: string, v: any) => g()?.setMod(k, v)}
          onCar={pickCar} onPaint={pickPaint} onRace={play} onSettings={closeGarage} onExit={closeGarage}
        />
      )}

      {screen === "paused" && (
        <div className="screen">
          <div className="pause-card">
            <h2 className="screen-title">PAUSED</h2>
            <div className="seg">
              {CAMS.map((c) => (
                <button
                  key={c.id}
                  className={"segbtn" + (settings.camera === c.id ? " on" : "")}
                  onClick={() => setCam(c.id)}
                >
                  {c.icon} {c.label}
                </button>
              ))}
            </div>
            <div className="btn-row">
              <button className="btn primary" onClick={resume}>
                Resume
              </button>
              <button className="btn ghost" onClick={restart}>
                Restart
              </button>
            </div>
            <div className="btn-row">
              <button className="btn ghost" onClick={quit}>
                Quit to Menu
              </button>
              <button className="btn ghost" onClick={toggleMute}>
                {muted ? "🔇" : "🔊"}
              </button>
            </div>
            {canTouch && (
              <div className="ctrl-panel">
                <div className="cp-row">
                  <span className="cp-k">TOUCH CONTROLS</span>
                  <div className="seg tight">
                    {["auto", "on", "off"].map((v) => (
                      <button
                        key={v}
                        className={"segbtn" + (settings.touchUI === v ? " on" : "")}
                        onClick={() => setOpt("touchUI", v)}
                      >
                        {v.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="cp-row">
                  <span className="cp-k">STEERING {Math.round((Number(settings.steerSens) || 1) * 100)}%</span>
                  <input type="range" min={0.4} max={3} step={0.1} value={Number(settings.steerSens) || 1}
                    onChange={(e) => setOpt("steerSens", Number(e.target.value))}
                    aria-label="Steering sensitivity" style={{ flex: 1, minWidth: 140, maxWidth: 240 }} />
                </div>
                <div className="cp-row">
                  <span className="cp-k">BUTTON SIZE</span>
                  <div className="seg tight">
                    {[
                      { v: 0.85, l: "S" },
                      { v: 1, l: "M" },
                      { v: 1.15, l: "L" },
                      { v: 1.3, l: "XL" },
                    ].map((o) => (
                      <button
                        key={o.l}
                        className={"segbtn" + (Number(settings.touchScale) === o.v ? " on" : "")}
                        onClick={() => setOpt("touchScale", o.v)}
                      >
                        {o.l}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div className="hint">P / ESC to resume · C to change camera</div>
          </div>
        </div>
      )}

      {screen === "over" && summary && (
        <div className="screen">
          <h2 className="screen-title bad">WRECKED</h2>
          {summary.isRecord && <div className="record">★ NEW RECORD ★</div>}
          <div className="stats">
            <div className="stat hi">
              <div className="k">SCORE</div>
              <div className="v">{fmt(summary.score)}</div>
            </div>
            <div className="stat">
              <div className="k">DISTANCE</div>
              <div className="v">{fmtDist(summary.distance)}</div>
            </div>
            <div className="stat">
              <div className="k">TOP SPEED</div>
              <div className="v">{summary.topSpeed} km/h</div>
            </div>
            <div className="stat">
              <div className="k">NEAR MISSES</div>
              <div className="v">{summary.nearMisses}</div>
            </div>
          </div>
          {table(scores, summary.score)}
          <div className="btn-row">
            <button className="btn primary" onClick={restart}>
              ↻ Race Again
            </button>
            <button className="btn ghost" onClick={openGarage}>
              🔧 Garage
            </button>
            <button className="btn ghost" onClick={quit}>
              Menu
            </button>
          </div>
          <div className="hint">Press R or ENTER to restart instantly</div>
        </div>
      )}
    </div>
  );
}
