param(
  [string]$RepoName = "altered-earth-atlas",
  [switch]$Private
)

$ErrorActionPreference = "Stop"

$ghPath = "C:\Program Files\GitHub CLI\gh.exe"
$gitPath = "C:\Program Files\Git\cmd\git.exe"

if (-not (Test-Path $ghPath)) {
  throw "GitHub CLI not found at $ghPath"
}

if (-not (Test-Path $gitPath)) {
  throw "Git not found at $gitPath"
}

& $ghPath auth status | Out-Null

$owner = (& $ghPath api user --jq .login).Trim()
if (-not $owner) {
  throw "Unable to resolve the authenticated GitHub username."
}

$visibility = if ($Private) { "--private" } else { "--public" }
$repoUrl = "https://github.com/$owner/$RepoName"
$pagesUrl = "https://$owner.github.io/$RepoName/"

$existingRemote = (& $gitPath remote get-url origin 2>$null)
if (-not $existingRemote) {
  & $ghPath repo create "$owner/$RepoName" $visibility --source . --remote origin --push
} else {
  & $gitPath push -u origin main
}

Write-Host "Repository URL: $repoUrl"
Write-Host "GitHub Pages URL: $pagesUrl"
