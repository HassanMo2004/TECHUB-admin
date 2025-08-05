@echo off
echo.
echo ========================================
echo    TechHub Real-Time Server Starter
echo ========================================
echo.

echo Checking Node.js installation...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed!
    echo Please download and install Node.js from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

echo Node.js found! Installing dependencies...
npm install

if %errorlevel% neq 0 (
    echo ERROR: Failed to install dependencies!
    echo Please check your internet connection and try again.
    echo.
    pause
    exit /b 1
)

echo.
echo Dependencies installed successfully!
echo.
echo Starting real-time server...
echo.
echo ========================================
echo    Server will be available at:
echo    http://localhost:3000
echo    http://localhost:3000/admin.html
echo ========================================
echo.
echo Press Ctrl+C to stop the server
echo.

npm start

pause 