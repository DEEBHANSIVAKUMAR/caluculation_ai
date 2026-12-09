@echo off
chcp 65001 >nul
title Area/Volume Estimator - Local Python Runner

REM This version uses explicit Python path for environments with Store aliases
set PYTHON_CMD="C:\Users\DEEBHAN\AppData\Local\Python\bin\python.exe"

echo.
echo ================================================================
echo.
echo   Area/Volume Estimator - Local Runner
echo.
echo   Using Python: %PYTHON_CMD%
echo.
echo ================================================================
echo.

REM Verify Python
%PYTHON_CMD% --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Python not found at %PYTHON_CMD%
    echo Please edit this file and update PYTHON_CMD path
    pause
    exit /b 1
)
for /f "tokens=2" %%i in ('%PYTHON_CMD% --version') do echo OK: Python %%i

%PYTHON_CMD% -m pip --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: pip not found
    pause
    exit /b 1
)
echo OK: pip found

REM Check Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found!
    pause
    exit /b 1
)
for /f "tokens=1" %%i in ('node --version') do echo OK: Node.js %%i

REM Check Docker
docker --version >nul 2>&1
if %errorlevel% equ 0 (
    echo OK: Docker found
    set USE_DOCKER=1
) else (
    echo WARNING: Docker not found - will need local MongoDB
    set USE_DOCKER=0
)

REM Install dependencies
echo.
echo Installing dependencies...
cd /d "%~dp0"
npm install >nul 2>&1
cd /d "%~dp0backend"
npm install >nul 2>&1
cd /d "%~dp0frontend"
npm install >nul 2>&1
echo OK: npm dependencies installed

cd /d "%~dp0python-service"
%PYTHON_CMD% -m pip install -r requirements.txt --quiet
if %errorlevel% neq 0 (
    echo ERROR: Python dependencies failed
    pause
    exit /b 1
)
echo OK: Python dependencies installed

REM Download SAM model
echo.
echo Checking SAM model...
if not exist "%~dp0python-service\models" mkdir "%~dp0python-service\models"
dir "%~dp0python-service\models\sam_vit_*.pth" >nul 2>&1
if %errorlevel% neq 0 (
    echo Downloading SAM vit_b model (375MB)...
    %PYTHON_CMD% "%~dp0python-service\download_model.py" vit_b
    if %errorlevel% neq 0 (
        echo ERROR: Model download failed
        pause
        exit /b 1
    )
)
echo OK: SAM model ready

REM Start MongoDB
echo.
echo Starting MongoDB...
if %USE_DOCKER% equ 1 (
    docker ps --filter "name=estimator-mongodb" --format "{{.Names}}" | findstr "estimator-mongodb" >nul
    if %errorlevel% neq 0 (
        echo Starting MongoDB container...
        docker run -d --name estimator-mongodb -p 27017:27017 mongo:7 >nul
        timeout /t 5 >nul
    )
) else (
    netstat -an | findstr ":27017" >nul
    if %errorlevel% neq 0 (
        echo WARNING: MongoDB not running on port 27017
        echo Please start MongoDB manually
        pause
    )
)

REM Setup env files
echo.
echo Configuring environment...
if not exist "%~dp0backend\.env" copy "%~dp0backend\.env.example" "%~dp0backend\.env" >nul
if not exist "%~dp0python-service\.env" copy "%~dp0python-service\.env.example" "%~dp0python-service\.env" >nul
if not exist "%~dp0backend\uploads" mkdir "%~dp0backend\uploads"

REM Launch services
echo.
echo ================================================================
echo   Launching services...
echo ================================================================
echo.

start "SAM Service" cmd /k "
    cd /d \"%~dp0python-service\"
    title SAM Service (port 8000)
    echo Starting SAM Boundary Detection...
    %PYTHON_CMD% app/main.py
    pause
"

timeout /t 8 >nul

start "Backend API" cmd /k "
    cd /d \"%~dp0backend\"
    title Backend API (port 5000)
    echo Starting Backend API...
    npm run dev
    pause
"

timeout /t 5 >nul

start "Frontend" cmd /k "
    cd /d \"%~dp0frontend\"
    title Frontend (port 5173)
    echo Starting Frontend...
    npm run dev
    pause
"

timeout /t 3 >nul
start http://localhost:5173

echo.
echo ================================================================
echo   All services launched!
echo.
echo   Frontend:      http://localhost:5173
echo   Backend API:   http://localhost:5000/api
echo   SAM Service:   http://localhost:8000
echo   MongoDB:       mongodb://localhost:27017
echo ================================================================
echo.
echo Close the 3 service windows to stop.
echo.
pause