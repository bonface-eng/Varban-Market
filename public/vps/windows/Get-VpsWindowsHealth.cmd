@echo off
setlocal
title Varban VPS - Windows Health Report
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0Get-VpsWindowsHealth.ps1" %*
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" echo Health report returned exit code %RESULT%.
pause
exit /b %RESULT%
