param(
    [switch]$SkipDeploy,
    [switch]$ProbeDeploymentHost
)

$ErrorActionPreference = "Stop"
$PSNativeCommandUseErrorActionPreference = $false

$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptRoot
$workspaceRoot = Split-Path -Parent $projectRoot
$vercelProjectPath = Join-Path $projectRoot ".vercel\project.json"
$healthSnapshotPath = Join-Path $projectRoot ".vercel\release-health.json"
$primaryAliasHostname = "altered-earth-atlas-new.vercel.app"
$backupAliasHostname = "altered-earth-atlas-public.vercel.app"

function Read-JsonFile {
    param([string]$Path)
    if (-not (Test-Path $Path)) {
        throw "Required JSON file not found: $Path"
    }
    return Get-Content -Path $Path -Raw | ConvertFrom-Json
}

function Invoke-VercelApi {
    param(
        [string]$Method,
        [string]$Uri,
        [object]$Body = $null
    )

    $headers = @{
        Authorization = "Bearer $script:VercelToken"
    }

    if ($null -eq $Body) {
        return Invoke-RestMethod -Method $Method -Uri $Uri -Headers $headers
    }

    $jsonBody = $Body | ConvertTo-Json -Depth 10
    return Invoke-RestMethod -Method $Method -Uri $Uri -Headers $headers -ContentType "application/json" -Body $jsonBody
}

function Invoke-ProcessCapture {
    param(
        [Parameter(Mandatory = $true)]
        [string]$FilePath,
        [string[]]$Arguments = @(),
        [string]$WorkingDirectory = $projectRoot
    )

    $stdoutPath = [System.IO.Path]::GetTempFileName()
    $stderrPath = [System.IO.Path]::GetTempFileName()
    $quotedArguments = @(
        $Arguments | ForEach-Object {
            if ($_ -match '[\s"]') {
                '"' + ($_ -replace '"', '\"') + '"'
            } else {
                $_
            }
        }
    ) -join ' '

    try {
        $process = Start-Process -FilePath $FilePath -ArgumentList $quotedArguments -WorkingDirectory $WorkingDirectory -NoNewWindow -Wait -PassThru -RedirectStandardOutput $stdoutPath -RedirectStandardError $stderrPath
        $stdout = if (Test-Path $stdoutPath) { Get-Content -Path $stdoutPath -Raw } else { "" }
        $stderr = if (Test-Path $stderrPath) { Get-Content -Path $stderrPath -Raw } else { "" }
        return [pscustomobject]@{
            ExitCode = $process.ExitCode
            StdOut = $stdout
            StdErr = $stderr
            Output = (($stdout, $stderr) | Where-Object { $_ }) -join [Environment]::NewLine
        }
    } finally {
        Remove-Item -Path $stdoutPath, $stderrPath -ErrorAction SilentlyContinue
    }
}

function Find-VercelCli {
    $commands = @(
        (Get-Command vercel.cmd -ErrorAction SilentlyContinue),
        (Get-Command vercel.exe -ErrorAction SilentlyContinue),
        (Get-Command vercel -ErrorAction SilentlyContinue)
    ) | Where-Object { $_ }

    if ($commands.Count -gt 0) {
        return $commands[0].Source
    }

    $candidatePaths = @(
        (Join-Path $projectRoot ".localdeps\node_modules\.bin\vercel.cmd"),
        (Join-Path $projectRoot ".deploy-tools\node_modules\.bin\vercel.cmd"),
        (Join-Path $workspaceRoot "codex\.localdeps\node_modules\.bin\vercel.cmd"),
        (Join-Path $workspaceRoot "codex\.deploy-tools\node_modules\.bin\vercel.cmd"),
        (Join-Path $workspaceRoot "codex-tools\vercel-cli\node_modules\.bin\vercel.cmd")
    )

    foreach ($candidate in $candidatePaths) {
        if (Test-Path $candidate) {
            return $candidate
        }
    }

    $recursiveMatch = Get-ChildItem -Path $workspaceRoot -Recurse -Filter vercel.cmd -ErrorAction SilentlyContinue |
        Select-Object -First 1 -ExpandProperty FullName
    if ($recursiveMatch) {
        return $recursiveMatch
    }

    throw "Vercel CLI could not be located in PATH or common workspace tool locations."
}

function Find-NodeBinary {
    $commands = @(
        (Get-Command node.exe -ErrorAction SilentlyContinue),
        (Get-Command node -ErrorAction SilentlyContinue)
    ) | Where-Object { $_ }

    if ($commands.Count -gt 0) {
        return $commands[0].Source
    }

    $candidatePaths = @(
        (Join-Path $projectRoot "node.exe"),
        (Join-Path $workspaceRoot "codex\node.exe"),
        (Join-Path $workspaceRoot "codex-build-check\node.exe"),
        (Join-Path $workspaceRoot "codex-deploy\node.exe"),
        (Join-Path $workspaceRoot "aurora-public-site-20260325a\node.exe")
    )

    foreach ($candidate in $candidatePaths) {
        if (Test-Path $candidate) {
            return $candidate
        }
    }

    throw "Node.js could not be located in PATH or common workspace tool locations."
}

function Get-HttpProbe {
    param([string]$Url)

    try {
        $response = Invoke-WebRequest -Uri $Url -MaximumRedirection 5 -UseBasicParsing
        return [pscustomobject]@{
            Url = $Url
            StatusCode = [int]$response.StatusCode
            VercelId = $response.Headers["x-vercel-id"]
            Ok = $true
        }
    } catch {
        if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
            return [pscustomobject]@{
                Url = $Url
                StatusCode = [int]$_.Exception.Response.StatusCode.value__
                VercelId = $_.Exception.Response.Headers["x-vercel-id"]
                Ok = $false
            }
        }
        throw
    }
}

function Invoke-VercelCurl {
    param([string]$Url)

    $result = Invoke-ProcessCapture -FilePath $script:NodeBinary -Arguments @($script:VercelEntryPoint, "curl", $Url)
    return @{
        Output = $result.Output
        ExitCode = $result.ExitCode
    }
}

function Get-ActiveDenyEvents {
    param(
        [string]$ProjectId,
        [string]$OrgId
    )

    $now = Get-Date
    $eventsUri = "https://api.vercel.com/v1/security/firewall/events?projectId=$ProjectId&teamId=$OrgId&limit=20"
    $eventsResponse = Invoke-VercelApi -Method Get -Uri $eventsUri
    $events = @($eventsResponse.events)

    return @(
        $events | Where-Object {
            $_.action_type -eq "system-action" -and
            $_.action -eq "deny" -and
            $_.host -and
            ([datetime]$_.startTime) -le $now -and
            ([datetime]$_.endTime) -ge $now
        }
    )
}

function Invoke-VercelCliCommand {
    param(
        [Parameter(Mandatory = $true)]
        [string[]]$Arguments
    )

    $result = Invoke-ProcessCapture -FilePath $script:NodeBinary -Arguments (@($script:VercelEntryPoint) + $Arguments)
    return [pscustomobject]@{
        Output = $result.Output
        ExitCode = $result.ExitCode
    }
}

function Get-CurrentProductionDeploymentUrl {
    param([string]$LookupTarget)

    $result = Invoke-VercelCliCommand -Arguments @("inspect", $LookupTarget, "--scope", $projectBinding.orgId)
    if ($result.ExitCode -ne 0) {
        throw "Could not inspect current production deployment for $LookupTarget.`n$($result.Output)"
    }

    $match = [regex]::Match($result.Output, 'https://[a-zA-Z0-9-]+-augnach-9550s-projects\.vercel\.app')
    if (-not $match.Success) {
        throw "Current production deployment URL could not be determined for $LookupTarget.`n$($result.Output)"
    }

    return $match.Value
}

function Ensure-AliasPointsToDeployment {
    param(
        [string]$DeploymentUrl,
        [string]$AliasHostname
    )

    $result = Invoke-VercelCliCommand -Arguments @("alias", "set", ($DeploymentUrl -replace '^https://', ''), $AliasHostname, "--scope", $projectBinding.orgId)
    if ($result.ExitCode -ne 0) {
        throw "Failed to assign alias $AliasHostname to $DeploymentUrl.`n$($result.Output)"
    }
    return $result.Output
}

$script:VercelCli = Find-VercelCli
$script:NodeBinary = Find-NodeBinary
$script:VercelEntryPoint = Resolve-Path (Join-Path (Split-Path -Parent $script:VercelCli) "..\vercel\dist\vc.js")
$env:PATH = "{0};{1}" -f (Split-Path -Parent $script:NodeBinary), $env:PATH

$projectBinding = Read-JsonFile -Path $vercelProjectPath
$primaryAliasUrl = "https://$primaryAliasHostname"
$backupAliasUrl = "https://$backupAliasHostname"
$authPath = Join-Path $env:APPDATA "com.vercel.cli\Data\auth.json"
$auth = Read-JsonFile -Path $authPath
$script:VercelToken = $auth.token

if (-not $script:VercelToken) {
    throw "Vercel auth token not found in $authPath"
}

$projectUri = "https://api.vercel.com/v9/projects/$($projectBinding.projectId)?teamId=$($projectBinding.orgId)"
$projectDetails = Invoke-VercelApi -Method Get -Uri $projectUri
$firewallConfigUri = "https://api.vercel.com/v1/security/firewall/config?projectId=$($projectBinding.projectId)&teamId=$($projectBinding.orgId)"
$firewallConfig = Invoke-VercelApi -Method Get -Uri $firewallConfigUri

if ($null -ne $projectDetails.ssoProtection) {
    Write-Host "Project has ssoProtection enabled; clearing it before release verification..." -ForegroundColor Yellow
    $projectDetails = Invoke-VercelApi -Method Patch -Uri $projectUri -Body @{ ssoProtection = $null }
}

$deploymentUrl = $null

if (-not $SkipDeploy) {
    Write-Host "Deploying production build from $projectRoot" -ForegroundColor Cyan
    $deployResult = Invoke-ProcessCapture -FilePath $script:NodeBinary -Arguments @($script:VercelEntryPoint, "deploy", "--prod", "--yes", "--archive=tgz") -WorkingDirectory $projectRoot

    $deployText = $deployResult.Output
    if ($deployResult.ExitCode -ne 0) {
        throw "Vercel deploy failed.`n$deployText"
    }

    $deploymentUrl = [regex]::Match($deployText, 'https://[a-zA-Z0-9-]+-augnach-9550s-projects\.vercel\.app').Value
    if (-not $deploymentUrl) {
        $deploymentUrl = [regex]::Match($deployText, 'https://[^\s]+\.vercel\.app').Value
    }

    if (-not $deploymentUrl) {
        throw "Deploy completed but the deployment URL could not be determined.`n$deployText"
    }
}

if (-not $deploymentUrl) {
    $deploymentUrl = Get-CurrentProductionDeploymentUrl -LookupTarget $primaryAliasHostname
}

$deploymentHostname = $deploymentUrl -replace '^https://', ''

Ensure-AliasPointsToDeployment -DeploymentUrl $deploymentUrl -AliasHostname $backupAliasHostname | Out-Null

$deploymentProbe = Get-HttpProbe -Url $deploymentUrl
$primaryAliasProbe = Get-HttpProbe -Url $primaryAliasUrl
$backupAliasProbe = Get-HttpProbe -Url $backupAliasUrl
$activeDenyEvents = Get-ActiveDenyEvents -ProjectId $projectBinding.projectId -OrgId $projectBinding.orgId

$primaryAliasRepairAttempted = $false
if ($primaryAliasProbe.StatusCode -eq 403 -and $deploymentProbe.StatusCode -eq 200) {
    $primaryAliasRepairAttempted = $true
    Ensure-AliasPointsToDeployment -DeploymentUrl $deploymentUrl -AliasHostname $primaryAliasHostname | Out-Null
    Start-Sleep -Seconds 2
    $primaryAliasProbe = Get-HttpProbe -Url $primaryAliasUrl
}

$deepAssetChecks = @()
if ($deploymentUrl) {
    $deepAssetPaths = @(
        "/datasets/universes/ALT-000001/processed/history/yearly-index.json",
        "/datasets/universes/ALT-000001/processed/history/years/1439.json",
        "/datasets/universes/ALT-000001/processed/history/tiles/1439/surface/0/0/0.svg"
    )

    foreach ($path in $deepAssetPaths) {
        $curlResult = Invoke-VercelCurl -Url ($deploymentUrl + $path)
        $deepAssetChecks += [pscustomobject]@{
            Path = $path
            ExitCode = $curlResult.ExitCode
            Status = if ($curlResult.ExitCode -eq 0) { "ok" } else { "failed" }
        }
    }
}

$publicDeploymentProbe = $null
if ($deploymentUrl -and $ProbeDeploymentHost) {
    if ($activeDenyEvents.Count -gt 0) {
        $publicDeploymentProbe = [pscustomobject]@{
            Status = "skipped"
            Reason = "Active Vercel system-action deny window is present for at least one deployment host."
        }
    } else {
        $statusCode = (Get-HttpProbe -Url $deploymentUrl).StatusCode
        $publicDeploymentProbe = [pscustomobject]@{
            Status = "probed"
            StatusCode = $statusCode
        }
    }
}

$shareableUrl = if ($primaryAliasProbe.StatusCode -eq 200) { $primaryAliasUrl } elseif ($backupAliasProbe.StatusCode -eq 200) { $backupAliasUrl } else { $deploymentUrl }

$healthSnapshot = [pscustomobject]@{
    generatedAt = (Get-Date).ToString("o")
    projectName = $projectBinding.projectName
    deploymentUrl = $deploymentUrl
    shareableUrl = $shareableUrl
    primaryAlias = [pscustomobject]@{
        hostname = $primaryAliasHostname
        statusCode = $primaryAliasProbe.StatusCode
        vercelId = $primaryAliasProbe.VercelId
        repairAttempted = $primaryAliasRepairAttempted
    }
    backupAlias = [pscustomobject]@{
        hostname = $backupAliasHostname
        statusCode = $backupAliasProbe.StatusCode
        vercelId = $backupAliasProbe.VercelId
    }
    deploymentHost = [pscustomobject]@{
        hostname = $deploymentHostname
        statusCode = $deploymentProbe.StatusCode
        vercelId = $deploymentProbe.VercelId
    }
    firewall = [pscustomobject]@{
        active = [bool]$firewallConfig.active
        draft = [bool]$firewallConfig.draft
        activeDenyHosts = @($activeDenyEvents | ForEach-Object { $_.host })
    }
}

$healthSnapshot | ConvertTo-Json -Depth 10 | Set-Content -Path $healthSnapshotPath

Write-Host ""
Write-Host "Release verification summary" -ForegroundColor Green
Write-Host "Node binary: $script:NodeBinary"
Write-Host "Vercel CLI: $script:VercelCli"
Write-Host "Primary alias: $primaryAliasUrl"
Write-Host "Primary alias status: $($primaryAliasProbe.StatusCode)"
Write-Host "Backup alias: $backupAliasUrl"
Write-Host "Backup alias status: $($backupAliasProbe.StatusCode)"
Write-Host "Deployment host status: $($deploymentProbe.StatusCode)"
Write-Host ("Firewall config: active={0}, draft={1}, versions={2}" -f ([bool]$firewallConfig.active), ([bool]$firewallConfig.draft), @($firewallConfig.versions).Count)
Write-Host "ssoProtection: " -NoNewline
if ($null -eq $projectDetails.ssoProtection) {
    Write-Host "null" -ForegroundColor Green
} else {
    Write-Host ($projectDetails.ssoProtection | ConvertTo-Json -Compress) -ForegroundColor Yellow
}

if ($deploymentUrl) {
    Write-Host "Deployment URL (operational only): $deploymentUrl"
}

if ($primaryAliasRepairAttempted) {
    Write-Host "Primary alias repair: attempted after a 403 while the deployment host was healthy." -ForegroundColor Yellow
}

if ($deepAssetChecks.Count -gt 0) {
    Write-Host ""
    Write-Host "Authenticated deep asset checks" -ForegroundColor Green
    foreach ($check in $deepAssetChecks) {
        Write-Host ("- {0}: {1}" -f $check.Path, $check.Status)
    }
}

Write-Host ""
if ($activeDenyEvents.Count -gt 0) {
    Write-Host "Active firewall deny windows detected:" -ForegroundColor Yellow
    foreach ($event in $activeDenyEvents) {
        Write-Host ("- Host: {0}" -f $event.host)
        Write-Host ("  Window: {0} to {1}" -f $event.startTime, $event.endTime)
        Write-Host ("  IP: {0}" -f $event.public_ip)
    }
    Write-Host "Use the alias as the public link and avoid probing raw deployment hosts until the deny window clears." -ForegroundColor Yellow
} else {
    Write-Host "No active firewall deny windows were reported for this project." -ForegroundColor Green
}

Write-Host ""
Write-Host "Shareable URL: $shareableUrl" -ForegroundColor Cyan
Write-Host "Health snapshot: $healthSnapshotPath"

if ($publicDeploymentProbe) {
    Write-Host ""
    Write-Host "Direct deployment host probe" -ForegroundColor Green
    if ($publicDeploymentProbe.Status -eq "skipped") {
        Write-Host $publicDeploymentProbe.Reason -ForegroundColor Yellow
    } else {
        Write-Host ("Status code: {0}" -f $publicDeploymentProbe.StatusCode)
    }
}
