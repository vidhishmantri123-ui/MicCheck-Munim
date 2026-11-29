# live.ps1 - bring up the Munim Docker stack and expose it on a public link.
#
#   powershell -ExecutionPolicy Bypass -File scripts\live.ps1
#
# Requirements: Docker Desktop (with Compose v2) and either cloudflared (preferred,
# no account) or ngrok (needs an authtoken). The script tells you how to install
# whichever is missing. The public link stays alive while this window and Docker run.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

function Need($name, $hint) {
  if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
    Write-Host "Missing '$name'. $hint" -ForegroundColor Red
    exit 1
  }
}

Need docker "Install Docker Desktop: https://docs.docker.com/desktop/install/windows-install/"
# Compose v2 is a docker subcommand; verify it.
docker compose version *> $null
if ($LASTEXITCODE -ne 0) { Write-Host "Docker Compose v2 not found. Update Docker Desktop." -ForegroundColor Red; exit 1 }

Write-Host "Building and starting the stack..." -ForegroundColor Cyan
docker compose up --build -d
if ($LASTEXITCODE -ne 0) { Write-Host "docker compose up failed." -ForegroundColor Red; exit 1 }

Write-Host "Waiting for the frontend (http://localhost:3000) ..." -ForegroundColor Cyan
$ok = $false
for ($i = 0; $i -lt 60; $i++) {
  try {
    $r = Invoke-WebRequest -Uri 'http://localhost:3000' -UseBasicParsing -TimeoutSec 3
    if ($r.StatusCode -eq 200) { $ok = $true; break }
  } catch { }
  Start-Sleep -Seconds 2
}
if (-not $ok) { Write-Host "Frontend did not come up. Check 'docker compose logs'." -ForegroundColor Red; exit 1 }
Write-Host "Local app is up: http://localhost:3000" -ForegroundColor Green

# Prefer cloudflared quick tunnel (no account needed).
if (Get-Command cloudflared -ErrorAction SilentlyContinue) {
  Write-Host "Opening Cloudflare tunnel (Ctrl+C to stop)..." -ForegroundColor Cyan
  cloudflared tunnel --url http://localhost:3000
  exit 0
}

if (Get-Command ngrok -ErrorAction SilentlyContinue) {
  Write-Host "Opening ngrok tunnel (Ctrl+C to stop)..." -ForegroundColor Cyan
  ngrok http 3000
  exit 0
}

Write-Host ""
Write-Host "No tunnel tool found. Install one, then re-run this script:" -ForegroundColor Yellow
Write-Host "  cloudflared (no account):  winget install --id Cloudflare.cloudflared" -ForegroundColor Yellow
Write-Host "  ngrok (needs authtoken):   winget install --id ngrok.ngrok  then: ngrok config add-authtoken <TOKEN>" -ForegroundColor Yellow
Write-Host "The app is still running locally at http://localhost:3000." -ForegroundColor Yellow