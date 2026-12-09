@echo off
chcp 65001 >nul
title Area/Volume Estimator - Auto Startup

REM ============================================
REM Area/Volume Estimator - One-Click Launcher
REM ============================================
REM This script will:
REM 1. Check prerequisites (Node.js, Python, MongoDB)
REM 2. Install dependencies if needed
REM 3. Download SAM model if needed
REM 4. Start MongoDB (if not running)
REM 5. Launch all 3 services in separate windows
REM ============================================

set PROJECT_ROOT=%~dp0
set BACKEND_DIR=%PROJECT_ROOT%backend
set FRONTEND_DIR=%PROJECT_ROOT%frontend
set PYTHON_DIR=%PROJECT_ROOT%python-service
set MODELS_DIR=%PYTHON_DIR%models

echo.
echo ================================================================
echo.
echo   Area/Volume Estimator - AI-Powered Mathematical App
echo.
echo   One-Click Startup Script
echo.
echo ================================================================
echo.

REM Function to check if command exists
REM Check prerequisites
echo [1/6] Checking prerequisites...
echo.

REM Check Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found!
    echo    Please install Node.js 18+ from https://nodejs.org/
    pause
    exit /b 1
)
for /f "tokens=1" %%i in ('node --version') do set NODE_VER=%%i
echo OK: Node.js found: %NODE_VER%

REM Check npm
npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: npm not found!
    pause
    exit /b 1
)
for /f "tokens=1" %%i in ('npm --version') do set NPM_VER=%%i
echo OK: npm found: %NPM_VER%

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
echo OK: Python found: %PYTHON_VER% (%PYTHON_CMD%)

REM Check pip
%PYTHON_CMD% -m pip --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: pip not found!
    pause
    exit /b 1
)
echo OK: pip found

REM Check MongoDB
echo.
echo [2/6] Checking MongoDB...
mongosh --version >nul 2>&1
if %errorlevel% neq 0 (
    mongo --version >nul 2>&1
    if %errorlevel% neq 0 (
        echo WARNING: MongoDB CLI tools not found in PATH
        echo    Attempting to start MongoDB via Docker...
        docker --version >nul 2>&1
        if %errorlevel% equ 0 (
            echo    Docker found - will use Docker for MongoDB
            set USE_DOCKER_MONGO=1
        ) else (
            echo ERROR: Neither MongoDB nor Docker found!
            echo    Please install MongoDB 7+ or Docker
            pause
            exit /b 1
        )
    ) else (
        echo OK: MongoDB found (legacy mongo shell)
    )
) else (
    echo OK: MongoDB found (mongosh)
)

REM Install dependencies
echo.
echo [3/6] Installing dependencies...
echo.

REM Root dependencies
if not exist "%PROJECT_ROOT%node_modules" (
    echo Installing root dependencies...
    cd /d "%PROJECT_ROOT%"
    npm install
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install root dependencies
        pause
        exit /b 1
    )
) else (
    echo OK: Root dependencies already installed
)

REM Backend dependencies
if not exist "%BACKEND_DIR%node_modules" (
    echo Installing backend dependencies...
    cd /d "%BACKEND_DIR%"
    npm install
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install backend dependencies
        pause
        exit /b 1
    )
) else (
    echo OK: Backend dependencies already installed
)

REM Frontend dependencies
if not exist "%FRONTEND_DIR%node_modules" (
    echo Installing frontend dependencies...
    cd /d "%FRONTEND_DIR%"
    npm install
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install frontend dependencies
        pause
        exit /b 1
    )
) else (
    echo OK: Frontend dependencies already installed
)

REM Python dependencies
echo.
echo Installing Python dependencies...
cd /d "%PYTHON_DIR%"
%PYTHON_CMD% -m pip install -r requirements.txt --quiet
if %errorlevel% neq 0 (
    echo ERROR: Failed to install Python dependencies
    pause
    exit /b 1
)
echo OK: Python dependencies installed

REM Download SAM model
echo.
echo [4/6] Checking SAM model...
if not exist "%MODELS_DIR%" mkdir "%MODELS_DIR%"

REM Check for any SAM model
dir "%MODELS_DIR%\sam_vit_*.pth" >nul 2>&1
if %errorlevel% neq 0 (
    echo WARNING: No SAM model found. Downloading vit_b (fast, 375MB)...
    echo    For higher accuracy, you can later run: python download_model.py vit_h
    cd /d "%PYTHON_DIR%"
    %PYTHON_CMD% download_model.py vit_b
    if %errorlevel% neq 0 (
        echo ERROR: Failed to download SAM model
        echo    You can manually download from:
        echo    https://dl.fbaipublicfiles.com/segment_anything/sam_vit_b_01ec64.pth
        echo    Place it in: %MODELS_DIR%\
        pause
    )
) else (
    echo OK: SAM model found
)

REM Start MongoDB
echo.
echo [5/6] Starting MongoDB...
if defined USE_DOCKER_MONGO (
    echo Starting MongoDB via Docker...
    docker ps --filter "name=estimator-mongodb" --format "{{.Names}}" | findstr "estimator-mongodb" >nul
    if %errorlevel% neq 0 (
        docker run -d --name estimator-mongodb -p 27017:27017 mongo:7 >nul
        if %errorlevel% neq 0 (
            echo ERROR: Failed to start MongoDB container
            pause
            exit /b 1
        )
        echo Waiting for MongoDB to be ready...
        timeout /t 5 >nul
    ) else (
        echo OK: MongoDB container already running
    )
) else (
    REM Check if MongoDB is running on port 27017
    netstat -an | findstr ":27017" >nul
    if %errorlevel% neq 0 (
        echo Starting MongoDB service...
        net start MongoDB >nul 2>&1
        if %errorlevel% neq 0 (
            mongod --dbpath "%PROJECT_ROOT%data\db" --logpath "%PROJECT_ROOT%logs\mongodb.log" --fork >nul 2>&1
            if %errorlevel% neq 0 (
                echo WARNING: Could not start MongoDB automatically
                echo    Please start MongoDB manually: mongod
                pause
            )
        )
        timeout /t 3 >nul
    ) else (
        echo OK: MongoDB already running on port 27017
    )
)

REM Create .env files if they don't exist
echo.
echo [6/6] Configuring environment...
if not exist "%BACKEND_DIR%\.env" (
    copy "%BACKEND_DIR%\.env.example" "%BACKEND_DIR%\.env" >nul
    echo OK: Created backend/.env from example
)
if not exist "%PYTHON_DIR%\.env" (
    copy "%PYTHON_DIR%\.env.example" "%PYTHON_DIR%\.env" >nul
    echo OK: Created python-service/.env from example
)

REM Ensure uploads directory exists
if not exist "%BACKEND_DIR%\uploads" mkdir "%BACKEND_DIR%\uploads"

REM ============================================
REM LAUNCH SERVICES
REM ============================================
echo.
echo ================================================================
echo.
echo   Setup complete! Launching services...
echo.
echo ================================================================
echo.

REM Launch Python SAM Service (Window 1)
echo Starting Python SAM Service (port 8000)...
start "SAM Service" cmd /k "
    cd /d \"%PYTHON_DIR%\"
    title SAM Boundary Detection Service (port 8000)
    echo ================================================================
    echo   SAM Boundary Detection Service
    echo   Port: 8000
    echo   Model: vit_b
    echo ================================================================
    echo.
    python app/main.py
    echo.
    echo Service stopped. Press any key to close...
    pause
"

REM Wait for SAM service to start
echo Waiting for SAM service to initialize...
timeout /t 8 >nul

REM Launch Backend API (Window 2)
echo Starting Backend API (port 5000)...
start "Backend API" cmd /k "
    cd /d \"%BACKEND_DIR%\"
    title Backend API Server (port 5000)
    echo ================================================================
    echo   Backend API Server
    echo   Port: 5000
    echo   MongoDB: mongodb://localhost:27017
    echo ================================================================
    echo.
    npm run dev
    echo.
    echo Server stopped. Press any key to close...
    pause
"

REM Wait for backend to start
echo Waiting for backend to initialize...
timeout /t 5 >nul

REM Launch Frontend (Window 3)
echo Starting Frontend (port 5173)...
start "Frontend" cmd /k "
    cd /d \"%FRONTEND_DIR%\"
    title Frontend Dev Server (port 5173)
    echo ================================================================
    echo   Frontend Dev Server
    echo   Port: 5173
    echo   URL: http://localhost:5173
    echo ================================================================
    echo.
    npm run dev
    echo.
    echo Server stopped. Press any key to close...
    pause
"

REM Wait a moment then open browser
timeout /t 3 >nul
echo.
echo ================================================================
echo.
echo   All services launched!
echo.
echo   Opening browser...
echo.
echo ================================================================
timeout /t 2 >nul
start http://localhost:5173

echo.
echo ================================================================
echo  SERVICE URLs:
echo  ----------------------------------------------------------------
echo  Frontend:      http://localhost:5173
echo  Backend API:   http://localhost:5000/api
echo  SAM Service:   http://localhost:8000
echo  MongoDB:       mongodb://localhost:27017
echo ================================================================
echo.
echo  Three command windows are now open - one for each service.
echo  Close them to stop the services.
echo.
echo  To stop everything: Close the three service windows.
echo ================================================================
echo.
pause