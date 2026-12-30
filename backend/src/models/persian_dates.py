"""Expand contemporary Solar Hijri dates for Iranian Persian speech."""

import re

_DATE = re.compile(r"(?<![\w/])(\d{4})/(\d{1,2})/(\d{1,2})(?![\w/])")
_MONTHS = "فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند".split()
_DAYS = (
    "اول", "دوم", "سوم", "چهارم", "پنجم", "ششم", "هفتم", "هشتم", "نهم", "دهم",
    "یازدهم", "دوازدهم", "سیزدهم", "چهاردهم", "پانزدهم", "شانزدهم", "هفدهم",
    "هجدهم", "نوزدهم", "بیستم", "بیست و یکم", "بیست و دوم", "بیست و سوم",
    "بیست و چهارم", "بیست و پنجم", "بیست و ششم", "بیست و هفتم", "بیست و هشتم",
    "بیست و نهم", "سی‌ام", "سی و یکم",
)
_SMALL = "صفر یک دو سه چهار پنج شش هفت هشت نه ده یازده دوازده سیزده چهارده پانزده شانزده هفده هجده نوزده".split()
_TENS = "بیست سی چهل پنجاه شصت هفتاد هشتاد نود".split()


def number_under_100(value: int) -> str:
    if value < 20:
        return _SMALL[value]
    tens, units = divmod(value, 10)
    return _TENS[tens - 2] + (" و " + _SMALL[units] if units else "")


def _year_words(year: int) -> str:
    words = ["هزار", "سیصد" if year < 1400 else "چهارصد"]
    rest = year % 100
    if rest:
        words.append(number_under_100(rest))
    return " و ".join(words)


def _expand(match: re.Match[str]) -> str:
    year, month, day = map(int, match.groups())
    if not (1300 <= year <= 1499 and 1 <= month <= 12):
        return match[0]
    # The 33-year cycle matches the Persian calendar in this bounded range.
    leap = year % 33 in {1, 5, 9, 13, 17, 22, 26, 30}
    lengths = (31,) * 6 + (30,) * 5 + (30 if leap else 29,)
    if not 1 <= day <= lengths[month - 1]:
        return match[0]
    return f"{_DAYS[day - 1]} {_MONTHS[month - 1]} {_year_words(year)}"


def normalize_dates(text: str) -> str:
    return _DATE.sub(_expand, text)
