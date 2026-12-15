@echo off
cd /d "%~dp0"
set "PORT=3059"
node serve.mjs
pause
