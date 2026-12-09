@echo off
chcp 65001 >nul
title Area/Volume Estimator - Docker Compose

echo.
echo ================================================================
echo.
echo   Area/Volume Estimator - Docker Compose
echo.
echo ================================================================
echo.

docker --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Docker not found! Install from https://docker.com/
    pause
    exit /b 1
)

docker-compose --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Docker Compose not found!
    pause
    exit /b 1
)

echo Checking for SAM model...
if not exist "python-service\models\sam_vit_b_01ec64.pth" (
    echo Downloading SAM vit_b model for Docker...
    cd python-service
    python download_model.py vit_b
    cd ..
    if %errorlevel% neq 0 (
        echo ERROR: Failed to download model
        pause
        exit /b 1
    )
)

echo.
echo Building and starting containers...
docker-compose up --build -d

if %errorlevel% neq 0 (
    echo ERROR: Failed to start containers
    pause
    exit /b 1
)

echo.
echo Waiting for services to be healthy...
timeout /t 10 >nul

echo.
echo ================================================================
echo.
echo   Docker services started!
echo.
echo ================================================================
echo.
echo Service URLs:
echo   Frontend:      http://localhost:5173
echo   Backend API:   http://localhost:5000/api
echo   SAM Service:   http://localhost:8000
echo   MongoDB:       mongodb://localhost:27017
echo.
echo To view logs:     docker-compose logs -f
echo To stop:          docker-compose down
echo To stop + clean:  docker-compose down -v
echo.
start http://localhost:5173
pause