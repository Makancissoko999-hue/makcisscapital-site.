@echo off
chcp 65001 >nul
title Agents MAKCISS CAPITAL
cd /d "%~dp0.."
where py >nul 2>nul && (py -3 agents\lancer.py %*) || (python agents\lancer.py %*)
pause
