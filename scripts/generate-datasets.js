const fs = require("fs");
const path = require("path");

const OUT_DIR = path.join(__dirname, "..", "datasets");
const UNIVERSE_DIR = path.join(OUT_DIR, "universes");
const SEED_COUNT = 120;

const branchSeeds = [
  { label: "Open Printing", year: 1439, setup: "trade-port printing spreads before monarchies can lock it down", vector: "knowledge acceleration" },
  { label: "Battery Leap", year: 1916, setup: "dense storage goes mainstream decades early", vector: "distributed energy" },
  { label: "Ocean Cities", year: 1821, setup: "desalination ships remake water politics along every coast", vector: "maritime urbanism" },
  { label: "Planetary Watch", year: 1908, setup: "asteroid defense becomes a planetary mission after a sky shock", vector: "preparedness culture" },
  { label: "Monsoon Compute", year: 1988, setup: "mesh forecasting networks arrive before consumer social media", vector: "civic computation" }
];

const futureArcs = [
  { label: "Research Commonwealth", consequence: "prestige shifts from scarcity control to openly useful discovery", endState: "planetary life organizes around public laboratories and restoration charters" },
  { label: "Pelagic Union", consequence: "ports and current routes matter more than old inland power centers", endState: "floating districts and reef metropolises become the dominant urban form" },
  { label: "Prepared Planet", consequence: "simulations and rehearsals become more trusted than panic politics", endState: "Earth expands into orbit with resilience engineering as a civic identity" },
  { label: "Soft Grid Era", consequence: "local abundance rewrites housing, industry, and diplomacy from below", endState: "decentralized fabrication belts replace many fossil-era chokepoints" }
];

const palettes = [
  { accent: "#9de8ff", landA: "#1d5f5d", landB: "#387d55", landC: "#6c8a48", waterA: "#052743", waterB: "#0d4362", cloud: "#f6fbff" },
  { accent: "#e9b16f", landA: "#7a5c33", landB: "#8a7445", landC: "#687b3f", waterA: "#0b213d", waterB: "#274d63", cloud: "#fffdf7" },
  { accent: "#9fd2ff", landA: "#325a76", landB: "#4a7f6f", landC: "#809654", waterA: "#081f40", waterB: "#174c74", cloud: "#eef7ff" },
  { accent: "#9be4b5", landA: "#285f4c", landB: "#46825d", landC: "#82a164", waterA: "#062942", waterB: "#155669", cloud: "#f6fffb" }
];

const regions = [
  { name: "London", lat: 51.5, lng: -0.1 },
  { name: "Amazon Basin", lat: -4, lng: -63 },
  { name: "Cairo", lat: 30, lng: 31 },
  { name: "Lagos", lat: 6.5, lng: 3.4 },
  { name: "Mumbai", lat: 19, lng: 72.8 },
  { name: "Tokyo Bay", lat: 35.6, lng: 139.7 },
  { name: "Arctic Gate", lat: 78, lng: 15 },
  { name: "Sydney Shelf", lat: -33.8, lng: 151.2 }
];

const eras = [
  { label: "Origin", jump: 0, altitude: 18000000 },
  { label: "Expansion", jump: 40, altitude: 9000000 },
  { label: "Realignment", jump: 120, altitude: 5000000 },
  { label: "Far Future", jump: 260, altitude: 2600000 }
];

function ensureDir(target) {
  fs.mkdirSync(target, { recursive: true });
}

function wrap(index, length) {
  return ((index % length) + length) % length;
}

function hash(value) {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) >>> 0;
  }
  return result;
}

function branchFromSeed(seed) {
  const base = branchSeeds[wrap(seed - 1, branchSeeds.length)];
  const arc = futureArcs[wrap(Math.floor((seed - 1) / branchSeeds.length), futureArcs.length)];
  const palette = palettes[wrap(seed, palettes.length)];
  const regionA = regions[wrap(seed * 3, regions.length)];
  const regionB = regions[wrap(seed * 5 + 1, regions.length)];
  const regionC = regions[wrap(seed * 7 + 2, regions.length)];
  const prompt = `Near-Earth derivative world where ${base.setup}, reshaping ${regionA.name}, ${regionB.name}, and ${regionC.name}, ending in ${arc.endState}.`;
  const yearSeries = eras.map((era) => base.year + era.jump);
  const branchHash = hash(`${seed}:${base.label}:${arc.label}`);

  return {
    seed,
    code: `ALT-${String(seed).padStart(6, "0")}`,
    title: `${base.label} / ${arc.label}`,
    premise: `Seed ${seed} follows a world where ${base.setup}, spreading first through ${regionA.name} and ${regionB.name}.`,
    summary: `${base.vector} becomes the dominant organizing logic of this branch.`,
    future: arc.endState,
    differences: `${arc.consequence}. Terrain, water access, climate patterns, and settlement corridors gradually reorganize around ${base.vector}.`,
    vector: base.vector,
    prompt,
    physicalModel: {
      verticalExaggeration: 1 + ((branchHash % 7) * 0.035),
      verticalReferenceHeight: 0,
      seaLevelShiftMeters: ((branchHash % 9) - 4) * 22,
      climateBiasCelsius: ((branchHash % 11) - 5) * 0.4,
      baseColor: palette.waterA
    },
    searchText: `${base.label} ${base.setup} ${base.vector} ${arc.label} ${arc.consequence} ${arc.endState} ${regionA.name} ${regionB.name} ${regionC.name}`.toLowerCase(),
    palette,
    hotspots: [
      { name: regionA.name, lat: regionA.lat + ((branchHash % 3) - 1) * 2.4, lng: regionA.lng + ((branchHash % 5) - 2) * 4.2, detail: `${regionA.name} is the first region where the new branch stabilizes.` },
      { name: regionB.name, lat: regionB.lat + (((branchHash + 1) % 3) - 1) * 2.2, lng: regionB.lng + (((branchHash + 3) % 5) - 2) * 4.4, detail: `${regionB.name} becomes the large-scale systems hinge of this universe.` },
      { name: regionC.name, lat: regionC.lat + (((branchHash + 2) % 3) - 1) * 2.4, lng: regionC.lng + (((branchHash + 4) % 5) - 2) * 4.1, detail: `${regionC.name} shows the late-stage consequence of the divergence.` }
    ],
    eras: eras.map((era, index) => ({
      year: yearSeries[index],
      title: `${arc.label} ${era.label}`,
      summary: index === 0 ? `In ${yearSeries[index]}, ${base.setup}.` : `${base.vector} reshapes the planet by ${yearSeries[index]}.`,
      future: index === eras.length - 1 ? `The branch culminates in ${arc.endState}.` : arc.consequence,
      camera: ["Global orbit", "Continental sweep", "Regional scan", "Lower atmosphere pass"][index],
      altitude: era.altitude
    }))
  };
}

function svgTemplate(branch, layer) {
  const { palette, seed } = branch;
  const baseHue = hash(`${seed}:${layer}`) % 360;
  const pathShift = hash(`${layer}:${seed}`) % 260;
  const layerColors = {
    surface: [palette.waterA, palette.waterB, palette.landA, palette.landB, palette.landC],
    elevation: ["#0b203d", "#133f60", "#7c8c46", "#c8b56d", "#f0e2b7"],
    climate: ["#183a5e", "#2d6f7f", "#6f9e6c", "#d1b96f", "#f0d59c"],
    biomes: ["#214d4d", "#427a4f", "#78934a", "#9f8749", "#ddd39a"],
    hydrology: ["#07192f", "#0d3552", "#2d6491", "#4aa3c2", "#d7f6ff"],
    settlement: ["#0b1526", "#12314c", "#294a62", "#f0a95c", "#fff1b8"]
  }[layer];

  const overlays = layer === "settlement"
    ? `<g opacity="0.78">
         <circle cx="${320 + pathShift}" cy="322" r="12" fill="#ffd37a"/>
         <circle cx="${860 + (pathShift / 2)}" cy="412" r="14" fill="#ffd37a"/>
         <circle cx="${1360 + (pathShift / 3)}" cy="296" r="10" fill="#ffd37a"/>
         <path d="M${280 + pathShift} 346L${842 + (pathShift / 2)} 430L${1380 + (pathShift / 3)} 314" stroke="#f8c97c" stroke-width="6" opacity="0.56"/>
       </g>`
    : "";

  const hydro = layer === "hydrology"
    ? `<path d="M0 608C148 520 338 514 518 560C668 598 842 584 1002 640C1150 692 1346 738 1532 706C1710 676 1890 714 2048 812V1024H0Z" fill="${layerColors[3]}" opacity="0.72"/>`
    : "";

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1024">
      <defs>
        <linearGradient id="ocean" x1="0%" x2="100%" y1="0%" y2="100%">
          <stop offset="0%" stop-color="${layerColors[0]}"/>
          <stop offset="100%" stop-color="${layerColors[1]}"/>
        </linearGradient>
        <radialGradient id="atmo" cx="38%" cy="30%" r="72%">
          <stop offset="0%" stop-color="${palette.accent}" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="2048" height="1024" fill="url(#ocean)"/>
      <rect width="2048" height="1024" fill="url(#atmo)"/>
      <path d="M${120 + pathShift} 255C${310 + pathShift} 142 ${548 + pathShift} 122 ${718 + pathShift} 194C${906 + pathShift} 274 ${1112 + pathShift} 212 ${1324 + pathShift} 308C${1516 + pathShift} 396 ${1708 + pathShift} 466 ${1898 + pathShift} 632L1898 892L96 892Z" fill="${layerColors[2]}" opacity="0.92"/>
      <path d="M${40 + pathShift} 502C${196 + pathShift} 428 ${382 + pathShift} 414 ${560 + pathShift} 450C${722 + pathShift} 486 ${916 + pathShift} 558 ${1096 + pathShift} 612C${1268 + pathShift} 662 ${1448 + pathShift} 650 ${1650 + pathShift} 612C${1828 + pathShift} 580 ${1968 + pathShift} 650 2048 708V1024H0Z" fill="${layerColors[3]}" opacity="0.82"/>
      <path d="M${282 + pathShift} 138C${468 + pathShift} 76 ${726 + pathShift} 72 ${902 + pathShift} 126C${1094 + pathShift} 184 ${1318 + pathShift} 160 ${1546 + pathShift} 228C${1734 + pathShift} 284 ${1912 + pathShift} 318 2048 386V476C1882 402 1690 396 1518 378C1304 354 1164 396 952 358C774 326 602 252 434 242C260 232 126 252 0 304V204C88 180 176 162 282 138Z" fill="${layerColors[4]}" opacity="0.7"/>
      ${hydro}
      ${overlays}
    </svg>
  `;
}

function writeTile(universePath, layer, svg) {
  const tileDir = path.join(universePath, "layers", layer, "0", "0");
  ensureDir(tileDir);
  fs.writeFileSync(path.join(tileDir, "0.svg"), svg, "utf8");
}

function writeUniverse(branch) {
  const universePath = path.join(UNIVERSE_DIR, branch.code);
  ensureDir(universePath);

  const layerDefs = {
    surface: { label: "Surface", description: "Near-Earth derivative color surface." },
    elevation: { label: "Elevation", description: "Prepared elevation shading and relief." },
    climate: { label: "Climate", description: "Temperature and precipitation bands." },
    biomes: { label: "Biomes", description: "Biome classification and ecological zones." },
    hydrology: { label: "Hydrology", description: "Ocean, river, and watershed structures." },
    settlement: { label: "Settlement", description: "Inferred settlement corridors and city systems." }
  };

  Object.keys(layerDefs).forEach((layer) => {
    writeTile(universePath, layer, svgTemplate(branch, layer));
  });

  const manifest = {
    seed: branch.seed,
    code: branch.code,
    title: branch.title,
    premise: branch.premise,
    summary: branch.summary,
    future: branch.future,
    differences: branch.differences,
    vector: branch.vector,
    prompt: branch.prompt,
    physicalModel: branch.physicalModel,
    searchText: branch.searchText,
    hotspots: branch.hotspots,
    eras: branch.eras,
    layers: Object.fromEntries(
      Object.entries(layerDefs).map(([id, meta]) => [
        id,
        {
          id,
          label: meta.label,
          description: meta.description,
          template: `./datasets/universes/${branch.code}/layers/${id}/{z}/{x}/{y}.svg`,
          minimumLevel: 0,
          maximumLevel: 0
        }
      ])
    )
  };

  fs.writeFileSync(path.join(universePath, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");

  return {
    seed: branch.seed,
    code: branch.code,
    title: branch.title,
    summary: branch.summary,
    searchText: branch.searchText,
    searchSnippet: branch.premise,
    matchReason: "Dataset catalog",
    manifest: `./datasets/universes/${branch.code}/manifest.json`
  };
}

function main() {
  ensureDir(OUT_DIR);
  ensureDir(UNIVERSE_DIR);
  const universes = [];

  for (let seed = 1; seed <= SEED_COUNT; seed += 1) {
    universes.push(writeUniverse(branchFromSeed(seed)));
  }

  fs.writeFileSync(
    path.join(OUT_DIR, "catalog.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), universes }, null, 2),
    "utf8"
  );
}

main();
