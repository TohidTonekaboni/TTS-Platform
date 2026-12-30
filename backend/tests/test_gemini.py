import unittest
from unittest.mock import patch

from backend.src.models import elevenlabs, gemini
from backend.src.schemas import SpeechRequest


@patch.dict("os.environ", {"OPENROUTER_API_KEY": "test"})
@patch("backend.src.repository.requests.Session")
class SpeechInstructionTests(unittest.TestCase):
    def test_persian_instructions_separate_from_input(self, session):
        post = session.return_value.__enter__.return_value.post
        post.return_value.headers = {}
        request = SpeechRequest(text="فقط قسط اول؟", voice="Kore")
        with patch.object(gemini.Speech, "from_pcm"):
            gemini.generate_speech(request)
        payload = post.call_args.kwargs["json"]
        self.assertIn("fa-IR", payload["instructions"])
        self.assertEqual(payload["input"], request.text)
        self.assertEqual(payload["voice"], "Kore")

    def test_receipt_slash_and_jalali_date(self, session):
        post = session.return_value.__enter__.return_value.post
        post.return_value.headers = {}
        request = SpeechRequest(text="روی رسید «۱/۴» و در پیامک ۱۴۰۵/۰۴/۰۱ آمده بود.")
        with patch.object(gemini.Speech, "from_pcm"):
            gemini.generate_speech(request)
        self.assertEqual(post.call_args.kwargs["json"]["input"],
                         "روی رسید «۱ اسلش ۴» و در پیامک اول تیر هزار و چهارصد و پنج آمده بود.")
        self.assertEqual(gemini.normalize_input("1/4 ٣/۱۲ S/N 2026/05/09"),
                         "1 اسلش 4 ٣ اسلش ۱۲ S/N 2026/05/09")

    def test_other_provider_unchanged(self, session):
        post = session.return_value.__enter__.return_value.post
        post.return_value.headers = {}
        with patch.object(elevenlabs.Speech, "from_mp3"):
            elevenlabs.generate_speech(SpeechRequest(text="Hello", voice="george"))
        self.assertNotIn("instructions", post.call_args.kwargs["json"])


class CountdownTests(unittest.TestCase):
    def test_remaining_time(self):
        for text, expected in [
            ("در پیامک نوشته شده «زمان باقی‌مانده: ۰۱:۰9».",
             "در پیامک نوشته شده «زمان باقی‌مانده: یک دقیقه و نه ثانیه»."),
            ("زمان باقی مانده: 00:45", "زمان باقی مانده: چهل و پنج ثانیه"),
            ("وقت باقیمانده: ٢١:٠٠", "وقت باقیمانده: بیست و یک دقیقه"),
            ("مهلت باقی‌مانده: ۰۰:۰۰", "مهلت باقی‌مانده: صفر ثانیه"),
        ]:
            self.assertEqual(gemini.normalize_input(text), expected)

    def test_other_times_unchanged(self):
        for text in ("ساعت ۰۱:۰۹", "زمان باقی‌مانده: 01:09:10", "زمان باقی مانده: 01:60"):
            self.assertEqual(gemini.normalize_input(text), text)


class BranchCodeTests(unittest.TestCase):
    def test_read_spaced_branch_code_in_visual_order(self):
        self.assertEqual(
            gemini.normalize_input("وقتی کد شعبه را به صورت ۰۰۷ / ۱۲ وارد می‌کنم،"),
            "وقتی کد شعبه را به صورت دوازده اسلش صفر صفر هفت وارد می‌کنم،",
        )
        self.assertEqual(gemini.normalize_input("کد شعبه: ۰۰7 / 12"),
                         "کد شعبه: دوازده اسلش صفر صفر هفت")
        self.assertEqual(gemini.normalize_input("قسط ۱/۴"), "قسط ۱ اسلش ۴")


class ClockTests(unittest.TestCase):
    def test_receipt_times(self):
        self.assertEqual(
            gemini.normalize_input("«زمان خرید: ۲۳:۵۹:۵۸» و «زمان پاسخ: 00:00:۰۲»"),
            "«زمان خرید: بیست و سه و پنجاه و نه دقیقه و پنجاه و هشت ثانیه» و "
            "«زمان پاسخ: صفر و صفر دقیقه و دو ثانیه»",
        )
        self.assertEqual(gemini.normalize_input("٠٨:۰۵:00"), "هشت و پنج دقیقه و صفر ثانیه")

    def test_invalid_times(self):
        for text in ("24:00:00", "12:60:00", "12:00:60", "01:02:03:04"):
            self.assertEqual(gemini.normalize_input(text), text)
