Write-Host '== Movilidad Universitaria: inicio automatico ==' -ForegroundColor Cyan

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Resolve-Path (Join-Path $root '..')

Write-Host '1) Levantando PostgreSQL con Docker...' -ForegroundColor Yellow
Set-Location $projectRoot
docker compose up -d
if ($LASTEXITCODE -ne 0) {
  Write-Host 'No se pudo iniciar Docker/PostgreSQL. Verifica Docker Desktop.' -ForegroundColor Red
  exit 1
}

Write-Host '2) Preparando backend (install + db:setup)...' -ForegroundColor Yellow
Set-Location (Join-Path $projectRoot 'backend')
if (-not (Test-Path '.env')) { Copy-Item '.env.example' '.env' }
npm install
if ($LASTEXITCODE -ne 0) { exit 1 }
npm run db:setup
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host '3) Iniciando backend en nueva terminal...' -ForegroundColor Yellow
Start-Process powershell -ArgumentList '-NoExit','-Command',"cd '$((Join-Path $projectRoot 'backend'))'; npm run start:dev"

Write-Host '4) Preparando frontend (install)...' -ForegroundColor Yellow
Set-Location (Join-Path $projectRoot 'frontend')
if (-not (Test-Path '.env')) { Copy-Item '.env.example' '.env' }
npm install
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host '5) Iniciando frontend en nueva terminal...' -ForegroundColor Yellow
Start-Process powershell -ArgumentList '-NoExit','-Command',"cd '$((Join-Path $projectRoot 'frontend'))'; npm run dev"

Write-Host ''
Write-Host 'Listo. Abre: http://localhost:5173' -ForegroundColor Green
