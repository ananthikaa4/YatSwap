# Starts YatSwap for local development in two separate windows:
#   1. MongoDB on 127.0.0.1:27017 (data in .mongo-data)
#   2. API (http://localhost:5000) + React app (http://localhost:5173)
# Run from anywhere:  powershell -ExecutionPolicy Bypass -File d:\YatSwap\start-yatswap.ps1
# Close the two windows to stop everything.

$root   = $PSScriptRoot
$mongod = Join-Path $root 'server\node_modules\.cache\mongodb-memory-server\mongod-x64-win32-7.0.24.exe'
$data   = Join-Path $root '.mongo-data'

function Test-Port($port) {
  [bool](Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
}

if (-not (Test-Port 27017)) {
  if (-not (Test-Path $mongod)) { Write-Error "MongoDB binary not found at $mongod"; exit 1 }
  New-Item -ItemType Directory -Force -Path $data | Out-Null
  Start-Process -FilePath $mongod -ArgumentList '--dbpath', "`"$data`"", '--port', '27017', '--bind_ip', '127.0.0.1'
  for ($i = 0; $i -lt 20 -and -not (Test-Port 27017); $i++) { Start-Sleep -Milliseconds 500 }
}
Write-Host ("MongoDB: " + $(if (Test-Port 27017) { 'running' } else { 'NOT running' }))

if (-not (Test-Port 5000) -and -not (Test-Port 5173)) {
  Start-Process powershell -WorkingDirectory $root -ArgumentList '-NoExit', '-Command', 'npm run dev'
  Write-Host 'App starting: API http://localhost:5000, React app http://localhost:5173'
} else {
  Write-Host 'API or React app already running.'
}
