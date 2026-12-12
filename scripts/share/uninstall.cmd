@echo off
setlocal
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.13 or newer is required. See README.txt.
  pause
  exit /b 1
)
node.exe "%~dp0setup.cjs" confirm-remove
set "result=%ERRORLEVEL%"
pause
exit /b %result%
