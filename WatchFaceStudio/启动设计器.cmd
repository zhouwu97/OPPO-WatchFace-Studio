@echo off
cd /d "%~dp0backend"
python server.py %*
if errorlevel 1 pause
