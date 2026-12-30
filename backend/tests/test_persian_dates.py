import unittest
from unittest.mock import patch

from backend.src.models import gemini
from backend.src.models.persian_dates import normalize_dates
from backend.src.schemas import SpeechRequest


class PersianDates(unittest.TestCase):
    def test_calendar_and_digit_variants(self):
        for date, expected in {
            "۱۴۰۵/۰۲/۰۹": "نهم اردیبهشت هزار و چهارصد و پنج",
            "1405/3/9": "نهم خرداد هزار و چهارصد و پنج",
            "١٤٠٣/١٢/٣٠": "سی‌ام اسفند هزار و چهارصد و سه",
            "۱۳9۹/۶/۳۱": "سی و یکم شهریور هزار و سیصد و نود و نه",
            "1400/01/01": "اول فروردین هزار و چهارصد",
            "1412/7/21": "بیست و یکم مهر هزار و چهارصد و دوازده",
        }.items():
            with self.subTest(date=date):
                self.assertEqual(normalize_dates(date), expected)

    def test_preserve_non_dates(self):
        text = "۳/۱۲  2026/05/09 1404/12/30 1405/7/31 1405/0/1 1405/1/0 1405/1/123 A1405/1/2 1/1405/1/2"
        self.assertEqual(normalize_dates(text), text)

    @patch.object(gemini, "request_speech")
    def test_gemini_request_preserves_context(self, send):
        original = "از ۱۴۰۵/۰۲/۰۹ تا ۱۴۰۵/۰۳/۰۹؟"
        request = SpeechRequest(text=original, voice="Kore")
        gemini.generate_speech(request)
        self.assertEqual(send.call_args.kwargs["text"],
                         "از نهم اردیبهشت هزار و چهارصد و پنج تا نهم خرداد هزار و چهارصد و پنج؟")
        self.assertEqual(request.text, original)
        self.assertEqual(send.call_args.kwargs["voice"], "Kore")
