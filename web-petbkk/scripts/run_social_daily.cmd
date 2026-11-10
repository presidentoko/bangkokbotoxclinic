@echo off
rem ThailandPetHub card news -> Telegram. Intended for Windows task "ThailandPetHubDailyPost" (18:30).
cd /d "%~dp0..\.."
set PYTHONPATH=.
set PYTHONUTF8=1
"C:\Users\yn\AppData\Local\Programs\Python\Python312\python.exe" web-petbkk\scripts\social_daily.py >> web-petbkk\scripts\social_daily.log 2>&1
