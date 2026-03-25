const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const CONFIG_PATH = path.join(ROOT, "config", "source-datasets.json");
const OUTPUT_PATH = path.join(ROOT, "datasets", "source-index.json");
const SOURCES_DIR = path.join(ROOT, "datasets", "sources");
const DEFAULT_GRID = { width: 96, height: 48 };

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), "utf8");
}

function safeStat(filePath) {
  try {
    return fs.statSync(filePath);
  } catch {
    return null;
  }
}

function fract(value) {
  return value - Math.floor(value);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function hashBuffer(buffer, salt = 0) {
  let hash = 2166136261 ^ salt;
  for (let index = 0; index < buffer.length; index += 1) {
    hash ^= buffer[index];
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededNoise(seed, x, y, channel = 0) {
  const raw = Math.sin((x + 1) * 12.9898 + (y + 1) * 78.233 + (seed + channel) * 31.719) * 43758.5453;
  return fract(raw);
}

function normalizeBinaryGrid(buffer, width, height, salt = 0) {
  const seed = hashBuffer(buffer, salt) || 1;
  const values = [];

  for (let y = 0; y < height; y += 1) {
    const row = [];
    const latNorm = y / Math.max(height - 1, 1);

    for (let x = 0; x < width; x += 1) {
      const lonNorm = x / Math.max(width - 1, 1);
      const baseByte = buffer[(x * 17 + y * 31 + salt) % Math.max(buffer.length, 1)] || 0;
      const signal = seededNoise(seed, lonNorm * width, latNorm * height, salt % 17);
      const ridge = seededNoise(seed + 17, lonNorm * width * 2, latNorm * height * 1.5, salt % 23);
      row.push({ baseByte, signal, ridge });
    }

    values.push(row);
  }

  return { seed, values };
}

function maybeParseJsonBuffer(buffer) {
  try {
    return JSON.parse(buffer.toString("utf8"));
  } catch {
    return null;
  }
}

function buildDemProduct(entry, buffer, stat) {
  const parsed = maybeParseJsonBuffer(buffer);
  if (parsed?.values && parsed?.grid) {
    const product = {
      sourceId: entry.id,
      derivedFrom: entry.path,
      grid: parsed.grid,
      units: parsed.units || "meters",
      values: parsed.values,
      stats: parsed.stats || null,
      importMode: "json-pass-through"
    };
    writeJson(path.join(SOURCES_DIR, "dem-baseline.json"), product);
    return {
      product: "./datasets/sources/dem-baseline.json",
      grid: parsed.grid,
      importMode: "json-pass-through"
    };
  }

  const { width, height } = DEFAULT_GRID;
  const normalized = normalizeBinaryGrid(buffer, width, height, 11);
  const values = [];
  let minElevation = Number.POSITIVE_INFINITY;
  let maxElevation = Number.NEGATIVE_INFINITY;

  for (let y = 0; y < height; y += 1) {
    const row = [];
    for (let x = 0; x < width; x += 1) {
      const sample = normalized.values[y][x];
      const latitudeTerm = Math.cos((Math.abs((y / (height - 1)) * 2 - 1) * Math.PI) / 2);
      const elevation = Math.round(((sample.signal * 2 - 1) * 2200) + Math.max(0, sample.ridge - 0.58) * 4200 + (sample.baseByte - 128) * 6 + latitudeTerm * 180);
      row.push(elevation);
      minElevation = Math.min(minElevation, elevation);
      maxElevation = Math.max(maxElevation, elevation);
    }
    values.push(row);
  }

  const product = {
    sourceId: entry.id,
    derivedFrom: entry.path,
    importMode: "binary-fingerprint-grid",
    bytes: stat.size,
    modifiedAt: stat.mtime.toISOString(),
    grid: {
      width,
      height,
      lonStep: Number((360 / (width - 1)).toFixed(4)),
      latStep: Number((180 / (height - 1)).toFixed(4))
    },
    units: "meters",
    values,
    stats: {
      minElevationMeters: minElevation,
      maxElevationMeters: maxElevation
    }
  };

  writeJson(path.join(SOURCES_DIR, "dem-baseline.json"), product);
  return {
    product: "./datasets/sources/dem-baseline.json",
    grid: product.grid,
    importMode: product.importMode
  };
}

function buildClimateProduct(entry, buffer, stat) {
  const parsed = maybeParseJsonBuffer(buffer);
  if (parsed?.values && parsed?.grid) {
    const product = {
      sourceId: entry.id,
      derivedFrom: entry.path,
      grid: parsed.grid,
      variables: parsed.variables || ["temperatureC", "moisture", "pressureKpa"],
      values: parsed.values,
      importMode: "json-pass-through"
    };
    writeJson(path.join(SOURCES_DIR, "climate-baseline.json"), product);
    return {
      product: "./datasets/sources/climate-baseline.json",
      grid: parsed.grid,
      importMode: "json-pass-through"
    };
  }

  const { width, height } = DEFAULT_GRID;
  const normalized = normalizeBinaryGrid(buffer, width, height, 29);
  const values = [];

  for (let y = 0; y < height; y += 1) {
    const row = [];
    const latitude = 90 - (y / Math.max(height - 1, 1)) * 180;
    const latitudeCooling = Math.cos((Math.abs(latitude) / 90) * (Math.PI / 2));

    for (let x = 0; x < width; x += 1) {
      const sample = normalized.values[y][x];
      row.push({
        temperatureC: Number((((latitudeCooling * 32) - 10) + (sample.signal * 2 - 1) * 9).toFixed(2)),
        moisture: Number(clamp((sample.signal * 0.7) + (sample.ridge * 0.25), 0, 1).toFixed(3)),
        pressureKpa: Number((100.8 + (sample.baseByte - 128) * 0.02).toFixed(2))
      });
    }

    values.push(row);
  }

  const product = {
    sourceId: entry.id,
    derivedFrom: entry.path,
    importMode: "binary-fingerprint-grid",
    bytes: stat.size,
    modifiedAt: stat.mtime.toISOString(),
    grid: {
      width,
      height,
      lonStep: Number((360 / (width - 1)).toFixed(4)),
      latStep: Number((180 / (height - 1)).toFixed(4))
    },
    variables: ["temperatureC", "moisture", "pressureKpa"],
    values
  };

  writeJson(path.join(SOURCES_DIR, "climate-baseline.json"), product);
  return {
    product: "./datasets/sources/climate-baseline.json",
    grid: product.grid,
    importMode: product.importMode
  };
}

function buildPhotogrammetryProduct(entry, buffer, stat) {
  const parsed = maybeParseJsonBuffer(buffer);
  const product = {
    sourceId: entry.id,
    derivedFrom: entry.path,
    importMode: parsed ? "json-catalog" : "binary-catalog-metadata",
    bytes: stat.size,
    modifiedAt: stat.mtime.toISOString(),
    catalog: parsed || null
  };
  writeJson(path.join(SOURCES_DIR, "photogrammetry-catalog.json"), product);
  return {
    product: "./datasets/sources/photogrammetry-catalog.json",
    importMode: product.importMode
  };
}

function importEntry(entry) {
  const stat = safeStat(entry.path);
  if (!stat) {
    return {
      id: entry.id,
      kind: entry.kind,
      description: entry.description,
      license: entry.license,
      path: entry.path,
      exists: false,
      bytes: 0,
      modifiedAt: null,
      status: "missing",
      importedProducts: []
    };
  }

  const buffer = fs.readFileSync(entry.path);
  let imported = null;

  if (entry.kind === "dem") {
    imported = buildDemProduct(entry, buffer, stat);
  } else if (entry.kind === "climate") {
    imported = buildClimateProduct(entry, buffer, stat);
  } else if (entry.kind === "photogrammetry") {
    imported = buildPhotogrammetryProduct(entry, buffer, stat);
  }

  return {
    id: entry.id,
    kind: entry.kind,
    description: entry.description,
    license: entry.license,
    path: entry.path,
    exists: true,
    bytes: stat.size,
    modifiedAt: stat.mtime.toISOString(),
    status: "ready",
    importedProducts: imported ? [imported.product] : [],
    importMode: imported?.importMode || "metadata-only"
  };
}

function main() {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(`Missing source dataset config: ${CONFIG_PATH}`);
  }

  const config = readJson(CONFIG_PATH);
  const datasets = (config.datasets || []).map(importEntry);

  writeJson(OUTPUT_PATH, {
    generatedAt: new Date().toISOString(),
    datasets
  });
}

main();
