const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DATASETS_DIR = path.join(ROOT, "datasets");
const UNIVERSES_DIR = path.join(DATASETS_DIR, "universes");
const SOURCE_INDEX_PATH = path.join(DATASETS_DIR, "source-index.json");
const SOURCE_DEM_PATH = path.join(DATASETS_DIR, "sources", "dem-baseline.json");
const SOURCE_CLIMATE_PATH = path.join(DATASETS_DIR, "sources", "climate-baseline.json");
const GRID_WIDTH = 96;
const GRID_HEIGHT = 48;
const STREET_THEME_MAP = {
  "knowledge acceleration": {
    accent: "#8fd7ff",
    road: "#8dc6ff",
    hub: "#f7e9a6",
    district: "scholarium wards"
  },
  "distributed energy": {
    accent: "#96ffd0",
    road: "#6fe3b3",
    hub: "#f4ffb6",
    district: "microgrid neighborhoods"
  },
  "maritime urbanism": {
    accent: "#7dd7ff",
    road: "#7cc8ff",
    hub: "#ffdca0",
    district: "reef-port districts"
  },
  "preparedness culture": {
    accent: "#ffd589",
    road: "#ffba67",
    hub: "#fff2c4",
    district: "resilience bastions"
  },
  "civic computation": {
    accent: "#b2cbff",
    road: "#8ea9ff",
    hub: "#dff7ff",
    district: "signal lattice quarters"
  }
};
const VECTOR_VISUAL_MAP = {
  "knowledge acceleration": {
    globeBase: "#0b213d",
    atmosphere: "#79cfff",
    water: "#56b7ff",
    vegetation: "#72d19a",
    settlement: "#f7e9a6",
    facade: "#9cc8ec",
    roof: "#d9eefb",
    parcel: "#2f4b75",
    plaza: "#dfe9f2",
    landmark: "#fef0ae",
    transit: "#8cecf8",
    hazeBias: 0.00001,
    saturationBias: 0.08,
    brightnessBias: 0.03,
    hueBias: -0.01
  },
  "distributed energy": {
    globeBase: "#0f2b27",
    atmosphere: "#7ef3c8",
    water: "#49d1b3",
    vegetation: "#92df84",
    settlement: "#f4ffb6",
    facade: "#9ce1c4",
    roof: "#d8ffef",
    parcel: "#295148",
    plaza: "#e8f8de",
    landmark: "#f0ffbe",
    transit: "#8fffdc",
    hazeBias: -0.00001,
    saturationBias: 0.1,
    brightnessBias: 0.02,
    hueBias: -0.03
  },
  "maritime urbanism": {
    globeBase: "#0b1f38",
    atmosphere: "#81daff",
    water: "#46bcff",
    vegetation: "#7bcf9f",
    settlement: "#ffdca0",
    facade: "#95c9e8",
    roof: "#d6f3ff",
    parcel: "#27496c",
    plaza: "#f1e8d6",
    landmark: "#ffe3a4",
    transit: "#7fdff8",
    hazeBias: 0.00003,
    saturationBias: 0.14,
    brightnessBias: 0.04,
    hueBias: -0.02
  },
  "preparedness culture": {
    globeBase: "#2a1a0f",
    atmosphere: "#ffd28e",
    water: "#7abcf6",
    vegetation: "#89bb6d",
    settlement: "#fff2c4",
    facade: "#d9be8d",
    roof: "#f6e0bc",
    parcel: "#5c4630",
    plaza: "#e6d7ba",
    landmark: "#ffe6b4",
    transit: "#ffd689",
    hazeBias: 0.00002,
    saturationBias: 0.04,
    brightnessBias: -0.01,
    hueBias: 0.03
  },
  "civic computation": {
    globeBase: "#121d38",
    atmosphere: "#a8c7ff",
    water: "#69afff",
    vegetation: "#7fcaa8",
    settlement: "#dff7ff",
    facade: "#a9bcff",
    roof: "#e1ebff",
    parcel: "#33436d",
    plaza: "#dbe4f8",
    landmark: "#ebf8ff",
    transit: "#8cc7ff",
    hazeBias: 0,
    saturationBias: 0.09,
    brightnessBias: 0.01,
    hueBias: -0.04
  }
};
const CIVILIZATION_STAGE_ORDER = [
  "prehuman",
  "forager",
  "proto-settlement",
  "agrarian",
  "industrial",
  "networked",
  "post-planetary"
];
const CIVILIZATION_STAGE_CONFIG = {
  prehuman: { label: "Prehuman", builtEnvironmentLevel: 0, detailMode: "wilderness", allowStreetMode: false, settlementCap: 0.01, connectivityCap: 0.01, urbanCap: 0, cultivatedCap: 0, orbitalCap: 0, restorationFloor: 0.06 },
  forager: { label: "Forager", builtEnvironmentLevel: 1, detailMode: "camp", allowStreetMode: false, settlementCap: 0.06, connectivityCap: 0.08, urbanCap: 0.01, cultivatedCap: 0.01, orbitalCap: 0, restorationFloor: 0.08 },
  "proto-settlement": { label: "Proto-settlement", builtEnvironmentLevel: 2, detailMode: "camp", allowStreetMode: false, settlementCap: 0.14, connectivityCap: 0.18, urbanCap: 0.03, cultivatedCap: 0.08, orbitalCap: 0, restorationFloor: 0.07 },
  agrarian: { label: "Agrarian", builtEnvironmentLevel: 3, detailMode: "settlement", allowStreetMode: false, settlementCap: 0.34, connectivityCap: 0.34, urbanCap: 0.08, cultivatedCap: 0.28, orbitalCap: 0, restorationFloor: 0.05 },
  industrial: { label: "Industrial", builtEnvironmentLevel: 4, detailMode: "street", allowStreetMode: true, settlementCap: 0.58, connectivityCap: 0.56, urbanCap: 0.18, cultivatedCap: 0.36, orbitalCap: 0.02, restorationFloor: 0.04 },
  networked: { label: "Networked", builtEnvironmentLevel: 5, detailMode: "street", allowStreetMode: true, settlementCap: 0.82, connectivityCap: 0.8, urbanCap: 0.3, cultivatedCap: 0.3, orbitalCap: 0.12, restorationFloor: 0.06 },
  "post-planetary": { label: "Post-planetary", builtEnvironmentLevel: 6, detailMode: "street", allowStreetMode: true, settlementCap: 0.96, connectivityCap: 0.94, urbanCap: 0.42, cultivatedCap: 0.22, orbitalCap: 0.36, restorationFloor: 0.08 }
};
const STAGE_ACCELERATION_RULES = {
  "knowledge acceleration": { bonus: 1, thresholdYear: 1450, minProgress: 0.1, minSettlement: 0.24, reason: "Accelerated learning systems and coordinated institutions pull advanced settlement forms earlier than baseline history." },
  "distributed energy": { bonus: 1, thresholdYear: 1680, minProgress: 0.16, minSettlement: 0.26, reason: "Abundant distributed power lets this branch scale infrastructure earlier than a baseline agrarian timeline." },
  "maritime urbanism": { bonus: 1, thresholdYear: 1600, minProgress: 0.14, minSettlement: 0.25, reason: "Coastal adaptation and port density advance urban complexity earlier in this branch." },
  "preparedness culture": { bonus: 1, thresholdYear: 1750, minProgress: 0.18, minSettlement: 0.28, reason: "Preparedness-focused logistics move this branch into earlier large-scale infrastructure buildout." },
  "civic computation": { bonus: 1, thresholdYear: 1500, minProgress: 0.12, minSettlement: 0.24, reason: "Civic computation and dense coordination justify an earlier shift into advanced built environments." }
};
const STAGE_SCENE_PROFILES = {
  prehuman: { type: "wild", focusRangeMeters: 220, focusAltitude: 320, pitchDegrees: 60, radiusMeters: 380 },
  forager: { type: "camp", shelterCount: 4, trailCount: 3, campRadius: 26, focusRangeMeters: 170, focusAltitude: 230, pitchDegrees: 64, radiusMeters: 300 },
  "proto-settlement": { type: "camp", shelterCount: 10, trailCount: 5, campRadius: 34, focusRangeMeters: 150, focusAltitude: 200, pitchDegrees: 66, radiusMeters: 340 },
  agrarian: { type: "urban", density: 0.42, blockRowsBase: 2, blockColsBase: 3, spacingBase: 126, spacingReduction: 18, focusRangeMeters: 130, focusAltitude: 180, pitchDegrees: 68, radiusMeters: 420 },
  industrial: { type: "urban", density: 0.72, blockRowsBase: 4, blockColsBase: 4, spacingBase: 108, spacingReduction: 24, focusRangeMeters: 92, focusAltitude: 138, pitchDegrees: 72, radiusMeters: 540 },
  networked: { type: "urban", density: 1, blockRowsBase: 5, blockColsBase: 6, spacingBase: 90, spacingReduction: 28, focusRangeMeters: 62, focusAltitude: 112, pitchDegrees: 76, radiusMeters: 640 },
  "post-planetary": { type: "urban", density: 1.28, blockRowsBase: 6, blockColsBase: 7, spacingBase: 78, spacingReduction: 34, focusRangeMeters: 44, focusAltitude: 88, pitchDegrees: 80, radiusMeters: 760 }
};
const HUMAN_START_RULES = {
  "knowledge acceleration": { startYear: -220000, reason: "This branch begins with anatomically early humans and preserves a long prehistory before institutional divergence." },
  "distributed energy": { startYear: -180000, reason: "This branch uses an early-human baseline but reaches complex settlement later through energy-system divergence." },
  "maritime urbanism": { startYear: -160000, reason: "This branch begins with early humans in coastal migration eras before port-oriented divergence appears." },
  "preparedness culture": { startYear: -140000, reason: "This branch begins in early human survival eras and later diverges through coordinated resilience culture." },
  "civic computation": { startYear: -200000, reason: "This branch starts with early humans and allows branch logic to accelerate social coordination much later." }
};

const SETTLEMENT_START_RULES = {
  "knowledge acceleration": { year: -3800, reason: "The interactive branch timeline begins with the first durable settlements that can support knowledge exchange." },
  "distributed energy": { year: -3200, reason: "The interactive branch timeline begins at the first lasting settlements rather than at earliest humans." },
  "maritime urbanism": { year: -4200, reason: "The branch timeline begins when stable coastal settlements first anchor its long-term history." },
  "preparedness culture": { year: -3000, reason: "The interactive branch timeline starts with its first resilient settlement networks." },
  "civic computation": { year: -3400, reason: "The branch timeline begins with organized settlements, not prehuman or nomadic eras." }
};

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), "utf8");
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function withIndefiniteArticle(value) {
  const normalized = String(value || "");
  return /^[aeiou]/i.test(normalized) ? `an ${normalized}` : `a ${normalized}`;
}

function hexToRgb(hex) {
  const normalized = hex.replace("#", "");
  const value = normalized.length === 3
    ? normalized.split("").map((part) => part + part).join("")
    : normalized;
  const parsed = Number.parseInt(value, 16);
  return {
    r: (parsed >> 16) & 255,
    g: (parsed >> 8) & 255,
    b: parsed & 255
  };
}

function rgbToHex({ r, g, b }) {
  return `#${[r, g, b]
    .map((value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

function mixHex(first, second, amount) {
  const t = clamp(amount, 0, 1);
  const a = hexToRgb(first);
  const b = hexToRgb(second);
  return rgbToHex({
    r: a.r + ((b.r - a.r) * t),
    g: a.g + ((b.g - a.g) * t),
    b: a.b + ((b.b - a.b) * t)
  });
}

function scaleHex(hex, factor) {
  const value = hexToRgb(hex);
  return rgbToHex({
    r: value.r * factor,
    g: value.g * factor,
    b: value.b * factor
  });
}

function interpolateNumber(a, b, t) {
  return a + ((b - a) * t);
}

function interpolateObjectNumbers(a, b, t) {
  const result = {};
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  for (const key of keys) {
    const first = a?.[key];
    const second = b?.[key];
    if (typeof first === "number" || typeof second === "number") {
      result[key] = Number(interpolateNumber(first ?? second ?? 0, second ?? first ?? 0, t).toFixed(3));
    }
  }
  return result;
}

function interpolateLayerStyle(a, b, t) {
  return {
    alpha: Number(interpolateNumber(a?.alpha ?? 1, b?.alpha ?? a?.alpha ?? 1, t).toFixed(3)),
    brightness: Number(interpolateNumber(a?.brightness ?? 1, b?.brightness ?? a?.brightness ?? 1, t).toFixed(3)),
    contrast: Number(interpolateNumber(a?.contrast ?? 1, b?.contrast ?? a?.contrast ?? 1, t).toFixed(3)),
    saturation: Number(interpolateNumber(a?.saturation ?? 1, b?.saturation ?? a?.saturation ?? 1, t).toFixed(3)),
    gamma: Number(interpolateNumber(a?.gamma ?? 1, b?.gamma ?? a?.gamma ?? 1, t).toFixed(3)),
    hue: Number(interpolateNumber(a?.hue ?? 0, b?.hue ?? a?.hue ?? 0, t).toFixed(3))
  };
}

function interpolateVisualState(fromState, toState, t, year) {
  const layers = {};
  const layerIds = ["surface", "elevation", "climate", "biomes", "hydrology", "settlement"];
  layerIds.forEach((id) => {
    layers[id] = interpolateLayerStyle(fromState?.globe?.layerStyles?.[id], toState?.globe?.layerStyles?.[id], t);
  });

  return {
    year,
    globe: {
      baseColor: mixHex(fromState?.globe?.baseColor || "#0b213d", toState?.globe?.baseColor || fromState?.globe?.baseColor || "#0b213d", t),
      atmosphereTint: mixHex(fromState?.globe?.atmosphereTint || "#88d8ff", toState?.globe?.atmosphereTint || fromState?.globe?.atmosphereTint || "#88d8ff", t),
      fogTint: mixHex(fromState?.globe?.fogTint || "#6dc7ff", toState?.globe?.fogTint || fromState?.globe?.fogTint || "#6dc7ff", t),
      hueShift: Number(interpolateNumber(fromState?.globe?.hueShift ?? 0, toState?.globe?.hueShift ?? fromState?.globe?.hueShift ?? 0, t).toFixed(3)),
      saturationShift: Number(interpolateNumber(fromState?.globe?.saturationShift ?? 0, toState?.globe?.saturationShift ?? fromState?.globe?.saturationShift ?? 0, t).toFixed(3)),
      brightnessShift: Number(interpolateNumber(fromState?.globe?.brightnessShift ?? 0, toState?.globe?.brightnessShift ?? fromState?.globe?.brightnessShift ?? 0, t).toFixed(3)),
      fogDensity: Number(interpolateNumber(fromState?.globe?.fogDensity ?? 0.00012, toState?.globe?.fogDensity ?? fromState?.globe?.fogDensity ?? 0.00012, t).toFixed(6)),
      layerStyles: layers
    },
    local: {
      accent: mixHex(fromState?.local?.accent || "#88d2f4", toState?.local?.accent || fromState?.local?.accent || "#88d2f4", t),
      road: mixHex(fromState?.local?.road || "#a3cbe6", toState?.local?.road || fromState?.local?.road || "#a3cbe6", t),
      hub: mixHex(fromState?.local?.hub || "#f8edb4", toState?.local?.hub || fromState?.local?.hub || "#f8edb4", t),
      facade: mixHex(fromState?.local?.facade || "#9cc8ec", toState?.local?.facade || fromState?.local?.facade || "#9cc8ec", t),
      roof: mixHex(fromState?.local?.roof || "#dceffb", toState?.local?.roof || fromState?.local?.roof || "#dceffb", t),
      parcel: mixHex(fromState?.local?.parcel || "#3e5d86", toState?.local?.parcel || fromState?.local?.parcel || "#3e5d86", t),
      plaza: mixHex(fromState?.local?.plaza || "#e1e9ea", toState?.local?.plaza || fromState?.local?.plaza || "#e1e9ea", t),
      water: mixHex(fromState?.local?.water || "#69c0ff", toState?.local?.water || fromState?.local?.water || "#69c0ff", t),
      greenery: mixHex(fromState?.local?.greenery || "#73d1a2", toState?.local?.greenery || fromState?.local?.greenery || "#73d1a2", t),
      transit: mixHex(fromState?.local?.transit || "#98eef9", toState?.local?.transit || fromState?.local?.transit || "#98eef9", t),
      landmark: mixHex(fromState?.local?.landmark || "#fef1b4", toState?.local?.landmark || fromState?.local?.landmark || "#fef1b4", t),
      glow: Number(interpolateNumber(fromState?.local?.glow ?? 0.2, toState?.local?.glow ?? fromState?.local?.glow ?? 0.2, t).toFixed(3)),
      roadGlow: Number(interpolateNumber(fromState?.local?.roadGlow ?? 0.16, toState?.local?.roadGlow ?? fromState?.local?.roadGlow ?? 0.16, t).toFixed(3)),
      buildingAlpha: Number(interpolateNumber(fromState?.local?.buildingAlpha ?? 0.62, toState?.local?.buildingAlpha ?? fromState?.local?.buildingAlpha ?? 0.62, t).toFixed(3)),
      infrastructureMix: Number(interpolateNumber(fromState?.local?.infrastructureMix ?? 0.16, toState?.local?.infrastructureMix ?? fromState?.local?.infrastructureMix ?? 0.16, t).toFixed(3)),
      sceneMood: t < 0.5 ? (fromState?.local?.sceneMood || "") : (toState?.local?.sceneMood || fromState?.local?.sceneMood || "")
    }
  };
}

function fract(value) {
  return value - Math.floor(value);
}

function seededNoise(seed, x, y, channel = 0) {
  const raw = Math.sin((x + 1) * 12.9898 + (y + 1) * 78.233 + (seed + channel) * 37.719) * 43758.5453;
  return fract(raw);
}

function smoothNoise(seed, x, y, channel = 0) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = x0 + 1;
  const y1 = y0 + 1;
  const sx = x - x0;
  const sy = y - y0;

  const n00 = seededNoise(seed, x0, y0, channel);
  const n10 = seededNoise(seed, x1, y0, channel);
  const n01 = seededNoise(seed, x0, y1, channel);
  const n11 = seededNoise(seed, x1, y1, channel);

  const ix0 = n00 * (1 - sx) + n10 * sx;
  const ix1 = n01 * (1 - sx) + n11 * sx;
  return ix0 * (1 - sy) + ix1 * sy;
}

function layeredNoise(seed, lonNorm, latNorm, channel = 0) {
  let amplitude = 1;
  let frequency = 1;
  let total = 0;
  let normalizer = 0;

  for (let octave = 0; octave < 5; octave += 1) {
    total += smoothNoise(seed, lonNorm * GRID_WIDTH * frequency, latNorm * GRID_HEIGHT * frequency, channel + octave * 17) * amplitude;
    normalizer += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }

  return total / normalizer;
}

function classifyBiome(tempC, moisture, elevationM) {
  if (elevationM > 3200) return "alpine";
  if (tempC < -8) return "ice";
  if (tempC < 2) return moisture > 0.45 ? "taiga" : "tundra";
  if (moisture < 0.16) return "desert";
  if (moisture < 0.3) return "steppe";
  if (tempC > 24 && moisture > 0.64) return "rainforest";
  if (tempC > 18 && moisture > 0.46) return "monsoon";
  if (moisture > 0.58) return "forest";
  return "temperate";
}

function sampleGrid(grid, xNorm, yNorm) {
  const height = grid.length;
  const width = grid[0].length;
  const x = clamp(xNorm, 0, 1) * (width - 1);
  const y = clamp(yNorm, 0, 1) * (height - 1);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(width - 1, x0 + 1);
  const y1 = Math.min(height - 1, y0 + 1);
  const tx = x - x0;
  const ty = y - y0;

  const v00 = grid[y0][x0];
  const v10 = grid[y0][x1];
  const v01 = grid[y1][x0];
  const v11 = grid[y1][x1];

  const top = v00 * (1 - tx) + v10 * tx;
  const bottom = v01 * (1 - tx) + v11 * tx;
  return top * (1 - ty) + bottom * ty;
}

function sampleClimate(grid, xNorm, yNorm) {
  const height = grid.length;
  const width = grid[0].length;
  const x = clamp(xNorm, 0, 1) * (width - 1);
  const y = clamp(yNorm, 0, 1) * (height - 1);
  return grid[Math.floor(y)][Math.floor(x)];
}

function offsetCoordinate(lat, lon, eastMeters, northMeters) {
  const latRadians = (lat * Math.PI) / 180;
  const nextLat = lat + (northMeters / 111320);
  const nextLon = lon + (eastMeters / (111320 * Math.max(Math.cos(latRadians), 0.2)));
  return {
    lat: Number(nextLat.toFixed(6)),
    lon: Number(nextLon.toFixed(6))
  };
}

function rotatePoint(eastMeters, northMeters, angleRadians) {
  return {
    east: eastMeters * Math.cos(angleRadians) - northMeters * Math.sin(angleRadians),
    north: eastMeters * Math.sin(angleRadians) + northMeters * Math.cos(angleRadians)
  };
}

function sampleSettlement(settlementGrid, lat, lon) {
  const xNorm = (lon + 180) / 360;
  const yNorm = (90 - lat) / 180;
  return sampleGrid(settlementGrid, xNorm, yNorm);
}

function polygonFromCenter(lat, lon, widthMeters, depthMeters, angleRadians) {
  const halfWidth = widthMeters / 2;
  const halfDepth = depthMeters / 2;
  const corners = [
    rotatePoint(-halfWidth, -halfDepth, angleRadians),
    rotatePoint(halfWidth, -halfDepth, angleRadians),
    rotatePoint(halfWidth, halfDepth, angleRadians),
    rotatePoint(-halfWidth, halfDepth, angleRadians)
  ];

  const coordinates = corners.map((corner) => {
    const point = offsetCoordinate(lat, lon, corner.east, corner.north);
    return [point.lon, point.lat];
  });
  coordinates.push(coordinates[0]);
  return coordinates;
}

function segmentLength(segment) {
  const [start, end] = segment.points;
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  return Math.sqrt((dx * dx) + (dy * dy));
}

function midpoint(segment) {
  const [start, end] = segment.points;
  return [
    Number(((start[0] + end[0]) / 2).toFixed(6)),
    Number(((start[1] + end[1]) / 2).toFixed(6))
  ];
}

function getVectorVisualBase(vector) {
  return VECTOR_VISUAL_MAP[vector] || VECTOR_VISUAL_MAP["knowledge acceleration"];
}

function buildEraVisualState(manifest, era, eraIndex) {
  const base = getVectorVisualBase(manifest.vector);
  const progress = eraIndex / Math.max((manifest.eras?.length || 4) - 1, 1);
  const deepFuture = progress > 0.66;
  const infrastructureMix = 0.16 + (progress * 0.32);
  const settlementAlpha = 0.36 + (progress * 0.24);
  const climateAlpha = 0.2 + ((1 - progress) * 0.18);

  return {
    year: era.year,
    globe: {
      baseColor: mixHex(base.globeBase, base.atmosphere, 0.12 + (progress * 0.22)),
      atmosphereTint: mixHex(base.atmosphere, "#ffffff", 0.12 + (progress * 0.08)),
      fogTint: mixHex(base.atmosphere, base.water, 0.35),
      hueShift: Number((base.hueBias + ((progress - 0.4) * 0.03)).toFixed(3)),
      saturationShift: Number((base.saturationBias + (progress * 0.08)).toFixed(3)),
      brightnessShift: Number((base.brightnessBias + (progress * 0.05)).toFixed(3)),
      fogDensity: Number((0.00011 + ((1 - progress) * 0.00005) + base.hazeBias).toFixed(6)),
      layerStyles: {
        surface: {
          alpha: 1,
          brightness: Number((1.04 + (progress * 0.08)).toFixed(3)),
          contrast: Number((1.12 + (progress * 0.12)).toFixed(3)),
          saturation: Number((1.14 + base.saturationBias + (progress * 0.18)).toFixed(3)),
          gamma: Number((0.95 + (progress * 0.08)).toFixed(3)),
          hue: Number((base.hueBias + (progress * 0.02)).toFixed(3))
        },
        elevation: {
          alpha: Number((0.28 + (progress * 0.08)).toFixed(3)),
          brightness: 1.04,
          contrast: 1.12,
          saturation: 1.02,
          gamma: 1,
          hue: 0
        },
        climate: {
          alpha: Number(climateAlpha.toFixed(3)),
          brightness: 1.03,
          contrast: 1.05,
          saturation: Number((1.1 + ((1 - progress) * 0.18)).toFixed(3)),
          gamma: 1,
          hue: Number((base.hueBias * 0.4).toFixed(3))
        },
        biomes: {
          alpha: Number((0.24 + (progress * 0.12)).toFixed(3)),
          brightness: 1.02,
          contrast: 1.08,
          saturation: Number((1.18 + (progress * 0.14)).toFixed(3)),
          gamma: 1,
          hue: Number((base.hueBias * 0.3).toFixed(3))
        },
        hydrology: {
          alpha: Number((0.34 + (progress * 0.16)).toFixed(3)),
          brightness: 1.06,
          contrast: 1.12,
          saturation: Number((1.18 + (progress * 0.1)).toFixed(3)),
          gamma: 1,
          hue: Number((base.hueBias - 0.01).toFixed(3))
        },
        settlement: {
          alpha: Number(settlementAlpha.toFixed(3)),
          brightness: Number((1.08 + (progress * 0.12)).toFixed(3)),
          contrast: Number((1.12 + (progress * 0.14)).toFixed(3)),
          saturation: Number((1.12 + (progress * 0.22)).toFixed(3)),
          gamma: Number((0.95 + (progress * 0.08)).toFixed(3)),
          hue: Number((base.hueBias * 0.45).toFixed(3))
        }
      }
    },
    local: {
      accent: mixHex(base.atmosphere, base.settlement, 0.12 + (progress * 0.16)),
      road: mixHex(base.facade, base.settlement, 0.08 + (progress * 0.08)),
      hub: mixHex(base.settlement, "#ffffff", 0.16 + (progress * 0.1)),
      facade: mixHex(base.facade, base.atmosphere, progress * 0.12),
      roof: mixHex(base.roof, "#ffffff", 0.08 + (progress * 0.16)),
      parcel: mixHex(base.parcel, base.facade, 0.14 + (progress * 0.12)),
      plaza: mixHex(base.plaza, base.settlement, 0.1 + (progress * 0.08)),
      water: mixHex(base.water, "#dff5ff", 0.14 + (progress * 0.08)),
      greenery: mixHex(base.vegetation, base.atmosphere, deepFuture ? 0.18 : 0.08),
      transit: mixHex(base.transit, "#ffffff", 0.1 + (progress * 0.12)),
      landmark: mixHex(base.landmark, "#ffffff", 0.08 + (progress * 0.1)),
      glow: deepFuture ? 0.34 : 0.2 + (progress * 0.08),
      roadGlow: 0.16 + (progress * 0.12),
      buildingAlpha: 0.62 + (progress * 0.12),
      sceneMood: deepFuture
        ? `By ${era.year}, the branch has fully reorganized its cities around ${manifest.vector}.`
        : `By ${era.year}, the branch is visibly reorganizing streets, blocks, and civic space around ${manifest.vector}.`,
      infrastructureMix: Number(infrastructureMix.toFixed(3))
    }
  };
}

function buildVisualProfile(manifest) {
  const base = getVectorVisualBase(manifest.vector);
  return {
    vector: manifest.vector,
    generatedFromPrompt: manifest.prompt,
    palette: {
      globeBase: base.globeBase,
      atmosphere: base.atmosphere,
      water: base.water,
      vegetation: base.vegetation,
      settlement: base.settlement
    },
    eraStates: (manifest.eras || []).map((era, eraIndex) => buildEraVisualState(manifest, era, eraIndex))
  };
}

function getCivilizationStageConfig(stageId) {
  return CIVILIZATION_STAGE_CONFIG[stageId] || CIVILIZATION_STAGE_CONFIG.agrarian;
}

function getBaselineStageIdForYear(year) {
  if (year < -10000) return "prehuman";
  if (year < -3500) return "forager";
  if (year < 900) return "proto-settlement";
  if (year < 1760) return "agrarian";
  if (year < 2070) return "industrial";
  if (year < 2350) return "networked";
  return "post-planetary";
}

function resolveCivilizationStage(manifest, year, progress, rawSettlementIntensity) {
  const baseStageId = getBaselineStageIdForYear(year);
  const baseStageIndex = CIVILIZATION_STAGE_ORDER.indexOf(baseStageId);
  const rule = STAGE_ACCELERATION_RULES[manifest.vector];
  let stageIndex = Math.max(baseStageIndex, 0);
  let branchOverrideReason = null;

  if (rule && year >= rule.thresholdYear && progress >= rule.minProgress && rawSettlementIntensity >= rule.minSettlement) {
    stageIndex = Math.min(stageIndex + rule.bonus, CIVILIZATION_STAGE_ORDER.length - 1);
    if (stageIndex > baseStageIndex) {
      branchOverrideReason = rule.reason;
    }
  }

  const stageId = CIVILIZATION_STAGE_ORDER[stageIndex];
  const config = getCivilizationStageConfig(stageId);
  return {
    id: stageId,
    label: config.label,
    builtEnvironmentLevel: config.builtEnvironmentLevel,
    detailMode: config.detailMode,
    allowStreetMode: config.allowStreetMode,
    branchOverrideReason
  };
}

function resolveHumanHistoryRange(manifest) {
  const eras = manifest.eras || [];
  const firstEraYear = eras[0]?.year || 0;
  const lastEraYear = eras[eras.length - 1]?.year || firstEraYear;
  const humanRule = HUMAN_START_RULES[manifest.vector] || {
    startYear: -180000,
    reason: "This branch starts at its earliest meaningful human baseline before authored divergence eras."
  };
  const settlementRule = SETTLEMENT_START_RULES[manifest.vector] || {
    year: -3500,
    reason: "The interactive branch timeline begins at the first durable settlements."
  };
  const historyStartYear = Math.min(humanRule.startYear, firstEraYear);
  const firstSettlementYear = Math.min(settlementRule.year, firstEraYear);
  return {
    historyStartYear,
    historyEndYear: lastEraYear,
    historyStartReason: humanRule.reason,
    firstSettlementYear,
    firstSettlementReason: settlementRule.reason,
    authoredStartYear: firstEraYear,
    authoredEndYear: lastEraYear
  };
}

function makeLocalTheme(baseLocal, district) {
  return {
    accent: baseLocal.accent,
    road: baseLocal.road,
    hub: baseLocal.hub,
    facade: baseLocal.facade,
    roof: baseLocal.roof,
    parcel: baseLocal.parcel,
    plaza: baseLocal.plaza,
    water: baseLocal.water,
    greenery: baseLocal.greenery,
    transit: baseLocal.transit,
    landmark: baseLocal.landmark,
    glow: baseLocal.glow,
    roadGlow: baseLocal.roadGlow,
    buildingAlpha: baseLocal.buildingAlpha,
    infrastructureMix: baseLocal.infrastructureMix,
    sceneMood: baseLocal.sceneMood,
    district
  };
}

function buildCampStageScene(manifest, hotspot, settlementScore, orientationSeed, orientation, stageId, localTheme) {
  const profile = STAGE_SCENE_PROFILES[stageId];
  const stage = getCivilizationStageConfig(stageId);
  const shelters = [];
  const trails = [];
  const hubs = [];
  const plazas = [];
  const parcels = [];
  const greenways = [];
  const water = [];
  const focusCoord = offsetCoordinate(hotspot.lat, hotspot.lng, (profile.campRadius || 22) * 0.8, -(profile.campRadius || 22) * 0.35);

  for (let index = 0; index < Math.max(profile.trailCount || 0, 2); index += 1) {
    const angle = orientation + (index * Math.PI / Math.max(profile.trailCount || 2, 2));
    const start = rotatePoint(-(profile.radiusMeters || 280) * 0.7, (index - 1) * (profile.campRadius || 24) * 0.7, angle);
    const end = rotatePoint((profile.radiusMeters || 280) * 0.7, (index - 1) * (profile.campRadius || 24) * 0.7, angle);
    const startCoord = offsetCoordinate(hotspot.lat, hotspot.lng, start.east, start.north);
    const endCoord = offsetCoordinate(hotspot.lat, hotspot.lng, end.east, end.north);
    trails.push({
      kind: stageId === "prehuman" ? "wild-track" : "trail",
      width: stageId === "prehuman" ? 2 : 3,
      points: [[startCoord.lon, startCoord.lat], [endCoord.lon, endCoord.lat]]
    });
  }

  if (stageId !== "prehuman") {
    const shelterCount = profile.shelterCount || 0;
    for (let index = 0; index < shelterCount; index += 1) {
      const angle = (index / Math.max(shelterCount, 1)) * Math.PI * 2;
      const radius = (profile.campRadius || 22) + ((index % 3) * 6);
      const offset = rotatePoint(Math.cos(angle) * radius, Math.sin(angle) * radius, orientation);
      const coord = offsetCoordinate(hotspot.lat, hotspot.lng, offset.east, offset.north);
      shelters.push({
        center: [coord.lon, coord.lat],
        width: 8 + (index % 3) * 3,
        depth: 8 + ((index + 1) % 3) * 3,
        height: stageId === "forager" ? 5 + (index % 2) * 2 : 7 + (index % 3) * 2
      });
    }

    const hubCoord = offsetCoordinate(hotspot.lat, hotspot.lng, 0, 0);
    hubs.push({ center: [hubCoord.lon, hubCoord.lat], radius: stageId === "forager" ? 16 : 22 });
    plazas.push({
      kind: stageId === "forager" ? "camp-ring" : "commons",
      center: [hubCoord.lon, hubCoord.lat],
      polygon: polygonFromCenter(hubCoord.lat, hubCoord.lon, (profile.campRadius || 22) * 2.3, (profile.campRadius || 22) * 2.1, orientation)
    });
  }

  if (stageId === "proto-settlement") {
    for (let patchIndex = 0; patchIndex < 4; patchIndex += 1) {
      const offset = rotatePoint((patchIndex - 1.5) * 18, (profile.campRadius || 22) * 1.7, orientation);
      const coord = offsetCoordinate(hotspot.lat, hotspot.lng, offset.east, offset.north);
      parcels.push({
        center: [coord.lon, coord.lat],
        polygon: polygonFromCenter(coord.lat, coord.lon, 18, 14, orientation),
        tone: 0.22
      });
    }
  }

  const greenStart = offsetCoordinate(hotspot.lat, hotspot.lng, -(profile.radiusMeters || 280) * 0.8, (profile.radiusMeters || 280) * 0.25);
  const greenEnd = offsetCoordinate(hotspot.lat, hotspot.lng, (profile.radiusMeters || 280) * 0.8, (profile.radiusMeters || 280) * 0.25);
  greenways.push({
    width: 16 + settlementScore * 8,
    points: [[greenStart.lon, greenStart.lat], [greenEnd.lon, greenEnd.lat]]
  });

  if (manifest.vector === "maritime urbanism") {
    const startCoord = offsetCoordinate(hotspot.lat, hotspot.lng, (profile.radiusMeters || 280) * 0.9, -(profile.radiusMeters || 280) * 0.75);
    const endCoord = offsetCoordinate(hotspot.lat, hotspot.lng, (profile.radiusMeters || 280) * 0.9, (profile.radiusMeters || 280) * 0.75);
    water.push({
      kind: "shoreline",
      width: 10,
      points: [[startCoord.lon, startCoord.lat], [endCoord.lon, endCoord.lat]]
    });
  }

  return {
    stageId,
    stageLabel: stage.label,
    builtEnvironmentLevel: stage.builtEnvironmentLevel,
    detailMode: stage.detailMode,
    allowStreetMode: stage.allowStreetMode,
    description: stageId === "prehuman"
      ? `${hotspot.name} is still wilderness in this year, with no permanent built form.`
      : `${hotspot.name} is in ${withIndefiniteArticle(stage.label.toLowerCase())} phase, showing sparse camps, foot trails, and limited fixed structures.`,
    theme: localTheme,
    focus: { lat: focusCoord.lat, lng: focusCoord.lon },
    focusAltitude: profile.focusAltitude,
    focusRangeMeters: profile.focusRangeMeters,
    pitchDegrees: profile.pitchDegrees,
    headingDegrees: orientationSeed,
    radiusMeters: profile.radiusMeters,
    streetSegments: trails,
    buildings: shelters,
    hubs,
    landmarks: [],
    plazas,
    parcels,
    water,
    transit: [],
    greenways,
    zoomTiers: [
      { id: "district", label: "Region", maxCameraHeight: 1400, roads: trails.slice(0, 1), buildings: [], hubs, landmarks: [], plazas: [], parcels: [], water, transit: [], greenways },
      { id: "neighborhood", label: stageId === "prehuman" ? "Wilds" : "Camp", maxCameraHeight: 720, roads: trails.slice(0, 2), buildings: shelters.filter((_, index) => index % 2 === 0), hubs, landmarks: [], plazas, parcels: [], water, transit: [], greenways },
      { id: "block", label: stageId === "prehuman" ? "Track" : "Trail", maxCameraHeight: 280, roads: trails, buildings: shelters, hubs, landmarks: [], plazas, parcels, water, transit: [], greenways },
      { id: "street", label: stageId === "prehuman" ? "Ground" : "Hearth", maxCameraHeight: 120, roads: trails, buildings: shelters, hubs, landmarks: [], plazas, parcels, water, transit: [], greenways }
    ]
  };
}

function buildUrbanStageScene(manifest, hotspot, hotspotIndex, settlementScore, orientationSeed, orientation, stageId, localTheme) {
  const profile = STAGE_SCENE_PROFILES[stageId];
  const stage = getCivilizationStageConfig(stageId);
  const isAgrarian = stageId === "agrarian";
  const density = profile.density;
  const blockRows = Math.max(isAgrarian ? 1 : 2, Math.round((isAgrarian ? 2 : profile.blockRowsBase) + (settlementScore * (isAgrarian ? 1.8 : 3.8))));
  const blockCols = Math.max(isAgrarian ? 1 : 2, Math.round((isAgrarian ? 2 : profile.blockColsBase) + (settlementScore * (isAgrarian ? 2.2 : 4.4))));
  const spacingMeters = Math.max(isAgrarian ? 72 : 46, Math.round((isAgrarian ? profile.spacingBase + 16 : profile.spacingBase) - profile.spacingReduction - (settlementScore * (isAgrarian ? 12 : 26))));
  const streetSegments = [];
  const secondarySegments = [];
  const alleySegments = [];
  const buildings = [];
  const hubs = [];
  const diagonalSegments = [];
  const parcels = [];
  const plazas = [];
  const greenways = [];
  const waterFeatures = [];
  const transitLoops = [];
  const landmarks = [];
  const focusOffset = rotatePoint(spacingMeters * 0.24, -spacingMeters * 0.15, orientation);
  const focusCoord = offsetCoordinate(hotspot.lat, hotspot.lng, focusOffset.east, focusOffset.north);
  const stageIndex = CIVILIZATION_STAGE_ORDER.indexOf(stageId);

  for (let row = -blockRows; row <= blockRows; row += 1) {
    const start = rotatePoint(-blockCols * spacingMeters, row * spacingMeters, orientation);
    const end = rotatePoint(blockCols * spacingMeters, row * spacingMeters, orientation);
    const startCoord = offsetCoordinate(hotspot.lat, hotspot.lng, start.east, start.north);
    const endCoord = offsetCoordinate(hotspot.lat, hotspot.lng, end.east, end.north);
    streetSegments.push({
      kind: isAgrarian ? (row === 0 ? "road" : "lane") : (row === 0 ? "avenue" : "street"),
      width: isAgrarian ? (row === 0 ? 4 : 2 + Math.round(density * 1.1)) : (row === 0 ? 6 + stageIndex * 1.5 : 3 + Math.round(density * 2.2)),
      points: [[startCoord.lon, startCoord.lat], [endCoord.lon, endCoord.lat]]
    });
  }

  for (let col = -blockCols; col <= blockCols; col += 1) {
    const start = rotatePoint(col * spacingMeters, -blockRows * spacingMeters, orientation);
    const end = rotatePoint(col * spacingMeters, blockRows * spacingMeters, orientation);
    const startCoord = offsetCoordinate(hotspot.lat, hotspot.lng, start.east, start.north);
    const endCoord = offsetCoordinate(hotspot.lat, hotspot.lng, end.east, end.north);
    streetSegments.push({
      kind: isAgrarian ? (col === 0 ? "road" : "lane") : (col === 0 ? "spine" : "street"),
      width: isAgrarian ? (col === 0 ? 4 : 2 + Math.round(density * 1.1)) : (col === 0 ? 7 + stageIndex * 1.5 : 3 + Math.round(density * 2.2)),
      points: [[startCoord.lon, startCoord.lat], [endCoord.lon, endCoord.lat]]
    });
  }

  for (let row = -blockRows; row < blockRows; row += 1) {
    for (let col = -blockCols; col < blockCols; col += 1) {
      const center = rotatePoint((col + 0.5) * spacingMeters, (row + 0.5) * spacingMeters, orientation);
      const centerCoord = offsetCoordinate(hotspot.lat, hotspot.lng, center.east, center.north);
      const urbanCoreBias = Math.max(0, 1 - ((Math.abs(row) + Math.abs(col)) / Math.max(blockRows, blockCols, 1)));
      parcels.push({
        center: [centerCoord.lon, centerCoord.lat],
        polygon: polygonFromCenter(centerCoord.lat, centerCoord.lon, Math.round(11 + urbanCoreBias * 10), Math.round(10 + urbanCoreBias * 8), orientation),
        tone: Number((0.26 + urbanCoreBias * 0.32).toFixed(3))
      });

      if ((row + col + stageIndex) % 3 !== 0) {
        const alleyStart = rotatePoint(col * spacingMeters, (row + 0.5) * spacingMeters, orientation);
        const alleyEnd = rotatePoint((col + 1) * spacingMeters, (row + 0.5) * spacingMeters, orientation);
        const alleyStartCoord = offsetCoordinate(hotspot.lat, hotspot.lng, alleyStart.east, alleyStart.north);
        const alleyEndCoord = offsetCoordinate(hotspot.lat, hotspot.lng, alleyEnd.east, alleyEnd.north);
        alleySegments.push({
          kind: "lane",
          width: 2 + Math.round(urbanCoreBias * 2),
          points: [[alleyStartCoord.lon, alleyStartCoord.lat], [alleyEndCoord.lon, alleyEndCoord.lat]]
        });
      }
    }
  }

  if (!isAgrarian) {
    for (let diagonalIndex = -Math.min(blockRows, blockCols); diagonalIndex <= Math.min(blockRows, blockCols); diagonalIndex += 2) {
      const start = rotatePoint((-blockCols + Math.max(0, diagonalIndex)) * spacingMeters, (-blockRows + Math.max(0, -diagonalIndex)) * spacingMeters, orientation);
      const end = rotatePoint((blockCols - Math.max(0, -diagonalIndex)) * spacingMeters, (blockRows - Math.max(0, diagonalIndex)) * spacingMeters, orientation);
      const startCoord = offsetCoordinate(hotspot.lat, hotspot.lng, start.east, start.north);
      const endCoord = offsetCoordinate(hotspot.lat, hotspot.lng, end.east, end.north);
      diagonalSegments.push({
        kind: "connector",
        width: 3 + Math.round(density * 2),
        points: [[startCoord.lon, startCoord.lat], [endCoord.lon, endCoord.lat]]
      });
    }
  }

  for (let row = -blockRows; row < blockRows; row += 1) {
    for (let col = -blockCols; col < blockCols; col += 1) {
      const parity = (row + col + manifest.seed + hotspotIndex + stageIndex) % 5;
      if (parity === 0 && (Math.abs(row) + Math.abs(col)) > (isAgrarian ? 1 : 2)) {
        continue;
      }
      const center = rotatePoint((col + 0.5) * spacingMeters, (row + 0.5) * spacingMeters, orientation);
      const centerCoord = offsetCoordinate(hotspot.lat, hotspot.lng, center.east, center.north);
      const urbanCoreBias = Math.max(0, 1 - ((Math.abs(row) + Math.abs(col)) / Math.max(blockRows, blockCols, 1)));
      buildings.push({
        center: [centerCoord.lon, centerCoord.lat],
        width: Math.round((isAgrarian ? 12 : 16) + parity * (isAgrarian ? 4 : 7) + urbanCoreBias * (isAgrarian ? 8 : 12)),
        depth: Math.round((isAgrarian ? 10 : 14) + ((parity + 1) % 4) * (isAgrarian ? 3 : 6) + urbanCoreBias * (isAgrarian ? 7 : 11)),
        height: Math.round((isAgrarian ? 6 : 10) + (settlementScore * (isAgrarian ? 24 : 74)) + (stageIndex * (isAgrarian ? 5 : 22)) + (urbanCoreBias * (isAgrarian ? 10 : 42)) + (parity * (isAgrarian ? 2 : 6)))
      });
    }
  }

  for (let hubIndex = 0; hubIndex < (isAgrarian ? 2 : 3); hubIndex += 1) {
    const orbital = rotatePoint(Math.cos((hubIndex / 3) * Math.PI * 2) * (spacingMeters * 1.7), Math.sin((hubIndex / 3) * Math.PI * 2) * (spacingMeters * 1.7), orientation + (stageIndex * 0.08));
    const hubCoord = offsetCoordinate(hotspot.lat, hotspot.lng, orbital.east, orbital.north);
    hubs.push({ center: [hubCoord.lon, hubCoord.lat], radius: Math.round(42 + stageIndex * 16 + (hubIndex * 8)) });
  }

  const channelEast = spacingMeters * (blockCols + 0.5);
  const channelStart = rotatePoint(channelEast, -blockRows * spacingMeters * 1.05, orientation);
  const channelEnd = rotatePoint(channelEast, blockRows * spacingMeters * 1.05, orientation);
  const channelStartCoord = offsetCoordinate(hotspot.lat, hotspot.lng, channelStart.east, channelStart.north);
  const channelEndCoord = offsetCoordinate(hotspot.lat, hotspot.lng, channelEnd.east, channelEnd.north);
  waterFeatures.push({
    kind: manifest.vector === "maritime urbanism" ? "tidal-canal" : "watercourse",
    width: Math.round((10 + stageIndex * 4) * (manifest.vector === "maritime urbanism" ? 1.4 : 1)),
    points: [[channelStartCoord.lon, channelStartCoord.lat], [channelEndCoord.lon, channelEndCoord.lat]]
  });

  for (let greenIndex = -1; greenIndex <= 1; greenIndex += 1) {
    const greenStart = rotatePoint(-blockCols * spacingMeters * 0.9, greenIndex * spacingMeters * 2.2, orientation + 0.18);
    const greenEnd = rotatePoint(blockCols * spacingMeters * 0.9, greenIndex * spacingMeters * 2.2, orientation + 0.18);
    const greenStartCoord = offsetCoordinate(hotspot.lat, hotspot.lng, greenStart.east, greenStart.north);
    const greenEndCoord = offsetCoordinate(hotspot.lat, hotspot.lng, greenEnd.east, greenEnd.north);
    greenways.push({
      width: Math.round(14 + stageIndex * 3 + settlementScore * 8),
      points: [[greenStartCoord.lon, greenStartCoord.lat], [greenEndCoord.lon, greenEndCoord.lat]]
    });
  }

  if (stage.builtEnvironmentLevel >= 4) {
    const loopRadius = spacingMeters * (2.1 + stageIndex * 0.32);
    const loopPoints = [];
    for (let step = 0; step <= 12; step += 1) {
      const angle = (step / 12) * Math.PI * 2;
      const orbital = rotatePoint(Math.cos(angle) * loopRadius, Math.sin(angle) * loopRadius, orientation);
      const coord = offsetCoordinate(hotspot.lat, hotspot.lng, orbital.east, orbital.north);
      loopPoints.push([coord.lon, coord.lat]);
    }
    transitLoops.push({
      kind: manifest.vector === "civic computation" ? "signal-loop" : "tram-loop",
      width: 3 + Math.max(0, stageIndex - 3),
      points: loopPoints
    });
  }

  if (!isAgrarian) {
    hubs.forEach((hub, hubIndex) => {
      landmarks.push({
        kind: stage.label,
        center: hub.center,
        radius: Math.round(hub.radius * (1.08 + stageIndex * 0.06)),
        height: Math.round(18 + settlementScore * 72 + stageIndex * 22 + hubIndex * 12)
      });
    });
  }

  for (let plazaIndex = 0; plazaIndex < 3; plazaIndex += 1) {
    const plazaOffset = rotatePoint((plazaIndex - 1) * spacingMeters * 2, 0, orientation);
    const plazaCoord = offsetCoordinate(hotspot.lat, hotspot.lng, plazaOffset.east, plazaOffset.north);
    plazas.push({
      kind: stageId === "agrarian" ? "market-green" : "civic-plaza",
      center: [plazaCoord.lon, plazaCoord.lat],
      polygon: polygonFromCenter(plazaCoord.lat, plazaCoord.lon, 26 + stageIndex * 6, 26 + stageIndex * 6, orientation)
    });
  }

  const districtRoads = isAgrarian
    ? streetSegments.filter((segment) => segment.kind === "road")
    : streetSegments.filter((segment) => segment.kind === "avenue" || segment.kind === "spine").concat(diagonalSegments);
  const neighborhoodRoads = districtRoads.concat(secondarySegments.filter((_, index) => index % 2 === 0));
  const blockRoads = neighborhoodRoads.concat(streetSegments.filter((segment) => isAgrarian ? segment.kind === "lane" : segment.kind === "street"));
  const streetRoads = blockRoads.concat(alleySegments);
  const districtBuildings = buildings.filter((_, index) => isAgrarian ? index % 4 === 0 : index % 5 === 0);
  const neighborhoodBuildings = buildings.filter((_, index) => isAgrarian ? index % 3 !== 1 : index % 2 === 0);
  const blockBuildings = buildings.filter((_, index) => isAgrarian ? index % 5 !== 2 : index % 4 !== 1);
  const streetBuildings = buildings;

  return {
    stageId,
    stageLabel: stage.label,
    builtEnvironmentLevel: stage.builtEnvironmentLevel,
    detailMode: stage.detailMode,
    allowStreetMode: stage.allowStreetMode,
    description: `${hotspot.name} is in ${withIndefiniteArticle(stage.label.toLowerCase())} phase, with ${streetRoads.length} movement corridors and ${streetBuildings.length} built forms that match this branch stage.`,
    theme: localTheme,
    focus: { lat: focusCoord.lat, lng: focusCoord.lon },
    focusAltitude: Math.max(70, Math.round(profile.focusAltitude - (settlementScore * 54))),
    focusRangeMeters: Math.max(36, Math.round(profile.focusRangeMeters - (settlementScore * 24))),
    pitchDegrees: profile.pitchDegrees,
    headingDegrees: orientationSeed,
    radiusMeters: Math.round((Math.max(blockRows, blockCols) * spacingMeters * 0.5) + profile.radiusMeters),
    streetSegments: streetRoads,
    buildings: streetBuildings,
    hubs,
    landmarks,
    plazas,
    parcels,
    water: waterFeatures,
    transit: transitLoops,
    greenways,
    zoomTiers: [
      { id: "district", label: stageId === "agrarian" ? "Region" : "District", maxCameraHeight: 2200, roads: districtRoads, buildings: districtBuildings, hubs, landmarks, plazas: plazas.slice(0, 2), parcels: [], water: waterFeatures, transit: transitLoops, greenways },
      { id: "neighborhood", label: stageId === "agrarian" ? "Village" : "Neighborhood", maxCameraHeight: 1200, roads: neighborhoodRoads, buildings: neighborhoodBuildings, hubs, landmarks, plazas, parcels: parcels.filter((_, index) => index % 3 === 0), water: waterFeatures, transit: transitLoops, greenways },
      { id: "block", label: stageId === "agrarian" ? "Commons" : "Block", maxCameraHeight: 520, roads: blockRoads, buildings: blockBuildings, hubs, landmarks, plazas, parcels: parcels.filter((_, index) => index % 2 === 0), water: waterFeatures, transit: transitLoops, greenways },
      { id: "street", label: stageId === "agrarian" ? "Lane" : "Street", maxCameraHeight: 190, roads: streetRoads, buildings: streetBuildings, hubs, landmarks, plazas, parcels, water: waterFeatures, transit: transitLoops, greenways }
    ]
  };
}

function buildLocalScenes(manifest, fields) {
  const theme = STREET_THEME_MAP[manifest.vector] || STREET_THEME_MAP["knowledge acceleration"];
  const visualProfile = manifest.visualProfile || buildVisualProfile(manifest);
  const historyRange = resolveHumanHistoryRange(manifest);
  const hotspots = (manifest.hotspots || []).map((hotspot, hotspotIndex) => {
    const settlementScore = sampleSettlement(fields.settlements, hotspot.lat, hotspot.lng);
    const orientationSeed = ((manifest.seed * 37) + (hotspotIndex * 17)) % 360;
    const orientation = (orientationSeed * Math.PI) / 180;
    const baseLocal = visualProfile.eraStates?.[0]?.local || buildEraVisualState(manifest, manifest.eras?.[0] || { year: 0 }, 0).local;
    const localTheme = makeLocalTheme(baseLocal, theme.district);
    const stageScenes = CIVILIZATION_STAGE_ORDER.map((stageId) => {
      if (stageId === "prehuman" || stageId === "forager" || stageId === "proto-settlement") {
        return buildCampStageScene(manifest, hotspot, settlementScore, orientationSeed, orientation, stageId, localTheme);
      }
      return buildUrbanStageScene(manifest, hotspot, hotspotIndex, settlementScore, orientationSeed, orientation, stageId, localTheme);
    });

      return {
        hotspotIndex,
        name: hotspot.name,
        lat: hotspot.lat,
        lng: hotspot.lng,
        settlementScore: Number(settlementScore.toFixed(3)),
        stageScenes: stageScenes.map((scene) => ({
          ...scene,
          yearRange: scene.stageId === "prehuman" ? { start: historyRange.historyStartYear, end: historyRange.firstSettlementYear - 1 }
            : scene.stageId === "forager" ? { start: historyRange.firstSettlementYear, end: -1501 }
            : scene.stageId === "proto-settlement" ? { start: -1500, end: 899 }
            : scene.stageId === "agrarian" ? { start: 900, end: 1759 }
            : scene.stageId === "industrial" ? { start: 1760, end: 2069 }
            : scene.stageId === "networked" ? { start: 2070, end: 2349 }
            : { start: 2350, end: historyRange.historyEndYear }
        }))
      };
    });

  return {
    generatedAt: new Date().toISOString(),
    stageOrder: CIVILIZATION_STAGE_ORDER,
    hotspots
  };
}

function summarizeYearState(manifest, year, climateShift, seaLevelShift, settlementShift, vegetationShift, stageRecord) {
  const branch = manifest.vector || "alternate development";
  const warming = climateShift >= 0 ? "warmer" : "cooler";
  const coast = seaLevelShift >= 0 ? "higher coastlines" : "lower coastlines";
  const stageText = stageRecord ? `${withIndefiniteArticle(stageRecord.label.toLowerCase())} stage` : "a branch stage";
  return `In ${year}, ${branch} is in ${stageText}, with a ${warming} atmosphere, ${coast}, ${Math.round(vegetationShift * 100)}% vegetation vitality, and ${Math.round(settlementShift * 100)}% settlement intensity relative to the branch baseline.`;
}

function buildYearTileSvg(manifest, yearState, layer) {
  const palette = manifest.visualProfile?.palette || {};
  const render = yearState.render || {};
  const atmosphere = yearState.systems.atmosphere;
  const ocean = yearState.systems.ocean;
  const vegetation = yearState.systems.vegetation;
  const ice = yearState.systems.ice;
  const settlement = yearState.systems.settlement;
  const landA = scaleHex(render.local?.greenery || palette.vegetation || "#6fbf85", 0.78 + vegetation.vitalityIndex * 0.35);
  const landB = mixHex(render.local?.greenery || palette.vegetation || "#6fbf85", render.local?.parcel || palette.globeBase || "#22364c", 0.24 + settlement.intensityIndex * 0.18);
  const landC = mixHex(render.local?.roof || "#dceffb", render.local?.greenery || "#6fbf85", 0.34);
  const waterA = mixHex(render.local?.water || palette.water || "#5abfff", palette.globeBase || "#0b213d", 0.42);
  const waterB = mixHex(render.local?.water || palette.water || "#5abfff", "#ffffff", 0.12 + Math.max(0, ocean.surfaceTempAnomalyC) * 0.06);
  const settlementGlow = render.local?.hub || palette.settlement || "#f7e9a6";
  const atmosphereTint = render.globe?.atmosphereTint || palette.atmosphere || "#88d8ff";
  const iceColor = mixHex("#eef7ff", atmosphereTint, 0.08);
  const waveY = 658 + Math.round(ocean.seaLevelMeters * 3);
  const cloudOpacity = clamp(atmosphere.cloudCover, 0.2, 0.86);
  const iceOpacity = clamp(ice.polarExtentIndex, 0.08, 0.92);
  const builtLevel = yearState.builtEnvironmentLevel || 0;
  const settlementOpacity = clamp(settlement.intensityIndex * 0.72 * Math.max(builtLevel / 6, 0.08), 0.02, 0.84);
  const sparseFootprint = builtLevel <= 2;
  const naturalLandMix = builtLevel <= 1 ? 0.08 : builtLevel <= 3 ? 0.16 : 0.24;

  if (layer === "climate") {
    return `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1024">
        <defs>
          <linearGradient id="sky" x1="0%" x2="100%" y1="0%" y2="100%">
            <stop offset="0%" stop-color="${atmosphereTint}"/>
            <stop offset="100%" stop-color="${mixHex(atmosphereTint, waterA, 0.45)}"/>
          </linearGradient>
        </defs>
        <rect width="2048" height="1024" fill="${mixHex("#102139", "#2b3d5c", 0.28)}"/>
        <rect width="2048" height="1024" fill="url(#sky)" opacity="${cloudOpacity}"/>
        <path d="M0 ${waveY}C224 ${waveY - 34} 518 ${waveY + 18} 768 ${waveY - 6}C1064 ${waveY - 38} 1358 ${waveY + 42} 1656 ${waveY + 10}C1864 ${waveY - 12} 1970 ${waveY + 20} 2048 ${waveY + 8}V1024H0Z" fill="${waterA}" opacity="0.66"/>
        <rect x="0" y="${Math.round(64 + (1 - ice.polarExtentIndex) * 80)}" width="2048" height="${Math.round(120 + ice.polarExtentIndex * 140)}" fill="${iceColor}" opacity="${iceOpacity * 0.42}"/>
        <rect x="0" y="${Math.round(920 - ice.polarExtentIndex * 110)}" width="2048" height="${Math.round(104 + ice.polarExtentIndex * 110)}" fill="${iceColor}" opacity="${iceOpacity * 0.36}"/>
      </svg>
    `;
  }

  if (layer === "settlement") {
    if (builtLevel === 0) {
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1024">
          <rect width="2048" height="1024" fill="${mixHex(palette.globeBase || "#0b213d", "#09131f", 0.42)}"/>
        </svg>
      `;
    }

    if (sparseFootprint) {
      return `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1024">
          <rect width="2048" height="1024" fill="${mixHex(palette.globeBase || "#0b213d", "#09131f", 0.4)}"/>
          <g opacity="${settlementOpacity}">
            <circle cx="332" cy="344" r="${6 + settlement.intensityIndex * 10}" fill="${settlementGlow}"/>
            <circle cx="882" cy="418" r="${5 + settlement.intensityIndex * 9}" fill="${settlementGlow}"/>
            <circle cx="1398" cy="304" r="${5 + settlement.intensityIndex * 8}" fill="${settlementGlow}"/>
            <path d="M332 344L882 418" stroke="${mixHex(settlementGlow, waterB, 0.2)}" stroke-width="${1 + settlement.connectivityIndex * 3}" opacity="0.4"/>
          </g>
        </svg>
      `;
    }

    return `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1024">
        <rect width="2048" height="1024" fill="${mixHex(palette.globeBase || "#0b213d", "#09131f", 0.38)}"/>
        <g opacity="${settlementOpacity}">
          <circle cx="332" cy="344" r="${22 + settlement.intensityIndex * 32}" fill="${settlementGlow}"/>
          <circle cx="882" cy="418" r="${18 + settlement.connectivityIndex * 30}" fill="${settlementGlow}"/>
          <circle cx="1398" cy="304" r="${16 + settlement.intensityIndex * 24}" fill="${settlementGlow}"/>
          <path d="M312 362L864 428L1406 324" stroke="${mixHex(settlementGlow, "#ffffff", 0.2)}" stroke-width="${6 + settlement.connectivityIndex * 7}" opacity="0.76"/>
          <path d="M268 512L812 584L1602 616" stroke="${mixHex(settlementGlow, waterB, 0.24)}" stroke-width="${4 + settlement.connectivityIndex * 6}" opacity="0.58"/>
        </g>
      </svg>
    `;
  }

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1024">
      <defs>
        <linearGradient id="ocean" x1="0%" x2="100%" y1="0%" y2="100%">
          <stop offset="0%" stop-color="${waterA}"/>
          <stop offset="100%" stop-color="${waterB}"/>
        </linearGradient>
        <radialGradient id="atmo" cx="40%" cy="28%" r="74%">
          <stop offset="0%" stop-color="${atmosphereTint}" stop-opacity="${cloudOpacity}"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="2048" height="1024" fill="url(#ocean)"/>
      <rect width="2048" height="1024" fill="url(#atmo)"/>
      <path d="M208 244C402 132 636 120 828 182C1024 244 1206 210 1452 300C1640 370 1824 472 1964 628L1898 892L110 892Z" fill="${landA}" opacity="${0.9 + naturalLandMix * 0.1}"/>
      <path d="M92 ${waveY}C256 ${waveY - 58} 506 ${waveY - 28} 702 ${waveY + 12}C968 ${waveY + 66} 1238 ${waveY + 36} 1502 ${waveY + 92}C1738 ${waveY + 140} 1918 ${waveY + 124} 2048 ${waveY + 146}V1024H0Z" fill="${landB}" opacity="${0.74 + naturalLandMix * 0.5}"/>
      <path d="M356 126C548 72 822 80 1046 126C1266 172 1478 166 1718 254C1882 316 1984 350 2048 396V486C1840 404 1662 392 1452 370C1246 348 1120 384 906 342C706 304 550 238 388 236C244 234 126 248 0 304V216C110 178 214 154 356 126Z" fill="${landC}" opacity="0.72"/>
      <rect x="0" y="${Math.round(44 + (1 - ice.polarExtentIndex) * 90)}" width="2048" height="${Math.round(144 + ice.polarExtentIndex * 150)}" fill="${iceColor}" opacity="${iceOpacity * 0.72}"/>
      <rect x="0" y="${Math.round(900 - ice.polarExtentIndex * 130)}" width="2048" height="${Math.round(130 + ice.polarExtentIndex * 124)}" fill="${iceColor}" opacity="${iceOpacity * 0.68}"/>
      <g opacity="${settlementOpacity}">
        <circle cx="332" cy="344" r="${sparseFootprint ? 7 + settlement.intensityIndex * 8 : 16 + settlement.intensityIndex * 28}" fill="${settlementGlow}"/>
        <circle cx="882" cy="418" r="${sparseFootprint ? 6 + settlement.connectivityIndex * 7 : 14 + settlement.connectivityIndex * 24}" fill="${settlementGlow}"/>
        <circle cx="1398" cy="304" r="${sparseFootprint ? 6 + settlement.intensityIndex * 7 : 14 + settlement.intensityIndex * 20}" fill="${settlementGlow}"/>
      </g>
    </svg>
  `;
}

function buildYearlyStates(manifest, fields) {
  const eras = manifest.eras || [];
  const visualStates = manifest.visualProfile?.eraStates || [];
  const historyRange = resolveHumanHistoryRange(manifest);
  const startYear = historyRange.firstSettlementYear;
  const endYear = historyRange.historyEndYear;
  const authoredStartYear = historyRange.authoredStartYear;
  const startSeaLevel = manifest.physicalModel?.seaLevelShiftMeters || 0;
  const climateBias = manifest.physicalModel?.climateBiasCelsius || 0;
  const settlementMean = fields.settlements.flat().reduce((sum, value) => sum + value, 0) / (GRID_WIDTH * GRID_HEIGHT);
  const hydrologyMean = fields.hydrology.flat().reduce((sum, value) => sum + value.runoff, 0) / (GRID_WIDTH * GRID_HEIGHT);
  const iceBase = clamp(1 - ((fields.stats.maxElevationMeters - 2000) / 9000), 0.18, 0.92);
  const years = [];

  for (let year = startYear; year <= endYear; year += 1) {
    let fromIndex = 0;
    let toIndex = Math.max(visualStates.length - 1, 0);
    for (let index = 0; index < eras.length - 1; index += 1) {
      if (year >= eras[index].year && year <= eras[index + 1].year) {
        fromIndex = index;
        toIndex = index + 1;
        break;
      }
    }

    const fromEra = eras[fromIndex] || eras[0];
    const toEra = eras[toIndex] || eras[eras.length - 1] || fromEra;
    const isPreEra = year < authoredStartYear;
    const denominator = Math.max((toEra?.year || year) - (fromEra?.year || year), 1);
    const t = isPreEra ? 0 : clamp((year - (fromEra?.year || year)) / denominator, 0, 1);
    const progress = clamp((year - startYear) / Math.max(endYear - startYear, 1), 0, 1);
    const renderBase = isPreEra
      ? interpolateVisualState(visualStates[0], visualStates[0], 0, year)
      : interpolateVisualState(visualStates[fromIndex], visualStates[toIndex], t, year);
    const rawSettlementIntensity = settlementMean + (progress * 0.22);
    const stageRecord = resolveCivilizationStage(manifest, year, progress, rawSettlementIntensity);
    const stageConfig = getCivilizationStageConfig(stageRecord.id);
    const stageUrbanMultiplier = stageConfig.builtEnvironmentLevel / 6;
    const preEraBlend = isPreEra ? clamp((year - startYear) / Math.max(authoredStartYear - startYear, 1), 0, 1) : 1;
    const historicalLocal = stageRecord.builtEnvironmentLevel <= 3
      ? {
          facade: year < 1700 ? "#9b7b56" : "#ae8b62",
          roof: year < 1700 ? "#6f5438" : "#7f6242",
          road: year < 1700 ? "#8b775b" : "#9a8567",
          parcel: "#5d4a35",
          plaza: "#b79d74",
          transit: "#7e6c52",
          landmark: "#c7aa74",
          buildingAlpha: Number((0.3 + (stageUrbanMultiplier * 0.18)).toFixed(3)),
          infrastructureMix: Number((0.08 + (stageUrbanMultiplier * 0.08)).toFixed(3))
        }
      : null;
    const render = {
      ...renderBase,
      globe: {
        ...renderBase.globe,
        fogDensity: Number((renderBase.globe.fogDensity + (isPreEra ? 0.00003 * (1 - preEraBlend) : 0)).toFixed(6)),
        layerStyles: {
          ...renderBase.globe.layerStyles,
          settlement: {
            ...renderBase.globe.layerStyles.settlement,
            alpha: Number((renderBase.globe.layerStyles.settlement.alpha * Math.max(stageUrbanMultiplier, 0.05)).toFixed(3))
          },
          surface: {
            ...renderBase.globe.layerStyles.surface,
            saturation: Number((renderBase.globe.layerStyles.surface.saturation - (isPreEra ? 0.12 * (1 - preEraBlend) : 0)).toFixed(3))
          }
        }
      },
      local: {
        ...renderBase.local,
        ...(historicalLocal || {}),
        buildingAlpha: Number((((historicalLocal?.buildingAlpha ?? renderBase.local.buildingAlpha)) * Math.max(stageUrbanMultiplier, stageRecord.builtEnvironmentLevel <= 3 ? 0.7 : 0.2)).toFixed(3)),
        infrastructureMix: Number((((historicalLocal?.infrastructureMix ?? renderBase.local.infrastructureMix)) * Math.max(stageUrbanMultiplier, stageRecord.builtEnvironmentLevel <= 3 ? 0.6 : 0.18)).toFixed(3)),
        sceneMood: isPreEra
          ? `By ${year}, this branch is still in an early-human phase before its first authored divergence era.`
          : renderBase.local.sceneMood
      }
    };
    const atmosphere = {
      temperatureAnomalyC: Number((climateBias + ((progress - 0.3) * 2.2)).toFixed(2)),
      aerosolIndex: Number((0.22 + ((1 - progress) * 0.18) + (hydrologyMean * 0.04)).toFixed(3)),
      cloudCover: Number((0.44 + (hydrologyMean * 0.26) - (progress * 0.06)).toFixed(3)),
      stormEnergyIndex: Number((0.38 + (hydrologyMean * 0.24) + (progress * 0.18)).toFixed(3))
    };
    const ocean = {
      seaLevelMeters: Number((startSeaLevel + ((progress - 0.5) * 8)).toFixed(2)),
      surfaceTempAnomalyC: Number((atmosphere.temperatureAnomalyC * 0.62).toFixed(2)),
      currentIntensityIndex: Number((0.48 + (progress * 0.16) + (hydrologyMean * 0.14)).toFixed(3)),
      salinityShiftIndex: Number((-0.08 + (progress * 0.12)).toFixed(3))
    };
    const landUse = {
      cultivatedShare: Number(clamp(0.02 + (progress * 0.24) + (settlementMean * 0.08), 0, stageConfig.cultivatedCap).toFixed(3)),
      urbanShare: Number(clamp(0.01 + (progress * 0.22) + (settlementMean * 0.14), 0, stageConfig.urbanCap).toFixed(3)),
      restorationShare: Number((stageConfig.restorationFloor + (progress * 0.12) + ((1 - stageUrbanMultiplier) * 0.04)).toFixed(3)),
      extractionShare: Number(clamp(0.26 - (progress * 0.08) + ((1 - settlementMean) * 0.04) - (stageUrbanMultiplier * 0.03), 0.02, 0.34).toFixed(3))
    };
    const vegetation = {
      vitalityIndex: Number(clamp(0.48 + ((1 - stageUrbanMultiplier) * 0.12) + ((1 - Math.max(0, atmosphere.temperatureAnomalyC)) * 0.05), 0.12, 0.96).toFixed(3)),
      forestCoverShare: Number(clamp(0.34 + ((1 - stageUrbanMultiplier) * 0.18) + (hydrologyMean * 0.08), 0.08, 0.92).toFixed(3)),
      cropDiversityIndex: Number(clamp(0.08 + (progress * 0.18) + (settlementMean * 0.08), 0, 0.78).toFixed(3))
    };
    const ice = {
      polarExtentIndex: Number(clamp(iceBase - (progress * 0.18) - (Math.max(0, atmosphere.temperatureAnomalyC) * 0.03), 0.08, 0.95).toFixed(3)),
      glacierMassIndex: Number(clamp(iceBase - (progress * 0.22), 0.06, 0.96).toFixed(3)),
      albedoIndex: Number(clamp(0.64 - (progress * 0.14), 0.22, 0.76).toFixed(3))
    };
    const settlement = {
      intensityIndex: Number(clamp(rawSettlementIntensity, 0, stageConfig.settlementCap).toFixed(3)),
      connectivityIndex: Number(clamp(0.04 + (progress * 0.42), 0, stageConfig.connectivityCap).toFixed(3)),
      coastalUrbanShare: Number(clamp(0.02 + (progress * 0.12) + (ocean.seaLevelMeters > 0 ? 0.03 : 0), 0, Math.max(stageConfig.urbanCap, 0.02)).toFixed(3)),
      orbitalInfrastructureIndex: Number(clamp(progress > 0.7 ? ((progress - 0.7) / 0.3) * stageConfig.orbitalCap : 0, 0, stageConfig.orbitalCap).toFixed(3))
    };
    const yearState = {
      year,
      eraIndex: fromIndex,
      nextEraIndex: toIndex,
      phase: isPreEra
        ? `Early human baseline -> ${fromEra?.title || manifest.title}`
        : `${fromEra?.title || manifest.title} -> ${toEra?.title || fromEra?.title || manifest.title}`,
      progress,
      civilizationStage: stageRecord.id,
      civilizationStageLabel: stageRecord.label,
      builtEnvironmentLevel: stageRecord.builtEnvironmentLevel,
      detailMode: stageRecord.detailMode,
      allowStreetMode: stageRecord.allowStreetMode,
      branchOverrideReason: stageRecord.branchOverrideReason,
      historyStartYear: historyRange.historyStartYear,
      historyEndYear: historyRange.historyEndYear,
      historyStartReason: historyRange.historyStartReason,
      firstSettlementYear: historyRange.firstSettlementYear,
      firstSettlementReason: historyRange.firstSettlementReason,
      summary: summarizeYearState(
        manifest,
        year,
        atmosphere.temperatureAnomalyC,
        ocean.seaLevelMeters,
        settlement.intensityIndex,
        vegetation.vitalityIndex,
        stageRecord
      ),
      systems: {
        atmosphere,
        ocean,
        landUse,
        vegetation,
        ice,
        settlement
      },
      tiles: {
        surface: `./processed/history/tiles/${year}/surface/0/0/0.svg`,
        climate: `./processed/history/tiles/${year}/climate/0/0/0.svg`,
        settlement: `./processed/history/tiles/${year}/settlement/0/0/0.svg`
      },
      render
    };

    years.push(yearState);
  }

  return {
    generatedAt: new Date().toISOString(),
    startYear,
    endYear,
    historyStartYear: historyRange.historyStartYear,
    historyEndYear: historyRange.historyEndYear,
    historyStartReason: historyRange.historyStartReason,
    firstSettlementYear: historyRange.firstSettlementYear,
    firstSettlementReason: historyRange.firstSettlementReason,
    authoredStartYear: historyRange.authoredStartYear,
    authoredEndYear: historyRange.authoredEndYear,
    model: {
      startSeaLevel,
      climateBias,
      settlementMean: Number(settlementMean.toFixed(3)),
      hydrologyMean: Number(hydrologyMean.toFixed(3)),
      iceBase: Number(iceBase.toFixed(3))
    },
    count: years.length,
    years
  };
}

function loadSourceContext() {
  const context = {
    dem: null,
    climate: null,
    provenance: []
  };

  if (fs.existsSync(SOURCE_INDEX_PATH)) {
    const sourceIndex = readJson(SOURCE_INDEX_PATH);
    context.provenance.push(...(sourceIndex.datasets || []).filter((entry) => entry.status === "ready").map((entry) => `${entry.kind}:${entry.path}`));
  }

  if (fs.existsSync(SOURCE_DEM_PATH)) {
    context.dem = readJson(SOURCE_DEM_PATH);
  }

  if (fs.existsSync(SOURCE_CLIMATE_PATH)) {
    context.climate = readJson(SOURCE_CLIMATE_PATH);
  }

  if (!context.dem && !context.climate) {
    context.provenance.push("synthetic-fallback");
  }

  return context;
}

function generateFields(manifest, sourceContext) {
  const seed = manifest.seed;
  const model = manifest.physicalModel || {};
  const terrain = [];
  const climate = [];
  const hydrology = [];
  const biomes = [];
  const settlements = [];
  const rivers = [];
  const hotspotAnchors = (manifest.hotspots || []).map((hotspot) => ({
    name: hotspot.name,
    lon: hotspot.lng,
    lat: hotspot.lat
  }));

  let minElevation = Number.POSITIVE_INFINITY;
  let maxElevation = Number.NEGATIVE_INFINITY;

  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    const terrainRow = [];
    const climateRow = [];
    const hydrologyRow = [];
    const biomeRow = [];
    const settlementRow = [];

    const lat = 90 - (y / (GRID_HEIGHT - 1)) * 180;
    const latNorm = y / (GRID_HEIGHT - 1);
    const latitudeCooling = Math.cos((Math.abs(lat) / 90) * (Math.PI / 2));

    for (let x = 0; x < GRID_WIDTH; x += 1) {
      const lonNorm = x / (GRID_WIDTH - 1);
      const importedElevation = sourceContext.dem ? sampleGrid(sourceContext.dem.values, lonNorm, latNorm) : null;
      const importedClimate = sourceContext.climate ? sampleClimate(sourceContext.climate.values, lonNorm, latNorm) : null;

      const continentNoise = layeredNoise(seed, lonNorm, latNorm, 13);
      const mountainNoise = layeredNoise(seed + 100, lonNorm, latNorm, 29);
      const ridgeNoise = layeredNoise(seed + 200, lonNorm * 1.6, latNorm * 1.4, 41);
      const wetNoise = layeredNoise(seed + 300, lonNorm, latNorm, 53);
      const heatNoise = layeredNoise(seed + 400, lonNorm, latNorm, 67);

      const syntheticBase =
        (continentNoise * 2 - 1) * 2100 +
        Math.max(0, mountainNoise - 0.48) * 5200 +
        Math.max(0, ridgeNoise - 0.6) * 1800;

      const baselineElevation = importedElevation ?? syntheticBase;
      const elevation =
        Math.round(
          (baselineElevation * (model.verticalExaggeration || 1)) +
          (Math.max(0, mountainNoise - 0.52) * 900) +
          (model.seaLevelShiftMeters || 0)
        );

      const baselineTemp = importedClimate?.temperatureC ?? ((latitudeCooling * 34) - 12);
      const baselineMoisture = importedClimate?.moisture ?? clamp(wetNoise * 0.8, 0, 1);
      const moisture = clamp(baselineMoisture + (wetNoise - 0.5) * 0.16 + (elevation < 0 ? 0.18 : 0), 0, 1);
      const temperature =
        baselineTemp +
        ((heatNoise * 2 - 1) * 4.5) +
        (model.climateBiasCelsius || 0) -
        Math.max(0, elevation) / 1100;

      const runoff = clamp((moisture * 0.7) + (elevation > 400 ? 0.18 : 0) - (elevation < 0 ? 0.12 : 0), 0, 1);
      const waterMask = elevation <= 0 ? 1 : 0;
      const biome = classifyBiome(temperature, moisture, elevation);

      let settlementScore = 0;
      if (waterMask === 0) {
        settlementScore = clamp(
          0.34 +
            moisture * 0.24 +
            clamp(1 - Math.abs(temperature - 18) / 24, 0, 1) * 0.18 +
            clamp(1 - Math.abs(elevation - 300) / 2200, 0, 1) * 0.22,
          0,
          1
        );
      }

      terrainRow.push(elevation);
      climateRow.push({
        temperatureC: Number(temperature.toFixed(2)),
        moisture: Number(moisture.toFixed(3)),
        pressureKpa: Number(((importedClimate?.pressureKpa || 101.3) - Math.max(0, elevation) / 180).toFixed(2))
      });
      hydrologyRow.push({
        waterMask,
        runoff: Number(runoff.toFixed(3)),
        watershed: `W-${Math.floor((x / 12) + (y / 8) * 10)}`
      });
      biomeRow.push(biome);
      settlementRow.push(Number(settlementScore.toFixed(3)));

      minElevation = Math.min(minElevation, elevation);
      maxElevation = Math.max(maxElevation, elevation);
    }

    terrain.push(terrainRow);
    climate.push(climateRow);
    hydrology.push(hydrologyRow);
    biomes.push(biomeRow);
    settlements.push(settlementRow);
  }

  for (let index = 0; index < hotspotAnchors.length; index += 1) {
    const start = hotspotAnchors[index];
    const end = hotspotAnchors[(index + 1) % hotspotAnchors.length];
    rivers.push({
      id: `river-${index + 1}`,
      source: start.name,
      mouth: end.name,
      path: [
        { lon: start.lon, lat: start.lat },
        { lon: (start.lon + end.lon) / 2, lat: ((start.lat + end.lat) / 2) + 6 },
        { lon: end.lon, lat: end.lat }
      ]
    });
  }

  return {
    grid: {
      width: GRID_WIDTH,
      height: GRID_HEIGHT,
      lonStep: Number((360 / (GRID_WIDTH - 1)).toFixed(4)),
      latStep: Number((180 / (GRID_HEIGHT - 1)).toFixed(4))
    },
    terrain,
    climate,
    hydrology,
    biomes,
    settlements,
    rivers,
    stats: {
      minElevationMeters: minElevation,
      maxElevationMeters: maxElevation
    }
  };
}

function buildUniverse(universeDir, sourceContext) {
  const manifestPath = path.join(universeDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    return null;
  }

  const manifest = readJson(manifestPath);
  manifest.visualProfile = buildVisualProfile(manifest);
  const fields = generateFields(manifest, sourceContext);
  const localScenes = buildLocalScenes(manifest, fields);
  const yearlyStates = buildYearlyStates(manifest, fields);
  const persistedYears = yearlyStates.years.filter((entry) => {
    if (entry.year === yearlyStates.startYear || entry.year === yearlyStates.endYear || entry.year === yearlyStates.authoredStartYear || entry.year === yearlyStates.authoredEndYear) {
      return true;
    }
    if ((manifest.eras || []).some((era) => era.year === entry.year)) {
      return true;
    }
    return entry.year % 50 === 0;
  });
  const processedDir = path.join(universeDir, "processed");

  writeJson(path.join(processedDir, "terrain", "dem-grid.json"), {
    grid: fields.grid,
    units: "meters",
    values: fields.terrain,
    stats: fields.stats
  });
  writeJson(path.join(processedDir, "climate", "climate-grid.json"), {
    grid: fields.grid,
    variables: ["temperatureC", "moisture", "pressureKpa"],
    values: fields.climate
  });
  writeJson(path.join(processedDir, "hydrology", "flow-grid.json"), {
    grid: fields.grid,
    variables: ["waterMask", "runoff", "watershed"],
    values: fields.hydrology
  });
  writeJson(path.join(processedDir, "biomes", "biome-grid.json"), {
    grid: fields.grid,
    classes: ["ice", "tundra", "taiga", "desert", "steppe", "temperate", "forest", "monsoon", "rainforest", "alpine"],
    values: fields.biomes
  });
  writeJson(path.join(processedDir, "settlement", "corridor-grid.json"), {
    grid: fields.grid,
    units: "suitability_index",
    values: fields.settlements
  });
  writeJson(path.join(processedDir, "settlement", "local-scenes.json"), localScenes);
  writeJson(path.join(processedDir, "history", "yearly-index.json"), {
    generatedAt: yearlyStates.generatedAt,
    startYear: yearlyStates.startYear,
    endYear: yearlyStates.endYear,
    historyStartYear: yearlyStates.historyStartYear,
    historyEndYear: yearlyStates.historyEndYear,
    historyStartReason: yearlyStates.historyStartReason,
    firstSettlementYear: yearlyStates.firstSettlementYear,
    firstSettlementReason: yearlyStates.firstSettlementReason,
    interactiveStartYear: yearlyStates.firstSettlementYear,
    authoredStartYear: yearlyStates.authoredStartYear,
    authoredEndYear: yearlyStates.authoredEndYear,
    model: yearlyStates.model,
    count: yearlyStates.count,
    availableYearCount: persistedYears.length,
    years: persistedYears.map((entry) => ({
      year: entry.year,
      eraIndex: entry.eraIndex,
      nextEraIndex: entry.nextEraIndex,
      path: `./processed/history/years/${entry.year}.json`,
      tiles: {
        surface: `./processed/history/tiles/${entry.year}/surface/0/0/0.svg`,
        climate: `./processed/history/tiles/${entry.year}/climate/0/0/0.svg`,
        settlement: `./processed/history/tiles/${entry.year}/settlement/0/0/0.svg`
      }
    }))
  });
  persistedYears.forEach((entry) => {
    writeJson(path.join(processedDir, "history", "years", `${entry.year}.json`), entry);
    ["surface", "climate", "settlement"].forEach((layer) => {
      const tileDir = path.join(processedDir, "history", "tiles", String(entry.year), layer, "0", "0");
      fs.mkdirSync(tileDir, { recursive: true });
      fs.writeFileSync(path.join(tileDir, "0.svg"), buildYearTileSvg(manifest, entry, layer), "utf8");
    });
  });
  writeJson(path.join(processedDir, "hydrology", "river-network.json"), {
    type: "FeatureCollection",
    features: fields.rivers.map((river) => ({
      type: "Feature",
      properties: {
        id: river.id,
        source: river.source,
        mouth: river.mouth
      },
      geometry: {
        type: "LineString",
        coordinates: river.path.map((point) => [point.lon, point.lat])
      }
    }))
  });

  const provenance = sourceContext.provenance.length ? sourceContext.provenance : ["synthetic-fallback"];
  manifest.processing = {
    datasetClass: "scientific-derivative-v1",
    generatedAt: new Date().toISOString(),
    grid: fields.grid,
    historyRange: {
      startYear: yearlyStates.firstSettlementYear,
      endYear: yearlyStates.historyEndYear,
      startReason: yearlyStates.firstSettlementReason,
      historyStartYear: yearlyStates.historyStartYear,
      historyStartReason: yearlyStates.historyStartReason,
      authoredStartYear: yearlyStates.authoredStartYear,
      authoredEndYear: yearlyStates.authoredEndYear
    },
    provenance: {
      terrainBaseline: sourceContext.dem ? "imported-real-source" : "synthetic-fallback",
      climateBaseline: sourceContext.climate ? "imported-real-source" : "synthetic-fallback"
    },
    sources: provenance,
    products: {
      terrainDem: "./processed/terrain/dem-grid.json",
      climateFields: "./processed/climate/climate-grid.json",
      hydrologyFields: "./processed/hydrology/flow-grid.json",
      biomeFields: "./processed/biomes/biome-grid.json",
      settlementFields: "./processed/settlement/corridor-grid.json",
      localScenes: "./processed/settlement/local-scenes.json",
      yearlyIndex: "./processed/history/yearly-index.json",
      riverNetwork: "./processed/hydrology/river-network.json",
      terrainQuantizedMeshLayer: "./processed/terrain/quantized-mesh/layer.json",
      terrainQuantizedMeshTiles: "./processed/terrain/quantized-mesh/{z}/{x}/{y}.terrain",
      terrainDebugHeightTiles: "./processed/terrain/debug-heightmap/{z}/{x}/{y}.json"
    }
  };

  writeJson(manifestPath, manifest);
  return {
    code: manifest.code,
    processing: manifest.processing
  };
}

function main() {
  if (!fs.existsSync(UNIVERSES_DIR)) {
    throw new Error(`Missing universes directory: ${UNIVERSES_DIR}`);
  }

  const sourceContext = loadSourceContext();
  const universeDirs = fs
    .readdirSync(UNIVERSES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(UNIVERSES_DIR, entry.name));

  const processed = universeDirs.map((universeDir) => buildUniverse(universeDir, sourceContext)).filter(Boolean);
  writeJson(path.join(DATASETS_DIR, "geostack-index.json"), {
    generatedAt: new Date().toISOString(),
    datasetClass: "scientific-derivative-v1",
    grid: {
      width: GRID_WIDTH,
      height: GRID_HEIGHT
    },
    universes: processed
  });
}

main();
