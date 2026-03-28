# Vercel Release Policy

`altered-earth-atlas-new` should be released and verified with two public aliases:

- Canonical public URL: `https://altered-earth-atlas-new.vercel.app`
- Backup public URL: `https://altered-earth-atlas-public.vercel.app`
- Direct deployment URLs: operational/debug only

## Why this policy exists

The app itself is not the source of the recurring `403 Forbidden` reports. The main observed failure mode has been Vercel `system-action: deny` events on raw deployment hostnames, while the stable alias continued to work.

That means release verification should avoid repeatedly probing direct deployment hosts in public/unauthenticated ways immediately after deploys.

## Release flow

Run from the project root:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\release-vercel.ps1
```

What the helper does:

1. reads `.vercel/project.json`
2. loads the local Vercel auth token from the CLI auth file
3. confirms project `ssoProtection` is `null` and clears it if it reappears
4. deploys the current standalone site with `vercel deploy --prod --yes --archive=tgz`
5. ensures the backup alias points at the current production deployment
6. verifies the deployment host, primary alias, and backup alias
7. if the primary alias returns `403` while the deployment host is healthy, reassigns the primary alias once and rechecks it
8. runs authenticated deep-asset checks against the promoted deployment URL using `vercel curl`
9. inspects recent Vercel firewall events for active `system-action: deny` windows
10. writes a health snapshot to `.vercel/release-health.json` and prints the healthiest shareable URL

## Verification order

After each release:

1. verify the deployment host once
2. verify the primary alias
3. verify the backup alias
4. verify deep assets through authenticated `vercel curl`
5. only probe the raw deployment hostname publicly after any active deny window has cleared

The helper follows this order by default. If you intentionally want to public-probe the deployment host after cooldown, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\release-vercel.ps1 -ProbeDeploymentHost
```

## Typical deep assets to verify

- `/datasets/universes/ALT-000001/processed/history/yearly-index.json`
- `/datasets/universes/ALT-000001/processed/history/years/1439.json`
- `/datasets/universes/ALT-000001/processed/history/tiles/1439/surface/0/0/0.svg`

## Key operational rule

Hand out the healthiest alias, not the raw deployment host. Prefer `altered-earth-atlas-new.vercel.app` when it is healthy; otherwise use `altered-earth-atlas-public.vercel.app` until the short alias cools down.
