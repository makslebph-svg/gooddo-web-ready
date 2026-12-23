@echo off
cd /d "%~dp0"
set "PORT=3060"
node serve.mjs
pause
