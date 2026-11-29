"""When a standing instruction next comes round.

Date arithmetic looks trivial until February. A bill set for the 31st has no
31st in four months of the year, and the tempting implementations either
throw or silently skip — and a recurring bill that quietly vanishes from the
forecast for a month is discovered by the household when the late fee
arrives, which is the worst possible moment and the hardest to trace back.
"""

from datetime import date

from app.api.routes.household import _next_run


def test_later_this_month_stays_this_month():
    assert _next_run(date(2026, 11, 1), 5) == date(2026, 11, 5)


def test_today_counts_as_due_now_not_next_month():
    """A bill due today is still due today. Rolling it forward would hide
    the one row the household most needs to see."""
    assert _next_run(date(2026, 11, 5), 5) == date(2026, 11, 5)


def test_already_past_rolls_to_next_month():
    assert _next_run(date(2026, 11, 6), 5) == date(2026, 12, 5)


def test_december_rolls_into_the_new_year():
    assert _next_run(date(2026, 12, 20), 5) == date(2027, 1, 5)


def test_the_31st_lands_on_the_last_day_of_a_short_month():
    assert _next_run(date(2026, 4, 15), 31) == date(2026, 4, 30)


def test_the_31st_in_february():
    assert _next_run(date(2026, 2, 15), 31) == date(2026, 2, 28)


def test_the_29th_in_a_leap_february():
    """2028 is a leap year, so the 29th exists and must not be clamped."""
    assert _next_run(date(2028, 2, 1), 29) == date(2028, 2, 29)


def test_the_29th_in_a_non_leap_february():
    assert _next_run(date(2027, 2, 1), 29) == date(2027, 2, 28)


def test_the_first_of_the_month_from_the_end_of_the_previous_one():
    assert _next_run(date(2026, 1, 31), 1) == date(2026, 2, 1)


def test_every_day_of_the_month_resolves_for_every_month():
    """No combination may throw, and every answer must be in the future or
    today — a date in the past would sort to the top of the forecast and
    read as overdue."""
    for month in range(1, 13):
        today = date(2026, month, 15)
        for day in range(1, 32):
            result = _next_run(today, day)
            assert result >= today, (today, day, result)
