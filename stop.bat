@echo off
chcp 65001 >nul
title Stop Area/Volume Estimator Services

echo.
echo ================================================================
echo.
echo   Stopping Area/Volume Estimator Services
echo.
echo ================================================================
echo.

REM Kill Node.js processes (backend & frontend)
echo Stopping Node.js services...
taskkill /f /im node.exe /fi "WINDOWTITLE eq Backend API Server*" >nul 2>&1
taskkill /f /im node.exe /fi "WINDOWTITLE eq Frontend Dev Server*" >nul 2>&1
taskkill /f /im npm.cmd /fi "WINDOWTITLE eq Backend API Server*" >nul 2>&1
taskkill /f /im npm.cmd /fi "WINDOWTITLE eq Frontend Dev Server*" >nul 2>&1

REM Kill Python SAM service
echo Stopping Python SAM service...
taskkill /f /im python.exe /fi "WINDOWTITLE eq SAM Boundary Detection*" >nul 2>&1

REM Kill any remaining processes on our ports
echo Freeing ports...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5000"') do taskkill /f /pid %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5173"') do taskkill /f /pid %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8000"') do taskkill /f /pid %%a >nul 2>&1

REM Stop MongoDB Docker container if we started it
docker ps --filter "name=estimator-mongodb" --format "{{.Names}}" | findstr "estimator-mongodb" >nul
if %errorlevel% equ 0 (
    echo Stopping MongoDB Docker container...
    docker stop estimator-mongodb >nul 2>&1
)

echo.
echo OK: All services stopped.
echo.
pause