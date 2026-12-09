@echo off
chcp 65001 >nul
title Area/Volume Estimator - First Time Setup

echo.
echo ================================================================
echo.
echo   Area/Volume Estimator - First Time Setup
echo.
echo   This will install all dependencies and download models
echo.
echo ================================================================
echo.

set PROJECT_ROOT=%~dp0
set BACKEND_DIR=%PROJECT_ROOT%backend
set FRONTEND_DIR=%PROJECT_ROOT%frontend
set PYTHON_DIR=%PROJECT_ROOT%python-service
set MODELS_DIR=%PYTHON_DIR%models

REM Check prerequisites
echo [1/5] Checking prerequisites...

node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found! Install from https://nodejs.org/
    pause
    exit /b 1
)
for /f "tokens=1" %%i in ('node --version') do echo OK: Node.js: %%i

REM Check Python - Handle Windows Store alias issue
set PYTHON_CMD=
set PYTHON_VER=

REM Try direct python command first
python --version >nul 2>&1
if %errorlevel% equ 0 (
    REM Check if it's the Windows Store alias
    python -c "import sys; print(sys.executable)" 2>nul | findstr "WindowsApps" >nul
    if %errorlevel% neq 0 (
        set PYTHON_CMD=python
    )
)

REM If not found or is Store alias, check common install locations
if not defined PYTHON_CMD (
    for %%P in (
        "C:\Users\%USERNAME%\AppData\Local\Python\bin\python.exe"
        "C:\Python314\python.exe"
        "C:\Python313\python.exe"
        "C:\Python312\python.exe"
        "C:\Python311\python.exe"
        "C:\Program Files\Python314\python.exe"
        "C:\Program Files\Python313\python.exe"
        "C:\Program Files\Python312\python.exe"
        "C:\Program Files\Python311\python.exe"
        "C:\Program Files (x86)\Python314\python.exe"
        "C:\Program Files (x86)\Python313\python.exe"
        "C:\Program Files (x86)\Python312\python.exe"
        "C:\Program Files (x86)\Python311\python.exe"
    ) do (
        if not defined PYTHON_CMD (
            if exist %%P (
                %%P --version >nul 2>&1
                if %errorlevel% equ 0 (
                    set PYTHON_CMD=%%P
                )
            )
        )
    )
)

REM Try python3 as fallback
if not defined PYTHON_CMD (
    python3 --version >nul 2>&1
    if %errorlevel% equ 0 (
        set PYTHON_CMD=python3
    )
)

if not defined PYTHON_CMD (
    echo ERROR: Python not found!
    echo    Please install Python 3.11+ from https://python.org/
    echo    Or disable "App Execution Aliases" for Python in Windows Settings
    pause
    exit /b 1
)

for /f "tokens=2" %%i in ('%PYTHON_CMD% --version') do set PYTHON_VER=%%i
echo OK: Python: %PYTHON_VER% (%PYTHON_CMD%)

docker --version >nul 2>&1
if %errorlevel% equ 0 (
    echo OK: Docker found (optional, for MongoDB)
) else (
    echo WARNING: Docker not found - you'll need MongoDB installed locally
)

REM Install dependencies
echo.
echo [2/5] Installing npm dependencies...
cd /d "%PROJECT_ROOT%"
echo Installing root...
npm install
cd /d "%BACKEND_DIR%"
echo Installing backend...
npm install
cd /d "%FRONTEND_DIR%"
echo Installing frontend...
npm install

REM Install Python dependencies
echo.
echo [3/5] Installing Python dependencies...
cd /d "%PYTHON_DIR%"
%PYTHON_CMD% -m pip install -r requirements.txt

REM Download SAM model
echo.
echo [4/5] Downloading SAM model...
if not exist "%MODELS_DIR%" mkdir "%MODELS_DIR%"
echo Choose model variant:
echo   1) vit_b - Fast, 375MB (recommended for development)
echo   2) vit_l - Medium, 1.2GB
echo   3) vit_h - Best accuracy, 2.5GB
echo.
set /p MODEL_CHOICE="Enter choice [1-3, default=1]: "
if "%MODEL_CHOICE%"=="" set MODEL_CHOICE=1
if "%MODEL_CHOICE%"=="1" set MODEL=vit_b
if "%MODEL_CHOICE%"=="2" set MODEL=vit_l
if "%MODEL_CHOICE%"=="3" set MODEL=vit_h

echo Downloading %MODEL%...
%PYTHON_CMD% download_model.py %MODEL%
if %errorlevel% neq 0 (
    echo ERROR: Failed to download model. You can retry later with:
    echo    cd python-service && python download_model.py %MODEL%
)

REM Setup environment files
echo.
echo [5/5] Setting up environment files...
if not exist "%BACKEND_DIR%\.env" (
    copy "%BACKEND_DIR%\.env.example" "%BACKEND_DIR%\.env" >nul
    echo OK: Created backend/.env
)
if not exist "%PYTHON_DIR%\.env" (
    copy "%PYTHON_DIR%\.env.example" "%PYTHON_DIR%\.env" >nul
    echo OK: Created python-service/.env
)

if not exist "%BACKEND_DIR%\uploads" mkdir "%BACKEND_DIR%\uploads"

REM Start MongoDB via Docker
echo.
echo Starting MongoDB via Docker...
docker run -d --name estimator-mongodb -p 27017:27017 mongo:7 >nul 2>&1
if %errorlevel% equ 0 (
    echo OK: MongoDB container started
) else (
    echo WARNING: Could not start MongoDB via Docker
    echo    Make sure MongoDB is running on port 27017
)

echo.
echo ================================================================
echo.
echo   Setup complete!
echo.
echo   To start the application, run:
echo      start.bat
echo.
echo   Or manually start each service:
echo      1. Python SAM:  cd python-service && python app/main.py
echo      2. Backend:     cd backend && npm run dev
echo      3. Frontend:    cd frontend && npm run dev
echo.
echo ================================================================
echo.
pause