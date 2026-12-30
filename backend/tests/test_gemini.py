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

    def test_other_provider_unchanged(self, session):
        post = session.return_value.__enter__.return_value.post
        post.return_value.headers = {}
        with patch.object(elevenlabs.Speech, "from_mp3"):
            elevenlabs.generate_speech(SpeechRequest(text="Hello", voice="george"))
        self.assertNotIn("instructions", post.call_args.kwargs["json"])
