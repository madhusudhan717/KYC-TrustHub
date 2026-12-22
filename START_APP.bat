@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 24 LTS first. & pause & exit /b 1)
call npm ci || (echo Dependency install failed. & pause & exit /b 1)
call npm run build || (echo Build failed. & pause & exit /b 1)
call npm run setup:local || (echo Setup failed. & pause & exit /b 1)
echo Read DEMO_PASSWORD from the private .env file. Browser: http://127.0.0.1:4100
start "" "http://127.0.0.1:4100"
call npm run start:local
pause
