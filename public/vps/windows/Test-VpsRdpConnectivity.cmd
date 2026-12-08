@echo off
setlocal
title Varban VPS - RDP Connectivity Check
rem Prompt interactively so user input is never expanded into executable CMD syntax.
set /p "VARBAN_SERVER=Enter your VPS hostname or IP address: "
if not defined VARBAN_SERVER (
  echo A server hostname or IP address is required.
  pause
  exit /b 2
)
set /p "VARBAN_PORT=Enter the provider-assigned RDP port [3389]: "
if not defined VARBAN_PORT set "VARBAN_PORT=3389"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0Test-VpsRdpConnectivity.ps1"
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" echo Connectivity check returned exit code %RESULT%.
pause
exit /b %RESULT%
