# Geospatial Processing Stack

This project now includes a first-pass geospatial processing scaffold for branch-specific planet datasets.

## What It Adds

- `scripts/build-geostack.js`
  - Reads every universe manifest in `datasets/universes/*/manifest.json`
  - Generates deterministic scientific-style derivative fields for:
    - terrain DEM
    - climate
    - hydrology
    - biomes
    - settlement suitability
    - river-network features
- `package.json`
  - Adds repeatable generation commands for the dataset and geostack pipeline
- `scripts/build-terrain-tiles.js`
  - Converts processed DEM grids into a geographic terrain tile pyramid
  - Emits a per-universe terrain manifest and global terrain index
- `scripts/import-real-sources.js`
  - Validates local external dataset paths and writes a source availability index
- `datasets/geostack-index.json`
  - Catalog of processed universes and product paths

## Commands

```bash
npm run generate:datasets
npm run generate:geostack
npm run generate:terrain-tiles
npm run import:real-sources
npm run generate:all
```

## Output Layout

Each universe gets a `processed/` folder:

```text
datasets/universes/ALT-000001/
  manifest.json
  processed/
    terrain/dem-grid.json
    terrain/terrain-manifest.json
    terrain/tiles/{z}/{x}/{y}.json
    climate/climate-grid.json
    hydrology/flow-grid.json
    hydrology/river-network.json
    biomes/biome-grid.json
    settlement/corridor-grid.json
```

## Real Source Registration

External datasets are registered in:

```text
config/source-datasets.json
```

The importer writes:

```text
datasets/source-index.json
```

## Important Limit

This is a real precompute stack and data-product scaffold, but it is still a synthetic near-Earth derivative generator. It is not yet ingesting external DEM, climate reanalysis, photogrammetry, or global 3D tiles from a heavyweight GIS toolchain.
