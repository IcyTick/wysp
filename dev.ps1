[CmdletBinding()]
param(
    [switch]$SkipInstall,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$ProjectDir = $PSScriptRoot
$WebUrl = if ($env:WEB_URL) { $env:WEB_URL } else { 'http://localhost:5173' }
$ApiDocsUrl = if ($env:API_DOCS_URL) { $env:API_DOCS_URL } else { 'http://localhost:3000/api/docs' }

function Write-Step([string]$Message) {
    Write-Host "`n$Message" -ForegroundColor Cyan
}

function Invoke-Checked([string]$Command, [string[]]$Arguments) {
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Command failed (exit code $LASTEXITCODE): $Command $($Arguments -join ' ')"
    }
}

function Ensure-EnvFile([string]$Target, [string]$Example) {
    if (-not (Test-Path -LiteralPath $Target)) {
        if (-not (Test-Path -LiteralPath $Example)) {
            throw "Environment template not found: $Example"
        }
        Copy-Item -LiteralPath $Example -Destination $Target
        Write-Host "Created $Target from its example." -ForegroundColor Green
    }
    else {
        Write-Host "Keeping existing $Target"
    }
}

try {
    Write-Host '======================================' -ForegroundColor DarkCyan
    Write-Host '       WYSP Windows Setup & Launcher' -ForegroundColor DarkCyan
    Write-Host '======================================' -ForegroundColor DarkCyan

    Set-Location -LiteralPath $ProjectDir

    Write-Step '[1/7] Checking prerequisites'
    foreach ($tool in @('node', 'pnpm', 'docker')) {
        if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
            throw "Required command '$tool' was not found. Install Node.js 22.6+, pnpm 10+, and Docker Desktop, then reopen PowerShell."
        }
    }

    $nodeVersionText = (& node --version).Trim()
    if ($nodeVersionText -notmatch '^v?(\d+)\.(\d+)\.(\d+)') {
        throw "Could not determine Node.js version from: $nodeVersionText"
    }
    $nodeMajor = [int]$Matches[1]
    $nodeMinor = [int]$Matches[2]
    if (($nodeMajor -lt 22) -or (($nodeMajor -eq 22) -and ($nodeMinor -lt 6))) {
        throw "Node.js 22.6 or newer is required. Detected: $nodeVersionText"
    }

    $pnpmVersionText = (& pnpm --version).Trim()
    if ($LASTEXITCODE -ne 0) { throw 'Unable to run pnpm. Enable Corepack or install pnpm 10+.' }
    if ($pnpmVersionText -notmatch '^(\d+)\.') { throw "Could not determine pnpm version: $pnpmVersionText" }
    if ([int]$Matches[1] -lt 10) { throw "pnpm 10 or newer is required. Detected: $pnpmVersionText" }

    $composeVersion = & docker compose version --short 2>$null
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose is unavailable. Install or update Docker Desktop.' }
    & docker info *> $null
    if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop is installed but its engine is not running. Start Docker Desktop and retry.' }

    Write-Host "Node.js: $nodeVersionText | pnpm: $pnpmVersionText | Docker Compose: $composeVersion" -ForegroundColor Green

    Write-Step '[2/7] Preparing environment files'
    Ensure-EnvFile '.env' '.env.example'
    Ensure-EnvFile 'apps/api/.env' 'apps/api/.env.example'
    Ensure-EnvFile 'apps/web/.env' 'apps/web/.env.example'

    $apiEnv = Get-Content -LiteralPath 'apps/api/.env' -Raw
    if ($apiEnv -notmatch '(?m)^\s*DATABASE_URL\s*=\s*[''\"]?\S+') {
        throw 'DATABASE_URL is missing or empty in apps/api/.env. Set it to your local PostgreSQL connection string.'
    }

    Write-Step '[3/7] Installing dependencies'
    if (-not $SkipInstall -and -not (Test-Path -LiteralPath 'node_modules')) {
        Invoke-Checked 'pnpm' @('install')
    }
    elseif ($SkipInstall) {
        Write-Host 'Skipped dependency installation (-SkipInstall).'
    }
    else {
        Write-Host 'node_modules already exists; skipping pnpm install. Run pnpm install manually after changing dependencies.'
    }

    Write-Step '[4/7] Starting PostgreSQL'
    Invoke-Checked 'pnpm' @('db:up')

    Write-Step '[5/7] Generating Prisma Client and applying committed migrations'
    Invoke-Checked 'pnpm' @('db:generate')
    Invoke-Checked 'pnpm' @('db:deploy')

    Write-Step '[6/7] Building shared package'
    Invoke-Checked 'pnpm' @('--filter', '@wysp/shared', 'build')

    Write-Step '[7/7] Launching API and web in separate PowerShell windows'
    $shell = (Get-Process -Id $PID).Path
    if (-not $shell) { $shell = 'powershell.exe' }
    $escapedProjectDir = $ProjectDir.Replace("'", "''")

    $apiCommand = "Set-Location -LiteralPath '$escapedProjectDir'; pnpm --filter @wysp/api dev"
    $webCommand = "Set-Location -LiteralPath '$escapedProjectDir'; pnpm --filter @wysp/web dev"

    Start-Process -FilePath $shell -ArgumentList @('-NoExit', '-Command', $apiCommand) -WorkingDirectory $ProjectDir | Out-Null
    Start-Process -FilePath $shell -ArgumentList @('-NoExit', '-Command', $webCommand) -WorkingDirectory $ProjectDir | Out-Null

    Start-Sleep -Seconds 5
    if (-not $NoBrowser) {
        Start-Process $WebUrl
    }

    Write-Host "`n======================================" -ForegroundColor Green
    Write-Host ' WYSP launch commands submitted.' -ForegroundColor Green
    Write-Host '======================================' -ForegroundColor Green
    Write-Host "Frontend:  $WebUrl"
    Write-Host "API docs:  $ApiDocsUrl"
    Write-Host "`nClose the API and web PowerShell windows (or press Ctrl+C in each) to stop the services."
    Write-Host 'PostgreSQL remains running. Stop it with: pnpm db:down'
}
catch {
    Write-Host "`nERROR: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
