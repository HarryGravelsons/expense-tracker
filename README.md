# Expense Tracker

An expense tracker built in Python, with both a command-line app and a
small web app. Both share the same SQLite database (`expenses.db`), so
you can use either one and see the other stay up to date.

## What it does
- Add expenses with a name, category and amount
- Delete expenses
- Saves data to a SQLite database so it's remembered between sessions
- Shows totals, a spending report by category, and a report for one month
- Rejects blank or invalid input

## How to run it

### Command-line app
1. Install Python 3
2. Download or clone this project
3. In Terminal, run: `python3 tracker.py`

### Web app
1. Install Python 3 and the packages in `requirements.txt` (`pip install -r requirements.txt`)
2. In Terminal, run: `python3 app.py`
3. Open the address it prints (usually `http://127.0.0.1:5000`) in a browser

## What I learned
- How to use an input
- How to write functions and call them back
- How to use a while True loop
- How to use GitHub
- How to store data in a SQLite database instead of a file
- How to build a small web app with Flask
