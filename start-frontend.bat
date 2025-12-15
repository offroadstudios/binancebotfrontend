@echo off
REM Frontend Startup Script - Localhost Only (Windows)
echo 🚀 Starting Frontend Server (Localhost Only)...
echo 📍 Frontend will be available on: http://localhost:5173
echo ⚠️  Note: Only accessible from localhost (127.0.0.1)
echo.

cd /d "%~dp0"

REM Check if node_modules exists
if not exist "node_modules" (
    echo 📦 Installing dependencies...
    call npm install
)

REM Start the frontend server
echo 🌐 Starting Vite dev server on 127.0.0.1:5173...
call npm run dev

