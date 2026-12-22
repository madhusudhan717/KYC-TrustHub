$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
function New-RandomHex([int]$Count) {
  $b=New-Object byte[] $Count
  $r=[System.Security.Cryptography.RandomNumberGenerator]::Create()
  try {$r.GetBytes($b)} finally {$r.Dispose()}
  return ([BitConverter]::ToString($b)).Replace('-','').ToLowerInvariant()
}
$config=Join-Path (Get-Location) '.env.docker-demo'
if (-not (Test-Path -LiteralPath $config)) {
  $pg=New-RandomHex 24
  $keyBytes=New-Object byte[] 32
  $rng=[System.Security.Cryptography.RandomNumberGenerator]::Create()
  try {$rng.GetBytes($keyBytes)} finally {$rng.Dispose()}
  $lines=@("POSTGRES_PASSWORD=$pg","DATABASE_URL=postgresql://trusthub:$pg@postgres:5432/trusthub",('STORE_KEY='+[Convert]::ToBase64String($keyBytes)),('DEMO_PASSWORD='+ (New-RandomHex 20)))
  foreach($role in @('CUSTOMER','ISSUER','VERIFIER','ADMIN','AUDITOR')) {$lines += ('DEMO_PASSWORD_'+$role+'='+(New-RandomHex 20))}
  [IO.File]::WriteAllLines($config,$lines,[Text.UTF8Encoding]::new($false))
}
docker compose --env-file .env.docker-demo -f deploy/compose.demo.yaml config --quiet
if ($LASTEXITCODE -ne 0) {throw 'Invalid Docker Compose configuration'}
docker compose --env-file .env.docker-demo -f deploy/compose.demo.yaml up -d --no-build
if ($LASTEXITCODE -ne 0) {throw 'Docker launch failed'}
for($i=0; $i -lt 45; $i++){
  try {
    $v=Invoke-RestMethod -Uri 'http://127.0.0.1:4110/ready' -TimeoutSec 5
    if($v.mode -eq 'LOCAL' -and $v.database -eq 'postgres-encrypted-state' -and $v.syntheticOnly -eq $true){
      'Docker + PostgreSQL local demo is ready: http://127.0.0.1:4110'
      'Private role passwords are stored in .env.docker-demo. Do not share this file.'
      exit 0
    }
  } catch {}
  Start-Sleep -Seconds 2
}
throw 'Local Docker demo did not confirm readiness'
