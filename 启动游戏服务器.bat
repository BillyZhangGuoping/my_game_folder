@echo off
setlocal enabledelayedexpansion
title Gun VS Bird - Game Hub (LAN Server)
cd /d "%~dp0"

REM --- 检查防火墙是否放行 8080（查询无需管理员）---
netsh advfirewall firewall show rule name="GunVsBird Game Server (TCP 8080)" >nul 2>&1
if not %errorlevel%==0 (
  net session >nul 2>&1
  if !errorlevel! neq 0 (
    echo.
    echo  ================================================
    echo   Windows Firewall is blocking port 8080.
    echo   Run as administrator to open the port.
    echo   Click Yes on the UAC popup if it appears.
    echo  ================================================
    echo.
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    if !errorlevel! neq 0 (
      echo Could not get admin rights.
      echo Please right-click this file and choose
      echo "Run as administrator", then run it again.
      echo.
      pause
    )
    exit /b
  )
  echo Opening Windows Firewall port 8080 ...
  netsh advfirewall firewall delete rule name="GunVsBird Game Server (TCP 8080)" >nul 2>&1
  netsh advfirewall firewall add rule name="GunVsBird Game Server (TCP 8080)" dir=in action=allow protocol=TCP localport=8080 profile=any >nul 2>&1
  echo Firewall rule added OK.
  echo.
)

:start
echo.
echo  ================================================
echo   Gun VS Bird - Game Collection  LAN Server
echo  ================================================
echo.
echo  Connect your iPad to the SAME Wi-Fi, then open
echo  Safari on the iPad and visit one of:
echo.
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
  set "IP=%%a"
  set "IP=!IP: =!"
  if not "!IP:~0,7!"=="169.254" echo      http://!IP!:8080
)
echo.
echo  If it still doesn't open, check that:
echo   - iPad is on the SAME Wi-Fi (not a guest network)
echo   - The router does not enable AP/client isolation
echo  Close this window to stop the server.
echo.
echo  ================================================
echo.
where python >nul 2>&1
if %errorlevel%==0 (
  python -m http.server 8080
) else (
  py -m http.server 8080
)
pause