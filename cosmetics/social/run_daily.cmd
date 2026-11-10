@echo off
rem Daily jobs. Registered as Windows task "BangkokFillersDailyPost" (18:00).
rem 1) review/rating history (adds rows only when a source was re-scraped)
rem 2) today's card-news post -> Telegram
cd /d "%~dp0..\.."
set PYTHONPATH=.
set PYTHONUTF8=1
"C:\Users\yn\AppData\Local\Programs\Python\Python312\python.exe" cosmetics\review_snapshot.py >> cosmetics\social\daily.log 2>&1
"C:\Users\yn\AppData\Local\Programs\Python\Python312\python.exe" cosmetics\social\daily.py >> cosmetics\social\daily.log 2>&1
