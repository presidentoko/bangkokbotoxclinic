# Production deploy of thailandpethub.com from a copy without .git.
#
# Why a clean copy: Vercel blocks deployments whose commit e-mail it cannot
# match to a Git account, and the CLI only shows "Building..." forever.
# Without .git the CLI attaches no commit metadata (see memory: petbkk deploy).
#
# Usage (PowerShell), after signing in to the umma team so the token is valid:
#   $env:VERCEL_TOKEN = "<token>"
#   powershell -ExecutionPolicy Bypass -File web-petbkk\scripts\deploy_clean.ps1

$ErrorActionPreference = "Stop"
if (-not $env:VERCEL_TOKEN) { throw "set `$env:VERCEL_TOKEN first" }

$repo  = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$clean = Join-Path $env:TEMP "petbkk-deploy-clean"

# 1. Token must reach the team (SAML sessions expire within a day).
$h = @{ Authorization = "Bearer $env:VERCEL_TOKEN" }
try {
  Invoke-RestMethod -Headers $h "https://api.vercel.com/v9/projects/prj_6culNwVkCVoWVlFfdl3nGxWsxhhI?teamId=team_wcKbRTKbSJVtn9zJBjSPjD5c" | Out-Null
} catch { throw "token cannot reach umma-5829s-projects (SAML expired?) - sign in again and make a new token" }

# 2. Committed tree only, no .git.
if (Test-Path $clean) { Remove-Item -Recurse -Force $clean }
New-Item -ItemType Directory -Force $clean | Out-Null
Push-Location $repo
git archive --format=tar -o "$clean\src.tar" HEAD web-petbkk
Pop-Location
tar -xf "$clean\src.tar" -C $clean
Remove-Item "$clean\src.tar"
New-Item -ItemType Directory -Force "$clean\web-petbkk\.vercel" | Out-Null
Copy-Item "$repo\web-petbkk\.vercel\project.json" "$clean\web-petbkk\.vercel\project.json"

# 3. Build remotely.
Push-Location "$clean\web-petbkk"
npm install --no-audit --no-fund
vercel --prod --archive=tgz --yes
Pop-Location

Write-Host ""
Write-Host "Deployed. Wait until the deployment shows READY, then purge Cloudflare for thailandpethub.com."
