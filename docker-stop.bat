@echo off
chcp 65001 >nul
title Stop Docker Services

echo.
echo ================================================================
echo.
echo   Stopping Docker Services
echo.
echo ================================================================
echo.

docker-compose down

echo.
echo OK: Docker services stopped.
echo.
echo To also remove volumes (database data): docker-compose down -v
echo.
pause