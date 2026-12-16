@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ==========================================
echo   GameZone GitHub Sync (One-Click Push)
echo ==========================================
echo.

where git >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Git install nathi! Pehla Git for Windows install karo.
    if /i not "%~1"=="--nopause" pause
    exit /b 1
)

for /f "delims=" %%b in ('git rev-parse --abbrev-ref HEAD 2^>nul') do set "BRANCH=%%b"
if "%BRANCH%"=="" set "BRANCH=main"

echo [1/3] Local changes check kari rahya chiye...
git add -A

git diff --cached --quiet
if errorlevel 1 (
    echo.
    echo Nava/Update thayela files:
    git status --short
    echo.
    set "MSG=%~1"
    if "!MSG!"=="--nopause" set "MSG="
    if "!MSG!"=="" (
        for /f "delims=" %%t in ('powershell -NoProfile -Command "Get-Date -Format \"yyyy-MM-dd HH:mm\""') do set "NOW=%%t"
        set "MSG=Update GameZone (!NOW!)"
    )
    git commit -m "!MSG!"
    if errorlevel 1 (
        echo.
        echo [ERROR] Commit fail thayu! Jo nava PC par ho to pehla aa 2 command chalavo:
        echo   git config user.name "princegoti13"
        echo   git config user.email "princegoti13@gmail.com"
        if /i not "%~1"=="--nopause" if /i not "%~2"=="--nopause" pause
        exit /b 1
    )
) else (
    echo Koi nava local changes nathi.
)

echo.
echo [2/3] GitHub parthi latest updates check kari rahya chiye...
git ls-remote --exit-code --heads origin %BRANCH% >nul 2>nul
if not errorlevel 1 (
    git pull --rebase origin %BRANCH%
    if errorlevel 1 (
        echo.
        echo [ERROR] Pull/Rebase ma conflict ke network issue aavyo che!
        echo Jo conflict hoy to file fix kari ne "git rebase --continue" chalavo,
        echo athva pacha java "git rebase --abort" chalavo.
        if /i not "%~1"=="--nopause" if /i not "%~2"=="--nopause" pause
        exit /b 1
    )
) else (
    echo Remote branch "%BRANCH%" hali empty che, sidho push kari rahya chiye...
)

echo.
echo [3/3] GitHub par push kari rahya chiye...
git push -u origin %BRANCH%
if errorlevel 1 (
    echo.
    echo [ERROR] Push fail thayu! Internet connection, repo name, ane GitHub login check karo.
    if /i not "%~1"=="--nopause" if /i not "%~2"=="--nopause" pause
    exit /b 1
)

echo.
echo ==========================================
echo   [OK] GitHub sathe sync complete!
echo ==========================================
if /i not "%~1"=="--nopause" if /i not "%~2"=="--nopause" pause
exit /b 0
