import os
import tempfile
import unittest

import tracker


class CalculationTests(unittest.TestCase):
    """Tests for the plain calculation functions (no database involved)."""

    def setUp(self):
        """Build a small sample list of expenses to calculate on."""
        self.expenses = [
            {"item": "Coffee", "category": "food", "amount": 3.0, "date": "2026-01-05"},
            {"item": "Bus ticket", "category": "transport", "amount": 2.5, "date": "2026-01-10"},
            {"item": "Lunch", "category": "food", "amount": 7.5, "date": "2026-02-01"},
        ]

    def test_calculate_total(self):
        """The total should add up every expense's amount."""
        self.assertEqual(tracker.calculate_total(self.expenses), 13.0)

    def test_calculate_total_empty(self):
        """An empty list should total to 0."""
        self.assertEqual(tracker.calculate_total([]), 0)

    def test_calculate_category_total(self):
        """Only amounts in the matching category should be added."""
        self.assertEqual(tracker.calculate_category_total(self.expenses, "food"), 10.5)

    def test_calculate_category_total_no_match(self):
        """A category with no expenses should total to 0."""
        self.assertEqual(tracker.calculate_category_total(self.expenses, "rent"), 0)

    def test_calculate_category_breakdown(self):
        """Each category should get its own total."""
        breakdown = tracker.calculate_category_breakdown(self.expenses)
        self.assertEqual(breakdown, {"food": 10.5, "transport": 2.5})

    def test_filter_by_month(self):
        """Only expenses dated in the given month should match."""
        matches, skipped = tracker.filter_by_month(self.expenses, "2026-01")
        self.assertEqual(len(matches), 2)
        self.assertEqual(skipped, 0)

    def test_filter_by_month_counts_missing_dates(self):
        """Expenses with no date should be skipped and counted."""
        expenses = self.expenses + [{"item": "Mystery", "category": "other", "amount": 1.0}]
        matches, skipped = tracker.filter_by_month(expenses, "2026-01")
        self.assertEqual(len(matches), 2)
        self.assertEqual(skipped, 1)

    def test_build_pie_slices(self):
        """Slices should cover 0-100% between them, in proportion to each category's total."""
        breakdown = tracker.calculate_category_breakdown(self.expenses)
        total = tracker.calculate_total(self.expenses)
        slices = tracker.build_pie_slices(breakdown, total)

        self.assertEqual(len(slices), 2)
        self.assertEqual(slices[0]["start"], 0)
        self.assertAlmostEqual(slices[-1]["end"], 100)
        for first, second in zip(slices, slices[1:]):
            self.assertAlmostEqual(first["end"], second["start"])

    def test_build_pie_slices_empty(self):
        """An empty breakdown should produce no slices."""
        self.assertEqual(tracker.build_pie_slices({}, 0), [])


class ParsingTests(unittest.TestCase):
    """Tests for the input-validation functions."""

    def test_parse_amount_valid(self):
        """A plain number should parse with no error."""
        amount, error = tracker.parse_amount("4.50")
        self.assertEqual(amount, 4.50)
        self.assertIsNone(error)

    def test_parse_amount_negative(self):
        """A negative number should be rejected."""
        amount, error = tracker.parse_amount("-1")
        self.assertIsNone(amount)
        self.assertIsNotNone(error)

    def test_parse_amount_not_a_number(self):
        """Text that isn't a number should be rejected."""
        amount, error = tracker.parse_amount("abc")
        self.assertIsNone(amount)
        self.assertIsNotNone(error)

    def test_parse_month_valid(self):
        """A well-formed YYYY-MM should be accepted as-is."""
        self.assertEqual(tracker.parse_month("2026-11"), "2026-11")

    def test_parse_month_invalid_format(self):
        """Text that isn't YYYY-MM should be rejected."""
        self.assertIsNone(tracker.parse_month("November"))

    def test_parse_month_invalid_month_number(self):
        """A month number outside 1-12 should be rejected."""
        self.assertIsNone(tracker.parse_month("2026-13"))

    def test_parse_date_valid(self):
        """A well-formed YYYY-MM-DD should be accepted as-is."""
        self.assertEqual(tracker.parse_date("2026-11-05"), "2026-11-05")

    def test_parse_date_invalid(self):
        """Text that isn't a real date should be rejected."""
        self.assertIsNone(tracker.parse_date("not-a-date"))

    def test_create_expense_with_explicit_date(self):
        """A given date should be used instead of today's."""
        expense = tracker.create_expense("Coffee", "food", 3.0, "2026-01-01")
        self.assertEqual(expense["date"], "2026-01-01")

    def test_create_expense_defaults_to_today(self):
        """With no date given, today's date should be used."""
        expense = tracker.create_expense("Coffee", "food", 3.0)
        self.assertEqual(expense["date"], tracker.today_iso())

    def test_parse_delete_number_valid(self):
        """A number within range should be accepted."""
        number, error = tracker.parse_delete_number("2", 3)
        self.assertEqual(number, 2)
        self.assertIsNone(error)

    def test_parse_delete_number_out_of_range(self):
        """A number outside the list's range should be rejected."""
        number, error = tracker.parse_delete_number("5", 3)
        self.assertIsNone(number)
        self.assertIsNotNone(error)

    def test_parse_delete_number_not_a_number(self):
        """Text that isn't a whole number should be rejected."""
        number, error = tracker.parse_delete_number("two", 3)
        self.assertIsNone(number)
        self.assertIsNotNone(error)


class DatabaseTests(unittest.TestCase):
    """Tests for the functions that read and write expenses.db.

    These point tracker.DB_FILENAME at a temporary file for the
    duration of each test, so the real expenses.db is never touched.
    """

    def setUp(self):
        """Point tracker at a fresh, temporary database file."""
        self.original_db_filename = tracker.DB_FILENAME
        temp_file = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        temp_file.close()
        tracker.DB_FILENAME = temp_file.name
        tracker.init_db()

    def tearDown(self):
        """Delete the temporary database and restore the real filename."""
        os.remove(tracker.DB_FILENAME)
        tracker.DB_FILENAME = self.original_db_filename

    def test_insert_and_load(self):
        """An inserted expense should come back from load_expenses with an id."""
        new_id = tracker.insert_expense({"item": "Coffee", "category": "food", "amount": 3.0, "date": "2026-01-05"})
        expenses = tracker.load_expenses()
        self.assertEqual(len(expenses), 1)
        self.assertEqual(expenses[0]["id"], new_id)
        self.assertEqual(expenses[0]["item"], "Coffee")

    def test_delete_row(self):
        """Deleting an expense by id should remove only that row."""
        first_id = tracker.insert_expense({"item": "Coffee", "category": "food", "amount": 3.0, "date": "2026-01-05"})
        second_id = tracker.insert_expense({"item": "Lunch", "category": "food", "amount": 7.5, "date": "2026-01-06"})

        tracker.delete_expense_row(first_id)

        expenses = tracker.load_expenses()
        self.assertEqual(len(expenses), 1)
        self.assertEqual(expenses[0]["id"], second_id)

    def test_remove_expense_at(self):
        """remove_expense_at should delete the expense at that position."""
        tracker.insert_expense({"item": "Coffee", "category": "food", "amount": 3.0, "date": "2026-01-05"})
        tracker.insert_expense({"item": "Lunch", "category": "food", "amount": 7.5, "date": "2026-01-06"})
        expenses = tracker.load_expenses()

        removed = tracker.remove_expense_at(expenses, 1)

        self.assertEqual(removed["item"], "Coffee")
        remaining = tracker.load_expenses()
        self.assertEqual(len(remaining), 1)
        self.assertEqual(remaining[0]["item"], "Lunch")


if __name__ == "__main__":
    unittest.main()
