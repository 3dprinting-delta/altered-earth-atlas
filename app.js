const DEFAULT_ION_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiIyOWQ4YzUzYy0zMTAwLTRmZGMtYWVlMi1hNDYwZGNhMjE4YWUiLCJpZCI6NDA4MjE3LCJpYXQiOjE3NzQzMzEzOTF9.akI_d21xq7K1IKDuYAydgCibCrYhLU7lDKAPb0ohYZA";
const ION_SATELLITE_ASSET_ID = 3830183;
const CATALOG_URL = "./datasets/catalog.json";

const eraTemplates = [
  { label: "Origin", altitude: 18000000 },
  { label: "Expansion", altitude: 9000000 },
  { label: "Realignment", altitude: 5000000 },
  { label: "Far Future", altitude: 2600000 }
];

const defaultLayerVisibility = {
  surface: true,
  elevation: false,
  climate: false,
  biomes: false,
  hydrology: false,
  settlement: false
};

const baseModes = [
  {
    id: "terrain",
    label: "Terrain Mesh",
    description: "Real terrain mesh with branch layers on top."
  },
  {
    id: "photoreal",
    label: "Photogrammetry",
    description: "Photorealistic Earth replacement when available."
  }
];

const state = {
  seed: 1,
  eraIndex: 0,
  catalog: [],
  catalogMap: new Map(),
  activeManifest: null,
  layerVisibility: { ...defaultLayerVisibility },
  baseMode: "terrain"
};

const viewerState = {
  viewer: null,
  markers: [],
  layerProviders: new Map(),
  ellipsoidTerrainProvider: null,
  worldTerrainProvider: null,
  branchTerrainProvider: null,
  branchTerrainReady: false,
  terrainStatus: "Ellipsoid fallback",
  photorealisticTileset: null,
  supportsPhotorealistic: false,
  supportsTerrainMesh: false,
  booted: false
};

const elements = {
  seedDisplay: document.querySelector("#seed-display"),
  cameraDisplay: document.querySelector("#camera-display"),
  eraDisplay: document.querySelector("#era-display"),
  branchTitle: document.querySelector("#branch-title"),
  branchPremise: document.querySelector("#branch-premise"),
  globeHeading: document.querySelector("#globe-heading"),
  yearBadge: document.querySelector("#year-badge"),
  modeTitle: document.querySelector("#mode-title"),
  modeCopy: document.querySelector("#mode-copy"),
  timelineHeading: document.querySelector("#timeline-heading"),
  shareState: document.querySelector("#share-state"),
  summaryTitle: document.querySelector("#summary-title"),
  summaryCopy: document.querySelector("#summary-copy"),
  futureTitle: document.querySelector("#future-title"),
  futureCopy: document.querySelector("#future-copy"),
  hotspotTitle: document.querySelector("#hotspot-title"),
  hotspotCopy: document.querySelector("#hotspot-copy"),
  promptTitle: document.querySelector("#prompt-title"),
  promptCopy: document.querySelector("#prompt-copy"),
  seedInput: document.querySelector("#seed-input"),
  eraSlider: document.querySelector("#era-slider"),
  searchInput: document.querySelector("#search-input"),
  searchButton: document.querySelector("#search-button"),
  searchStatus: document.querySelector("#search-status"),
  searchResults: document.querySelector("#search-results"),
  datasetStatus: document.querySelector("#dataset-status"),
  baseModeControls: document.querySelector("#base-mode-controls"),
  layerControls: document.querySelector("#layer-controls"),
  randomizeButton: document.querySelector("#randomize-button"),
  shareButton: document.querySelector("#share-button"),
  loadButton: document.querySelector("#load-button"),
  previousButton: document.querySelector("#previous-button"),
  nextButton: document.querySelector("#next-button"),
  copyPromptButton: document.querySelector("#copy-prompt-button"),
  engineNote: document.querySelector("#engine-note"),
  timelineStops: document.querySelector("#timeline-stops")
};

function initializeFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number.parseInt(params.get("seed") || "1", 10);
  const era = Number.parseInt(params.get("era") || "0", 10);
  if (!Number.isNaN(seed) && seed > 0) {
    state.seed = seed;
  }
  if (!Number.isNaN(era) && era >= 0 && era < eraTemplates.length) {
    state.eraIndex = era;
  }
}

function setSearchParams() {
  const params = new URLSearchParams();
  params.set("seed", String(state.seed));
  params.set("era", String(state.eraIndex));
  history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
}

function showGlobalView(duration = 0) {
  if (!viewerState.viewer) return;
  const destination = Cesium.Cartesian3.fromDegrees(12, 22, 21000000);
  const orientation = {
    heading: Cesium.Math.toRadians(0),
    pitch: Cesium.Math.toRadians(-38),
    roll: 0
  };

  if (duration > 0) {
    viewerState.viewer.camera.flyTo({
      destination,
      orientation,
      duration,
      easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT
    });
  } else {
    viewerState.viewer.camera.setView({ destination, orientation });
  }
}

function getStoredToken() {
  return window.localStorage.getItem("altered-earth-ion-token") || DEFAULT_ION_TOKEN;
}

async function copyShareLink() {
  const url = `${window.location.origin}${window.location.pathname}?seed=${state.seed}&era=${state.eraIndex}`;
  try {
    await navigator.clipboard.writeText(url);
    elements.shareState.textContent = "Link copied";
  } catch {
    elements.shareState.textContent = "Copy failed";
  }
  window.setTimeout(() => {
    elements.shareState.textContent = "Ready";
  }, 1800);
}

async function copyPromptText(text) {
  try {
    await navigator.clipboard.writeText(text);
    elements.shareState.textContent = "Prompt copied";
  } catch {
    elements.shareState.textContent = "Prompt copy failed";
  }
  window.setTimeout(() => {
    elements.shareState.textContent = "Ready";
  }, 1800);
}

function getCatalogEntry(seed) {
  return state.catalogMap.get(String(seed)) || null;
}

async function loadCatalog() {
  const response = await fetch(CATALOG_URL, { cache: "no-store" });
  const catalog = await response.json();
  state.catalog = catalog.universes || [];
  state.catalogMap = new Map(state.catalog.map((entry) => [String(entry.seed), entry]));
}

async function loadManifest(seed) {
  const entry = getCatalogEntry(seed);
  if (!entry) {
    return null;
  }
  const response = await fetch(entry.manifest, { cache: "no-store" });
  if (!response.ok) {
    return null;
  }
  return response.json();
}

function clearMarkers() {
  if (!viewerState.viewer) return;
  viewerState.markers.forEach((entity) => viewerState.viewer.entities.remove(entity));
  viewerState.markers = [];
}

function updateSelectedRegion(name, detail) {
  elements.hotspotTitle.textContent = name || "Choose a hotspot";
  elements.hotspotCopy.textContent = detail || "Region-level changes appear here.";
}

function addMarkers(manifest) {
  if (!viewerState.viewer || !manifest) return;
  clearMarkers();
  (manifest.hotspots || []).forEach((hotspot) => {
    const entity = viewerState.viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(hotspot.lng, hotspot.lat),
      point: {
        pixelSize: 10,
        color: Cesium.Color.fromCssColorString("#7cf7c6"),
        outlineColor: Cesium.Color.fromCssColorString("#04111b"),
        outlineWidth: 2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      },
      label: {
        text: hotspot.name,
        font: "12px Segoe UI",
        fillColor: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 4,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cesium.Cartesian2(0, 18),
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      },
      properties: hotspot
    });
    viewerState.markers.push(entity);
  });
}

function getEraRecord(manifest) {
  return manifest?.eras?.[state.eraIndex] || manifest?.eras?.[0] || null;
}

function flyToManifestEra(manifest) {
  if (!viewerState.viewer || !manifest) return;
  const era = getEraRecord(manifest);
  const hotspot = manifest.hotspots?.[Math.min(state.eraIndex, Math.max((manifest.hotspots?.length || 1) - 1, 0))];
  if (!era || !hotspot) {
    showGlobalView(1.6);
    return;
  }

  const center = Cesium.Cartesian3.fromDegrees(hotspot.lng, hotspot.lat, 0);
  const sphere = new Cesium.BoundingSphere(center, Math.max((era.altitude || 5000000) * 0.42, 900000));
  const offset = new Cesium.HeadingPitchRange(
    Cesium.Math.toRadians(12 + state.eraIndex * 16),
    Cesium.Math.toRadians(-30 - state.eraIndex * 2),
    era.altitude || 5000000
  );

  viewerState.viewer.camera.cancelFlight();
  viewerState.viewer.camera.flyToBoundingSphere(sphere, {
    offset,
    duration: viewerState.booted ? 2.6 : 1.6,
    easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT
  });
}

function clearDatasetLayers() {
  if (!viewerState.viewer) return;
  for (const layer of viewerState.layerProviders.values()) {
    viewerState.viewer.imageryLayers.remove(layer, false);
  }
  viewerState.layerProviders.clear();
}

function resolveUrl(baseUrl, relativeUrl) {
  return new URL(relativeUrl, baseUrl).toString();
}

function createBranchTerrainProvider(manifest) {
  const layerUrl = manifest?.processing?.products?.terrainQuantizedMeshLayer;
  if (!layerUrl) {
    return null;
  }

  const absoluteLayerUrl = resolveUrl(window.location.href, layerUrl);
  return new Cesium.CustomHeightmapTerrainProvider({
    width: 32,
    height: 32,
    tilingScheme: new Cesium.GeographicTilingScheme(),
    callback: async (x, y, level) => {
      const layerResponse = await fetch(absoluteLayerUrl, { cache: "no-store" });
      if (!layerResponse.ok) {
        return new Float32Array(32 * 32);
      }

      const layer = await layerResponse.json();
      const maxZoom = layer.maxzoom ?? 0;
      const template = layer.tiles?.[0] || "./{z}/{x}/{y}.terrain";
      const requestLevel = Math.min(level, maxZoom);
      const scale = 2 ** (level - requestLevel);
      const requestX = Math.floor(x / scale);
      const requestY = Math.floor(y / scale);
      const tileUrl = resolveUrl(absoluteLayerUrl, template.replace("{z}", String(requestLevel)).replace("{x}", String(requestX)).replace("{y}", String(requestY)));
      const tileResponse = await fetch(tileUrl, { cache: "no-store" });
      if (!tileResponse.ok) {
        return new Float32Array(32 * 32);
      }

      const tile = await tileResponse.json();
      const minHeight = tile.minHeight ?? 0;
      const maxHeight = tile.maxHeight ?? 0;
      const quantized = tile.quantizedHeights || [];
      const values = new Float32Array(32 * 32);

      for (let row = 0; row < 32; row += 1) {
        for (let col = 0; col < 32; col += 1) {
          const q = quantized[row]?.[col] ?? 0;
          values[(row * 32) + col] = minHeight + ((maxHeight - minHeight) * (q / 32767));
        }
      }

      return values;
    }
  });
}

async function updateTerrainProviderForManifest(manifest) {
  if (!viewerState.viewer) return;
  viewerState.branchTerrainReady = false;

  const branchLayer = manifest?.processing?.products?.terrainQuantizedMeshLayer;
  if (branchLayer && state.baseMode === "terrain") {
    try {
      viewerState.branchTerrainProvider = createBranchTerrainProvider(manifest);
      viewerState.viewer.terrainProvider = viewerState.branchTerrainProvider;
      viewerState.branchTerrainReady = true;
      viewerState.terrainStatus = "Branch quantized mesh";
      return;
    } catch {
      viewerState.branchTerrainReady = false;
    }
  }

  if (viewerState.worldTerrainProvider) {
    viewerState.viewer.terrainProvider = viewerState.worldTerrainProvider;
    viewerState.terrainStatus = "Cesium World Terrain";
  } else {
    viewerState.viewer.terrainProvider = viewerState.ellipsoidTerrainProvider;
    viewerState.terrainStatus = "Ellipsoid fallback";
  }
}

function attachLayer(id, layerMeta, alpha = 1) {
  if (!viewerState.viewer || !layerMeta) return;
  const provider = new Cesium.UrlTemplateImageryProvider({
    url: layerMeta.template,
    tilingScheme: new Cesium.GeographicTilingScheme(),
    maximumLevel: layerMeta.maximumLevel ?? 0,
    minimumLevel: layerMeta.minimumLevel ?? 0,
    rectangle: Cesium.Rectangle.fromDegrees(-180, -90, 180, 90)
  });
  const imageryLayer = viewerState.viewer.imageryLayers.addImageryProvider(provider);
  imageryLayer.alpha = alpha;
  viewerState.layerProviders.set(id, imageryLayer);
}

function applyManifestLayers(manifest) {
  if (!viewerState.viewer || !manifest) return;
  clearDatasetLayers();
  const layers = manifest.layers || {};
  if (layers.surface) {
    attachLayer("surface", layers.surface, state.layerVisibility.surface ? 1 : 0);
  }
  if (layers.elevation) {
    attachLayer("elevation", layers.elevation, state.layerVisibility.elevation ? 0.72 : 0);
  }
  if (layers.climate) {
    attachLayer("climate", layers.climate, state.layerVisibility.climate ? 0.66 : 0);
  }
  if (layers.biomes) {
    attachLayer("biomes", layers.biomes, state.layerVisibility.biomes ? 0.68 : 0);
  }
  if (layers.hydrology) {
    attachLayer("hydrology", layers.hydrology, state.layerVisibility.hydrology ? 0.7 : 0);
  }
  if (layers.settlement) {
    attachLayer("settlement", layers.settlement, state.layerVisibility.settlement ? 0.72 : 0);
  }
}

function updateLayerVisibility() {
  for (const [id, imageryLayer] of viewerState.layerProviders.entries()) {
    const visible = state.layerVisibility[id];
    if (state.baseMode === "photoreal") {
      imageryLayer.alpha = 0;
      continue;
    }
    imageryLayer.alpha = visible ? (id === "surface" ? 1 : 0.68) : 0;
  }
}

function applyManifestPhysics(manifest) {
  if (!viewerState.viewer || !manifest?.physicalModel) return;
  const model = manifest.physicalModel;
  if ("verticalExaggeration" in viewerState.viewer.scene) {
    viewerState.viewer.scene.verticalExaggeration = model.verticalExaggeration || 1;
  }
  if ("verticalExaggerationRelativeHeight" in viewerState.viewer.scene) {
    viewerState.viewer.scene.verticalExaggerationRelativeHeight = model.verticalReferenceHeight || 0;
  }
  viewerState.viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString(model.baseColor || "#0a1830");
}

function describeProcessing(manifest) {
  if (!manifest?.processing) {
    return "Prepared branch dataset loaded.";
  }
  return `${manifest.processing.datasetClass} loaded with terrain, climate, hydrology, biome, and settlement field products. Terrain source: ${viewerState.terrainStatus}.`;
}

function renderBaseModeControls() {
  elements.baseModeControls.innerHTML = "";
  baseModes.forEach((mode) => {
    const enabled = mode.id !== "photoreal" || viewerState.supportsPhotorealistic;
    const wrapper = document.createElement("div");
    wrapper.className = `layer-chip ${state.baseMode === mode.id ? "active" : ""}`;
    wrapper.innerHTML = `
      <button type="button" ${enabled ? "" : "disabled"} title="${mode.description}">
        <span>${mode.label}</span>
      </button>
    `;
    const button = wrapper.querySelector("button");
    if (!enabled) {
      button.textContent = `${mode.label} (Unavailable)`;
      button.style.opacity = "0.5";
      button.style.cursor = "not-allowed";
    } else {
      button.addEventListener("click", async () => {
        state.baseMode = mode.id;
        await applyBaseMode();
        renderBaseModeControls();
      });
    }
    elements.baseModeControls.appendChild(wrapper);
  });
}

async function applyBaseMode() {
  if (!viewerState.viewer) return;
  const inPhotoreal = state.baseMode === "photoreal" && viewerState.supportsPhotorealistic && viewerState.photorealisticTileset;

  if (viewerState.photorealisticTileset) {
    viewerState.photorealisticTileset.show = inPhotoreal;
  }

  viewerState.viewer.scene.globe.show = !inPhotoreal;
  if (!inPhotoreal) {
    await updateTerrainProviderForManifest(state.activeManifest);
  } else if (viewerState.worldTerrainProvider) {
    viewerState.viewer.terrainProvider = viewerState.worldTerrainProvider;
    viewerState.terrainStatus = "Photogrammetry base";
  }
  updateLayerVisibility();

  if (inPhotoreal) {
    elements.engineNote.textContent = "Photorealistic Earth replacement is active. Branch metadata, search, and camera travel stay live while physical overlay layers are hidden.";
    elements.datasetStatus.textContent = "Photogrammetry active";
  } else if (viewerState.branchTerrainReady) {
    elements.engineNote.textContent = "Branch quantized-mesh terrain is active under the dataset layers, with world terrain ready as fallback.";
    elements.datasetStatus.textContent = "Branch terrain active";
  } else if (viewerState.supportsTerrainMesh) {
    elements.engineNote.textContent = "Cesium World Terrain is active under the branch dataset layers, with photogrammetry available as an alternate base globe mode.";
    elements.datasetStatus.textContent = "World terrain fallback";
  } else {
    elements.engineNote.textContent = "Fallback Earth imagery is active under the precomputed alternate-world dataset layers.";
    elements.datasetStatus.textContent = "Ellipsoid fallback";
  }
}

function renderLayerControls(manifest) {
  elements.layerControls.innerHTML = "";
  if (!manifest?.layers) {
    return;
  }

  const order = ["surface", "elevation", "climate", "biomes", "hydrology", "settlement"];
  order.forEach((id) => {
    if (!manifest.layers[id]) return;
    const label = document.createElement("label");
    label.className = "layer-chip";
    const checked = state.layerVisibility[id] ? "checked" : "";
    label.innerHTML = `<input type="checkbox" data-layer="${id}" ${checked} /><span>${manifest.layers[id].label}</span>`;
    label.querySelector("input").addEventListener("change", (event) => {
      state.layerVisibility[id] = event.target.checked;
      updateLayerVisibility();
    });
    elements.layerControls.appendChild(label);
  });
}

function renderTimeline(manifest) {
  elements.timelineStops.innerHTML = "";
  (manifest?.eras || []).forEach((era, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `timeline-stop ${index === state.eraIndex ? "active" : ""}`;
    button.innerHTML = `<span>${era.year}</span><strong>${era.title}</strong>`;
    button.addEventListener("click", async () => {
      state.eraIndex = index;
      await render();
    });
    elements.timelineStops.appendChild(button);
  });
}

function renderSearchResults(results, query = "") {
  elements.searchResults.innerHTML = "";

  if (!results.length) {
    const empty = document.createElement("article");
    empty.className = "result-card empty-result";
    empty.innerHTML = `<strong>No dataset matches</strong><p>No precomputed universes matched "${query}".</p>`;
    elements.searchResults.appendChild(empty);
    return;
  }

  results.forEach((entry) => {
    const card = document.createElement("article");
    card.className = "result-card";
    card.innerHTML = `
      <span class="result-meta">Seed #${entry.seed} • ${entry.matchReason}</span>
      <strong>${entry.title}</strong>
      <p>${entry.searchSnippet}</p>
      <div class="result-actions">
        <button class="ghost-button open-result-button" type="button">Open Universe</button>
      </div>
    `;
    card.querySelector(".open-result-button").addEventListener("click", async () => {
      state.seed = entry.seed;
      state.eraIndex = 0;
      await render();
    });
    elements.searchResults.appendChild(card);
  });
}

function searchCatalog(query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    elements.searchStatus.textContent = "Idle";
    renderSearchResults([]);
    return;
  }

  const results = state.catalog.filter((entry) => (entry.searchText || "").includes(normalized)).slice(0, 24);
  elements.searchStatus.textContent = results.length ? `${results.length} found` : "No matches";
  renderSearchResults(results, normalized);
}

async function configureViewerBase() {
  const token = getStoredToken();
  if (!viewerState.viewer) return;

  if (token) {
    Cesium.Ion.defaultAccessToken = token;
    try {
      const imageryProvider = await Cesium.IonImageryProvider.fromAssetId(ION_SATELLITE_ASSET_ID);
      viewerState.viewer.imageryLayers.removeAll();
      viewerState.viewer.imageryLayers.addImageryProvider(imageryProvider);
      viewerState.worldTerrainProvider = await Cesium.createWorldTerrainAsync({
        requestVertexNormals: true,
        requestWaterMask: true
      });
      viewerState.viewer.terrainProvider = viewerState.worldTerrainProvider;
      viewerState.supportsTerrainMesh = true;
      if (typeof Cesium.createGooglePhotorealistic3DTileset === "function") {
        try {
          viewerState.photorealisticTileset = await Cesium.createGooglePhotorealistic3DTileset();
          viewerState.photorealisticTileset.show = false;
          viewerState.viewer.scene.primitives.add(viewerState.photorealisticTileset);
          viewerState.supportsPhotorealistic = true;
        } catch {
          viewerState.supportsPhotorealistic = false;
        }
      }
      await applyBaseMode();
      return;
    } catch {
      elements.engineNote.textContent = "High-resolution baseline unavailable. Using fallback Earth imagery.";
    }
  }

  viewerState.viewer.imageryLayers.removeAll();
  viewerState.viewer.imageryLayers.addImageryProvider(
    new Cesium.ArcGisMapServerImageryProvider({
      url: "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer"
    })
  );
  viewerState.viewer.terrainProvider = viewerState.ellipsoidTerrainProvider;
  viewerState.supportsTerrainMesh = false;
  viewerState.supportsPhotorealistic = false;
  await applyBaseMode();
}

async function initializeViewer() {
  const token = getStoredToken();
  if (token) {
    Cesium.Ion.defaultAccessToken = token;
  }

  viewerState.viewer = new Cesium.Viewer("cesium-container", {
    animation: false,
    baseLayerPicker: false,
    fullscreenButton: false,
    geocoder: false,
    homeButton: false,
    infoBox: false,
    navigationHelpButton: false,
    sceneModePicker: false,
    selectionIndicator: false,
    timeline: false,
    shouldAnimate: true,
    imageryProvider: new Cesium.ArcGisMapServerImageryProvider({
      url: "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer"
    }),
    terrainProvider: new Cesium.EllipsoidTerrainProvider()
  });
  viewerState.ellipsoidTerrainProvider = viewerState.viewer.terrainProvider;

  viewerState.viewer.scene.globe.enableLighting = true;
  viewerState.viewer.scene.skyAtmosphere.show = true;
  viewerState.viewer.scene.globe.showGroundAtmosphere = true;
  viewerState.viewer.scene.globe.depthTestAgainstTerrain = true;
  viewerState.viewer.scene.globe.maximumScreenSpaceError = 0.8;
  viewerState.viewer.scene.globe.tileCacheSize = 1200;
  viewerState.viewer.scene.globe.preloadAncestors = true;
  viewerState.viewer.scene.globe.preloadSiblings = true;
  viewerState.viewer.scene.highDynamicRange = true;
  viewerState.viewer.scene.fog.enabled = true;
  viewerState.viewer.scene.fog.density = 0.000055;
  viewerState.viewer.scene.fog.minimumBrightness = 0.12;
  viewerState.viewer.scene.postProcessStages.fxaa.enabled = true;
  viewerState.viewer.resolutionScale = Math.min(window.devicePixelRatio || 1, 2);
  viewerState.viewer.clock.multiplier = 90;
  viewerState.viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);

  const controller = viewerState.viewer.scene.screenSpaceCameraController;
  controller.enableCollisionDetection = true;
  controller.minimumZoomDistance = 900000;
  controller.maximumZoomDistance = 36000000;
  controller.maximumTiltAngle = Cesium.Math.PI_OVER_TWO - Cesium.Math.toRadians(10);
  viewerState.viewer.scene.camera.constrainedAxis = Cesium.Cartesian3.UNIT_Z;

  const handler = new Cesium.ScreenSpaceEventHandler(viewerState.viewer.scene.canvas);
  handler.setInputAction((movement) => {
    const picked = viewerState.viewer.scene.pick(movement.position);
    if (Cesium.defined(picked) && picked.id && picked.id.properties) {
      updateSelectedRegion(picked.id.properties.name.getValue(), picked.id.properties.detail.getValue());
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  showGlobalView(0);
  await configureViewerBase();
  renderBaseModeControls();
}

async function render() {
  const manifest = await loadManifest(state.seed);
  state.activeManifest = manifest;

  if (!manifest) {
    elements.datasetStatus.textContent = "Manifest missing";
    showGlobalView(1.2);
    return;
  }

  const era = getEraRecord(manifest);
  elements.seedDisplay.textContent = `#${manifest.seed}`;
  elements.cameraDisplay.textContent = era?.camera || "Global orbit";
  elements.eraDisplay.textContent = eraTemplates[state.eraIndex].label;
  elements.branchTitle.textContent = `${manifest.code} - ${manifest.title}`;
  elements.branchPremise.textContent = manifest.premise;
  elements.globeHeading.textContent = era?.title || "Branch scan";
  elements.yearBadge.textContent = String(era?.year || "0000");
  elements.modeTitle.textContent = era?.camera || "Global orbit";
  elements.modeCopy.textContent = `${era?.future || manifest.summary} ${describeProcessing(manifest)}`;
  elements.timelineHeading.textContent = manifest.vector || "branch cascade";
  elements.summaryTitle.textContent = era?.summary || manifest.summary;
  elements.summaryCopy.textContent = manifest.differences;
  elements.futureTitle.textContent = era?.future || manifest.future;
  elements.futureCopy.textContent = manifest.future;
  elements.promptTitle.textContent = "Dataset lineage";
  elements.promptCopy.textContent = manifest.prompt;
  elements.seedInput.value = String(manifest.seed);
  elements.eraSlider.value = String(state.eraIndex);
  elements.datasetStatus.textContent = manifest.processing ? "Processed dataset ready" : "Manifest ready";
  updateSelectedRegion(manifest.hotspots?.[0]?.name, manifest.hotspots?.[0]?.detail);

  renderTimeline(manifest);
  renderLayerControls(manifest);
  renderBaseModeControls();
  applyManifestPhysics(manifest);
  applyManifestLayers(manifest);
  await applyBaseMode();
  elements.modeCopy.textContent = `${era?.future || manifest.summary} ${describeProcessing(manifest)}`;
  addMarkers(manifest);
  flyToManifestEra(manifest);
  setSearchParams();
  viewerState.booted = true;
}

elements.randomizeButton.addEventListener("click", async () => {
  const randomEntry = state.catalog[Math.floor(Math.random() * state.catalog.length)];
  state.seed = randomEntry ? randomEntry.seed : 1;
  state.eraIndex = 0;
  await render();
});

elements.shareButton.addEventListener("click", () => {
  copyShareLink();
});

elements.loadButton.addEventListener("click", async () => {
  const numeric = Number.parseInt(elements.seedInput.value || "1", 10);
  state.seed = Number.isNaN(numeric) || numeric < 1 ? 1 : numeric;
  state.eraIndex = 0;
  await render();
});

elements.previousButton.addEventListener("click", async () => {
  const currentIndex = state.catalog.findIndex((entry) => entry.seed === state.seed);
  const nextEntry = state.catalog[Math.max(0, currentIndex - 1)] || state.catalog[0];
  state.seed = nextEntry?.seed || 1;
  state.eraIndex = 0;
  await render();
});

elements.nextButton.addEventListener("click", async () => {
  const currentIndex = state.catalog.findIndex((entry) => entry.seed === state.seed);
  const nextEntry = state.catalog[Math.min(state.catalog.length - 1, currentIndex + 1)] || state.catalog[0];
  state.seed = nextEntry?.seed || 1;
  state.eraIndex = 0;
  await render();
});

elements.copyPromptButton.addEventListener("click", () => {
  if (state.activeManifest) {
    copyPromptText(state.activeManifest.prompt);
  }
});

elements.eraSlider.addEventListener("input", async (event) => {
  state.eraIndex = Number(event.target.value);
  await render();
});

elements.searchButton.addEventListener("click", () => {
  searchCatalog(elements.searchInput.value);
});

elements.searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    searchCatalog(elements.searchInput.value);
  }
});

async function boot() {
  initializeFromUrl();
  await loadCatalog();
  await initializeViewer();
  renderSearchResults([]);
  await render();
}

boot();
