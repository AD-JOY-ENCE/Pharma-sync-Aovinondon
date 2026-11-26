@echo off
REM Maven Wrapper script for Windows (VS Code local execution)
where mvn >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    mvn %*
    exit /b %ERRORLEVEL%
)
echo Maven not found on PATH. Install Maven 3.9+ or run: docker compose up --build
exit /b 1
