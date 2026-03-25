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
  const fields = generateFields(manifest, sourceContext);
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
