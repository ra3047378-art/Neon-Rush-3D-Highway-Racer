import { CAR_PRESETS } from "./car.js";
import { SPORTY, STYLES } from "./supercar.js";

// category: [label, quota, min price, max price, base top speed, 0-100 s, handling, base body, sleek body, names]
export const CATEGORIES = {
  hyper: ["Hypercar", 10, 100000, 200000, 390, 2.4, 9.3, "hyper", true, "ZENITH,AETHER,TEMPEST,ORBITAL,NOVA-R,VALKEN,HALCYON,SINGULAR,AURORA X,EREBUS"],
  super: ["Supercar", 10, 60000, 100000, 345, 2.9, 9.0, "super", true, "RAZOR,MANTIS,SABRE,VIPRA,COBALT,STRIX,FALCHION,ONYX,MIRAGE,KESTREL"],
  sports: ["Sports", 10, 15000, 35000, 295, 3.8, 8.6, "gt", true, "PULSE,DART,COMET,SWIFT,EMBER,ZEPHYR,LYNX,ARROW,FLARE,RIPPLE"],
  muscle: ["Muscle", 5, 25000, 45000, 290, 3.7, 7.4, "fury", false, "BRUISER,IRONHIDE,RUMBLE,MARAUDER,BULLDOG"],
  jdm: ["JDM / Street", 5, 20000, 45000, 285, 3.9, 9.0, "gt", true, "KAZE,RAIJIN,SHINOBI,TSUKI,HAYATE"],
  luxury: ["Luxury", 5, 40000, 70000, 310, 3.6, 8.1, "sovereign", false, "REGENT,EMPRESS,CONSUL,MARQUIS,DYNASTY"],
  suv: ["Off-road SUV", 5, 30000, 60000, 260, 4.6, 7.2, "titan", false, "RIDGEBACK,SUMMIT,DUNE,GLACIER,BOULDER"],
};
const categoryOf = (c) => {
  const k = c.cls.toUpperCase();
  return /HYPER/.test(k) ? "hyper" : /SUPER/.test(k) ? "super" : /SUV|OFF|TRUCK/.test(k) ? "suv" : /MUSCLE/.test(k) ? "muscle" : /JDM|STREET/.test(k) ? "jdm" : /LUX|SEDAN|LIMO/.test(k) ? "luxury" : "sports";
};

const originals = CAR_PRESETS.slice();
for (const c of originals) c.cat = categoryOf(c);
for (const [cat, [label, quota, , , top, accel, handling, baseId, sleek, names]] of Object.entries(CATEGORIES)) {
  const base = originals.find((c) => c.id === baseId) || originals[0];
  const need = Math.max(0, quota - originals.filter((c) => c.cat === cat).length);
  names.split(",").slice(0, need).forEach((name, i) => {
    const id = cat + "_" + i;
    // different length, width, height and details for every car
    const L = 0.92 + ((i * 7) % 10) * 0.017, W = 0.94 + ((i * 3) % 7) * 0.018, H = 0.9 + ((i * 5) % 9) * 0.026;
    const stretch = (rows) => rows.map(([z, a, b, lo, hi]) => [z * L, a * W, b * W, lo, hi * H]);
    CAR_PRESETS.push({
      ...base,
      id,
      cat,
      name: "NEON " + name,
      cls: label.toUpperCase(),
      hp: Math.round(top * 2.2 - 180 + i * 14),
      stats: { top: top + i * 4, accel: +(accel - i * 0.05).toFixed(2), handling: +(handling + (i % 4) * 0.15).toFixed(1), braking: +(handling - 0.2 + (i % 3) * 0.2).toFixed(1) },
      perf: { maxSpeed: (top + i * 4) / 315, accel: 1 + (3.2 - accel + i * 0.05) * 0.15, grip: (handling + (i % 4) * 0.15) / 8.7 },
      tail: ["quad", base.tail][i % 2],
      spokes: 4 + (i % 4) * 2,
      exhaust: 2 + (i % 2) * 2,
      wing: i % 3 ? base.wing : "wing",
      body: stretch(base.body),
      cabin: stretch(base.cabin),
      axles: base.axles.map((z) => z * L),
      wheelX: base.wheelX * W,
      wheelR: base.wheelR * (0.94 + (i % 4) * 0.035),
    });
    if (sleek) {
      SPORTY.push(id);
      STYLES[id] = {
        nose: 0.38 + ((i * 3) % 6) * 0.03, haunch: 0.94 + ((i * 5) % 7) * 0.025, tail: 0.72 + ((i * 7) % 8) * 0.035,
        shape: 0.45, wing: i % 3 === 0 ? 1.24 + (i % 4) * 0.05 : 0, fin: i % 4 === 1,
      };
    }
  });
}

export const priceOf = (car) => {
  const [, , lo, hi] = CATEGORIES[car.cat];
  const inCat = CAR_PRESETS.filter((c) => c.cat === car.cat).sort((a, b) => a.stats.top - b.stats.top);
  // a tenth of the list price, so new cars unlock quickly
  return Math.round((lo + ((hi - lo) * inCat.indexOf(car)) / Math.max(1, inCat.length - 1)) / 1000) * 100;
};

const STARTERS = ["gt", "sports_0", "jdm_0"];
const KEY = "neonrush.owned";
export function ownedCars(settings) {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(KEY));
  } catch (e) {}
  if (saved) return saved;
  // first run with the collection: keep the car in use and any car already upgraded
  const list = [...new Set([...STARTERS, settings.car, ...Object.keys(settings.mods || {}), ...Object.keys(settings.upgrades || {})])].filter(Boolean);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch (e) {}
  return list;
}
export function buyCar(settings, car) {
  const owned = ownedCars(settings);
  if (owned.includes(car.id)) return false;
  try {
    const coins = Number(localStorage.getItem("racer-coins")) || 0;
    if (coins < priceOf(car)) return false;
    localStorage.setItem(KEY, JSON.stringify([...owned, car.id]));
    localStorage.setItem("racer-coins", String(coins - priceOf(car)));
    return true;
  } catch (e) {
    return false;
  }
}
