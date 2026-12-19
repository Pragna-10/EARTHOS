# EARTHOS Unified Local Launcher (Backend Port 8000 + Frontend Port 5173)
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting EARTHOS FastAPI Backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
$Backend = Start-Process -FilePath "python" -ArgumentList "-m uvicorn main:app --host 127.0.0.1 --port 8000" -WorkingDirectory "$Root\backend" -PassThru

Write-Host "Starting EARTHOS Vite Frontend on http://localhost:5173 ..." -ForegroundColor Cyan
try {
    Set-Location $Root
    & npm.cmd run dev -- --port 5173
} finally {
    if ($Backend -and !$Backend.HasExited) {
        Stop-Process -Id $Backend.Id -Force
    }
}
