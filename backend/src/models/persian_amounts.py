"""Verbalize currency amounts without rounding or changing the currency."""

import re
from decimal import Decimal

from .persian_dates import number_under_100

_SCALES = ("", "هزار", "میلیون", "میلیارد", "تریلیون")
_HUNDREDS = "صد دویست سیصد چهارصد پانصد ششصد هفتصد هشتصد نهصد".split()
_AMOUNT = re.compile(
    r"(?<![\w/.,٬٫])(?P<number>(?:\d{1,3}(?:[,٬]\d{3}){1,4}|\d{1,15})(?:[٫.]\d{1,9})?)"
    r"(?:[ \t\u00a0\u2009\u200c]*(?P<scale>هزار|میلیون|میلیارد))?"
    r"[ \t\u00a0\u2009\u200c]*(?P<unit>(?:تومان|ریال)ی?)(?!\w)"
)


def _words(value: int) -> str:
    if not value:
        return number_under_100(0)
    groups = []
    for scale in _SCALES:
        value, group = divmod(value, 1000)
        if not group:
            continue
        hundreds, rest = divmod(group, 100)
        parts = []
        if hundreds:
            parts.append(_HUNDREDS[hundreds - 1])
        if rest:
            parts.append(number_under_100(rest))
        groups.append((" و ".join(parts) + " " + scale).strip())
    return " و ".join(reversed(groups))


def _expand(match: re.Match[str]) -> str:
    raw = match["number"].replace(",", "").replace("٬", "").replace("٫", ".")
    power = _SCALES.index(match["scale"] or "")
    number = Decimal(raw)
    value = number * (1000 ** power)
    if value >= 1000 ** len(_SCALES) or value != int(value):
        return match[0]
    if power and number % 1 == Decimal("0.5"):
        prefix = _words(int(number)) + " و " if number >= 1 else ""
        return f"{prefix}نیم {match['scale']} {match['unit']}"
    return _words(int(value)) + " " + match["unit"]


def normalize_amounts(text: str) -> str:
    return _AMOUNT.sub(_expand, text)
