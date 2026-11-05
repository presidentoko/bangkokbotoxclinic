@echo off
rem Daily card-news post -> Telegram. Registered as Windows task "BangkokFillersDailyPost".
cd /d "%~dp0..\.."
set PYTHONPATH=.
set PYTHONUTF8=1
"C:\Users\yn\AppData\Local\Programs\Python\Python312\python.exe" cosmetics\social\daily.py >> cosmetics\social\daily.log 2>&1
