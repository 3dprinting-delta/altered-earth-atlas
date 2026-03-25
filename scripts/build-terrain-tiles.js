const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DATASETS_DIR = path.join(ROOT, "datasets");
const UNIVERSES_DIR = path.join(DATASETS_DIR, "universes");
const SOURCE_INDEX_PATH = path.join(DATASETS_DIR, "source-index.json");
const MAX_ZOOM = 3;
const TILE_SIZE = 32;

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), "utf8");
}

function getSourceProvenance() {
  if (!fs.existsSync(SOURCE_INDEX_PATH)) {
    return {
      sources: ["synthetic-fallback"],
      provenance: {
        terrainBaseline: "synthetic-fallback",
        climateBaseline: "synthetic-fallback"
      }
    };
  }

  const sourceIndex = readJson(SOURCE_INDEX_PATH);
  const readySources = (sourceIndex.datasets || []).filter((entry) => entry.status === "ready");
  return {
    sources: readySources.length ? readySources.map((entry) => `${entry.kind}:${entry.path}`) : ["synthetic-fallback"],
    provenance: {
      terrainBaseline: readySources.some((entry) => entry.kind === "dem") ? "imported-real-source" : "synthetic-fallback",
      climateBaseline: readySources.some((entry) => entry.kind === "climate") ? "imported-real-source" : "synthetic-fallback"
    }
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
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

function tileBounds(z, x, y) {
  const xTiles = 2 ** z;
  const yTiles = 2 ** z;
  const west = -180 + (x / xTiles) * 360;
  const east = -180 + ((x + 1) / xTiles) * 360;
  const north = 90 - (y / yTiles) * 180;
  const south = 90 - ((y + 1) / yTiles) * 180;
  return { west, south, east, north };
}

function quantize(value, min, max) {
  if (max <= min) return 0;
  return Math.round(((value - min) / (max - min)) * 32767);
}

function buildTileSamples(demGrid, z, x, y) {
  const bounds = tileBounds(z, x, y);
  const rawValues = [];
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;

  for (let row = 0; row < TILE_SIZE; row += 1) {
    const rowValues = [];
    const lat = bounds.north - (row / (TILE_SIZE - 1)) * (bounds.north - bounds.south);
    const yNorm = (90 - lat) / 180;

    for (let col = 0; col < TILE_SIZE; col += 1) {
      const lon = bounds.west + (col / (TILE_SIZE - 1)) * (bounds.east - bounds.west);
      const xNorm = (lon + 180) / 360;
      const value = Math.round(sampleGrid(demGrid, xNorm, yNorm));
      rowValues.push(value);
      min = Math.min(min, value);
      max = Math.max(max, value);
    }

    rawValues.push(rowValues);
  }

  const quantized = rawValues.map((row) => row.map((value) => quantize(value, min, max)));
  return {
    bounds,
    rawValues,
    quantized,
    min,
    max
  };
}

function buildUniverseTerrain(universeDir) {
  const manifestPath = path.join(universeDir, "manifest.json");
  const demPath = path.join(universeDir, "processed", "terrain", "dem-grid.json");
  if (!fs.existsSync(manifestPath) || !fs.existsSync(demPath)) {
    return null;
  }

  const manifest = readJson(manifestPath);
  const sourceInfo = getSourceProvenance();
  const dem = readJson(demPath);
  const demGrid = dem.values;
  const debugRoot = path.join(universeDir, "processed", "terrain", "debug-heightmap");
  const quantizedRoot = path.join(universeDir, "processed", "terrain", "quantized-mesh");
  const tileIndex = [];

  for (let z = 0; z <= MAX_ZOOM; z += 1) {
    const xTiles = 2 ** z;
    const yTiles = 2 ** z;

    for (let x = 0; x < xTiles; x += 1) {
      for (let y = 0; y < yTiles; y += 1) {
        const tile = buildTileSamples(demGrid, z, x, y);

        writeJson(path.join(debugRoot, String(z), String(x), `${y}.json`), {
          z,
          x,
          y,
          bounds: tile.bounds,
          grid: { width: TILE_SIZE, height: TILE_SIZE },
          encoding: "heightmap-json-v1",
          minElevationMeters: tile.min,
          maxElevationMeters: tile.max,
          values: tile.rawValues
        });

        writeJson(path.join(quantizedRoot, String(z), String(x), `${y}.terrain`), {
          z,
          x,
          y,
          bounds: tile.bounds,
          grid: { width: TILE_SIZE, height: TILE_SIZE },
          format: "quantized-mesh-json-v1",
          minHeight: tile.min,
          maxHeight: tile.max,
          quantizedHeights: tile.quantized
        });

        tileIndex.push({
          z,
          x,
          y,
          path: `./processed/terrain/quantized-mesh/${z}/${x}/${y}.terrain`,
          minHeight: tile.min,
          maxHeight: tile.max
        });
      }
    }
  }

  const layerJson = {
    tilejson: "2.2.0",
    format: "quantized-mesh-json-v1",
    version: "1.0.0",
    scheme: "tms",
    tiles: ["./{z}/{x}/{y}.terrain"],
    projection: "EPSG:4326",
    extensions: [],
    maxzoom: MAX_ZOOM,
    minzoom: 0,
    tileSize: TILE_SIZE
  };

  writeJson(path.join(quantizedRoot, "layer.json"), layerJson);

  manifest.processing = manifest.processing || {};
  manifest.processing.products = manifest.processing.products || {};
  manifest.processing.generatedAt = new Date().toISOString();
  manifest.processing.provenance = sourceInfo.provenance;
  manifest.processing.sources = sourceInfo.sources;
  manifest.processing.products.terrainQuantizedMeshLayer = "./processed/terrain/quantized-mesh/layer.json";
  manifest.processing.products.terrainQuantizedMeshTiles = "./processed/terrain/quantized-mesh/{z}/{x}/{y}.terrain";
  manifest.processing.products.terrainDebugHeightTiles = "./processed/terrain/debug-heightmap/{z}/{x}/{y}.json";
  delete manifest.processing.products.terrainTileManifest;
  delete manifest.processing.products.terrainHeightTiles;
  manifest.processing.terrainTiling = {
    format: "quantized-mesh-json-v1",
    tilingScheme: "geographic",
    minZoom: 0,
    maxZoom: MAX_ZOOM,
    tileSize: TILE_SIZE
  };

  writeJson(manifestPath, manifest);
  return {
    code: manifest.code,
    terrainTiling: manifest.processing.terrainTiling,
    layer: manifest.processing.products.terrainQuantizedMeshLayer
  };
}

function main() {
  const universeDirs = fs
    .readdirSync(UNIVERSES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(UNIVERSES_DIR, entry.name));

  const results = universeDirs.map(buildUniverseTerrain).filter(Boolean);
  writeJson(path.join(DATASETS_DIR, "terrain-tile-index.json"), {
    generatedAt: new Date().toISOString(),
    format: "quantized-mesh-json-v1",
    maxZoom: MAX_ZOOM,
    tileSize: TILE_SIZE,
    universes: results
  });
}

main();
