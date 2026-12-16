@echo off
cd /d "%~dp0"
echo ==========================================
echo   GameZone Local Web Server (Port 8080)
echo ==========================================
echo Opening http://localhost:8080/index.html ...
echo (Keep this window open while playing; press Ctrl+C to stop.)
echo.
start "" "http://localhost:8080/index.html"
where python >nul 2>nul
if not errorlevel 1 (
    python -m http.server 8080
    exit /b 0
)
where npx >nul 2>nul
if not errorlevel 1 (
    npx serve -l 8080 .
    exit /b 0
)
echo [ERROR] Python or Node.js not found to run local server.
pause
exit /b 1
