import sys

from flask import Flask, render_template, request, redirect, url_for, flash, session

import auth
import auth_config
import tracker

app = Flask(__name__)
app.secret_key = auth_config.SECRET_KEY

PAGES_WITHOUT_LOGIN = {"login", "static"}


@app.before_request
def require_login():
    """Send the user to the login page if they haven't signed in yet."""
    if not session.get("logged_in") and request.endpoint not in PAGES_WITHOUT_LOGIN:
        return redirect(url_for("login"))


@app.route("/login", methods=["GET", "POST"])
def login():
    """Show the login form and check the username and password that are submitted."""
    if request.method == "POST":
        username = request.form.get("username", "").strip()
        password = request.form.get("password", "")
        correct_username = username == auth_config.USERNAME
        correct_password = auth.verify_password(password, auth_config.PASSWORD_SALT, auth_config.PASSWORD_HASH)
        if correct_username and correct_password:
            session["logged_in"] = True
            return redirect(url_for("index"))
        flash("Incorrect username or password.")
    return render_template("login.html")


@app.route("/logout")
def logout():
    """Log the user out and send them back to the login page."""
    session.pop("logged_in", None)
    return redirect(url_for("login"))


@app.route("/")
def index():
    expenses = tracker.load_expenses()
    total = tracker.calculate_total(expenses)
    breakdown = tracker.calculate_category_breakdown(expenses)

    month = tracker.parse_month(request.args.get("month", "")) or tracker.current_month()
    month_expenses, month_skipped = tracker.filter_by_month(expenses, month)
    month_total = tracker.calculate_total(month_expenses)
    month_breakdown = tracker.calculate_category_breakdown(month_expenses)
    month_slices = tracker.build_pie_slices(month_breakdown, month_total)

    return render_template(
        "index.html",
        expenses=expenses,
        total=total,
        breakdown=breakdown,
        username=auth_config.USERNAME,
        today=tracker.today_iso(),
        month=month,
        month_expenses=month_expenses,
        month_skipped=month_skipped,
        month_total=month_total,
        month_slices=month_slices,
    )


@app.route("/add", methods=["POST"])
def add():
    item = request.form.get("item", "").strip()
    category = request.form.get("category", "").strip().lower()
    amount_text = request.form.get("amount", "")

    if not item:
        flash("Please enter what you bought.")
        return redirect(url_for("index"))
    if not category:
        flash("Please enter a category.")
        return redirect(url_for("index"))

    amount, error = tracker.parse_amount(amount_text)
    if error:
        flash(error)
        return redirect(url_for("index"))

    expense_date = tracker.parse_date(request.form.get("date", "")) or tracker.today_iso()

    tracker.insert_expense(tracker.create_expense(item, category, amount, expense_date))
    return redirect(url_for("index"))


@app.route("/delete/<int:expense_id>", methods=["POST"])
def delete(expense_id):
    """Delete one expense by its id, then respond for either the swipe/button JavaScript or a plain form post."""
    tracker.delete_expense_row(expense_id)
    if request.headers.get("Accept") == "application/json":
        return {"status": "ok"}
    return redirect(url_for("index"))


if __name__ == "__main__":
    if "phone" in sys.argv:
        # Visible to other devices on the same Wi-Fi. Debug must stay off here.
        app.run(host="0.0.0.0", port=5000, debug=False)
    else:
        app.run(debug=True)
