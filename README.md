# Altered Earth Atlas

Altered Earth Atlas is a standalone alternate-world globe site built from the `multiverse-fresh` project. It ships as a static GitHub Pages site with precomputed branch datasets, search, timeline navigation, and branch-first terrain loading.

## What is in this repo

- `index.html`, `app.js`, `styles.css`: the standalone public site
- `datasets/`: committed generated outputs, including the catalog, manifests, processed layers, and terrain artifacts
- `config/`: source dataset configuration
- `scripts/`: regeneration pipeline for imported-source normalization, branch derivation, and terrain export
- `GEOSTACK.md`: geospatial pipeline notes

## GitHub Pages publishing

This repo is intended to publish as a project site:

- Repo URL: `https://github.com/<username>/<repo-name>`
- Pages URL: `https://<username>.github.io/<repo-name>/`

The site uses relative asset paths such as `./app.js`, `./styles.css`, and `./datasets/...` so it can load correctly from a repo subpath on GitHub Pages.

The included workflow:

1. checks out the repo
2. runs the source import step
3. regenerates the dataset pipeline
4. stages a static `_site/` directory
5. publishes that directory to GitHub Pages

## Publishing to a new personal GitHub repo

Once GitHub CLI is authenticated on the local machine, run:

```powershell
pwsh ./scripts/publish-github.ps1
```

That helper will:

1. resolve the authenticated GitHub username
2. create `altered-earth-atlas` under that personal account
3. add `origin`
4. push `main`
5. print the repo URL and the expected Pages URL

## Vercel production releases

The standalone Vercel project for this site is `altered-earth-atlas-new`.

Use the Vercel release helper from the repo root:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\release-vercel.ps1
```

This helper is intentionally multi-alias and health-aware:

1. confirms project `ssoProtection` is cleared
2. deploys with `vercel deploy --prod --yes --archive=tgz`
3. keeps both `https://altered-earth-atlas-new.vercel.app` and `https://altered-earth-atlas-public.vercel.app` pointed at the current production deployment
4. verifies the deployment host plus both public aliases
5. retries the primary alias once if it is blocked while the deployment host is healthy
6. verifies deep assets with authenticated `vercel curl` against the deployment URL
7. checks recent firewall events for active Vercel `system-action: deny` windows
8. writes `.vercel/release-health.json` with the last-known host health and shareable URL

Share the healthiest public alias that the helper reports. Treat raw deployment URLs as operational/debug links until the helper reports that no active deny window is present.

See [VERCEL_RELEASE.md](./VERCEL_RELEASE.md) for the full runbook.

## Local regeneration

Run the full fallback-friendly pipeline from the repo root:

```powershell
npm run import:real-sources
npm run generate:all
```

Individual commands:

```powershell
npm run generate:datasets
npm run generate:geostack
npm run generate:terrain-tiles
```

## Real-source vs fallback generation

The config file at `config/source-datasets.json` points to local baseline sources:

- DEM: `C:\geodata\dem\baseline-dem.tif`
- Climate: `C:\geodata\climate\baseline-climate.nc`
- Photogrammetry catalog: `C:\geodata\photogrammetry\catalog.json`

If those files are present, `npm run import:real-sources` normalizes them into `datasets/sources/` and the branch build records imported-source provenance in each universe manifest.

If those files are absent, the pipeline stays operational and writes clean fallback metadata instead of failing. The currently committed site state is intended to remain publishable even in fallback mode.

## Terrain precedence in the viewer

In terrain mode, the runtime priority is:

1. branch terrain from the active universe manifest
2. Cesium World Terrain fallback
3. ellipsoid fallback

Photogrammetry remains a separate base-globe mode when the runtime environment supports it.
