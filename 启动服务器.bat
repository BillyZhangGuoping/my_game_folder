@echo off
title Gun Vs Bird Game Server
cd /d "%~dp0"
echo  ================================================
echo   Gun Vs Bird Game Collection - Web Server
echo   Now open your browser and visit:
echo     http://YOUR_PUBLIC_IP:8080
echo  ================================================
python -m http.server 8080
pause