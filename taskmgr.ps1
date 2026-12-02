<#
  Runs docker compose for the profile selected in .env (ACTIVE_PROFILE=dev / prod / sandbox / uat).

  .\taskmgr.ps1 up            build and start the active profile
  .\taskmgr.ps1 down          stop and remove its containers (database files are kept)
  .\taskmgr.ps1 ps            show its containers
  .\taskmgr.ps1 logs          follow its backend log
  .\taskmgr.ps1 test          check logins: own users get in, other profiles' users are rejected
  .\taskmgr.ps1 up -Use uat   use another profile for this one command (.env is not changed)

  Single URL (every environment at http://localhost:8080, the login picks the database):
  .\taskmgr.ps1 up -Use single     (or ACTIVE_PROFILE=single in .env)
  Make .env.single first:  python backend/make_single_env.py

  If Windows blocks scripts:  powershell -ExecutionPolicy Bypass -File .\taskmgr.ps1 up
#>
param(
    [Parameter(Position = 0)]
    [ValidateSet('up', 'down', 'ps', 'logs', 'test', 'config')]
    [string]$Action = 'up',
    [string]$Use
)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$profileName = $Use
if (-not $profileName) {
    if (-not (Test-Path .env)) { throw "No .env file. Copy .env.example to .env and set ACTIVE_PROFILE." }
    $line = Select-String -Path .env -Pattern '^\s*ACTIVE_PROFILE\s*=\s*(\S+)' | Select-Object -First 1
    if (-not $line) { throw "ACTIVE_PROFILE is not set in .env" }
    $profileName = $line.Matches[0].Groups[1].Value
}
$profileName = $profileName.Trim().ToLower()

$envFile = ".env.$profileName"
if (-not (Test-Path $envFile)) {
    if ($profileName -eq 'single') { throw ".env.single not found. Make it with:  python backend/make_single_env.py" }
    throw "$envFile not found. Copy $envFile.example to $envFile first."
}

function Get-Setting([string]$name, [string]$default) {
    $hit = Select-String -Path $envFile -Pattern "^\s*$name\s*=\s*(\d+)" | Select-Object -First 1
    if ($hit) { return $hit.Matches[0].Groups[1].Value }
    return $default
}

$single = $profileName -eq 'single'
if ($single) {
    # One backend + one frontend for every environment (docker-compose.single.yml)
    $compose = @('compose', '-f', 'docker-compose.single.yml', '--env-file', $envFile)
    $backendService = 'backend'
    $urls = "Website (all environments): http://localhost:$(Get-Setting 'APP_PORT' '8080')"
} else {
    $compose = @('compose', '--env-file', $envFile)
    $backendService = "$profileName-backend"
    $urls = "Website: http://localhost:$(Get-Setting 'FRONTEND_PORT' '3000')   API: http://localhost:$(Get-Setting 'BACKEND_PORT' '5000')"
}
Write-Host "Profile: $profileName  ($envFile)" -ForegroundColor Cyan

switch ($Action) {
    'up' {
        docker @compose up -d --build --remove-orphans
        if ($LASTEXITCODE -eq 0) { Write-Host $urls -ForegroundColor Green }
    }
    'down' { docker @compose down }
    'ps' { docker @compose ps }
    'logs' { docker @compose logs -f $backendService }
    'config' { docker @compose config }
    'test' {
        # Runs inside the backend container, against the running API
        docker @compose exec $backendService python test_logins.py --url http://localhost:5000
    }
}
exit $LASTEXITCODE
