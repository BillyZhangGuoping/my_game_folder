@echo off
title Gun Vs Bird Game Server
cd /d "%~dp0"

REM ----- Auto-find Python (supports Anaconda/Miniconda base env) -----
set "PY="
where python >nul 2>&1
if %errorlevel%==0 set "PY=python"

if not defined PY if exist "%USERPROFILE%\anaconda3\python.exe" set "PY=%USERPROFILE%\anaconda3\python.exe"
if not defined PY if exist "%USERPROFILE%\miniconda3\python.exe" set "PY=%USERPROFILE%\miniconda3\python.exe"
if not defined PY if exist "C:\ProgramData\anaconda3\python.exe" set "PY=C:\ProgramData\anaconda3\python.exe"
if not defined PY if exist "C:\ProgramData\miniconda3\python.exe" set "PY=C:\ProgramData\miniconda3\python.exe"
if not defined PY if exist "C:\anaconda3\python.exe" set "PY=C:\anaconda3\python.exe"
if not defined PY if exist "C:\miniconda3\python.exe" set "PY=C:\miniconda3\python.exe"
if not defined PY if exist "D:\anaconda3\python.exe" set "PY=D:\anaconda3\python.exe"
if not defined PY if exist "D:\miniconda3\python.exe" set "PY=D:\miniconda3\python.exe"

echo  ================================================
echo   Gun Vs Bird Game Collection - Web Server
echo   Now open your browser and visit:
echo     http://YOUR_PUBLIC_IP:8080
echo  ================================================

if not defined PY goto :nopython

echo.
echo  Using Python: %PY%
echo  Close this window to stop the server.
echo.
"%PY%" -m http.server 8080
pause
exit /b

:nopython
echo.
echo  [ERROR] Python not found!
echo  Please install Python from https://www.python.org/downloads/
echo  Or tell me your Anaconda/Miniconda install path to add it here.
echo.
pause