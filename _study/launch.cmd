@echo off
setlocal
cd /d "%~dp0.."
if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
where.exe node.exe >nul 2>nul || (echo Node.js 18+ required. & pause & exit /b 1)
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $proc=Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList '_study/server.cjs' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -PassThru; if ($proc.WaitForExit(900)) {exit 1}"
if errorlevel 1 (echo Could not start Sunny Seat. Check Node.js and the essays folder. & pause & exit /b 1)
