@echo off
rem ThailandPetHub card news -> Telegram, three times a day.
rem Usage: run_social_daily.cmd morning|noon|evening
rem Windows tasks: ThailandPetHubPost-morning (08:30), -noon (12:00), -evening (19:30)
cd /d "%~dp0..\.."
set PYTHONPATH=.
set PYTHONUTF8=1
set SLOT=%1
if "%SLOT%"=="" set SLOT=morning
"C:\Users\yn\AppData\Local\Programs\Python\Python312\python.exe" web-petbkk\scripts\social_daily.py --slot=%SLOT% >> web-petbkk\scripts\social_daily.log 2>&1
