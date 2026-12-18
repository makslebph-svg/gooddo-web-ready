@echo off
cd /d "%~dp0"
set "PORT=3058"
node serve.mjs
pause
