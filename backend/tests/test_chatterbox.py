import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.main import app
from backend.src.models import Speech, chatterbox
from backend.src.repository import ConfigurationError


class ChatterboxTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.path = "/tts/models/chatter-box/"

    def test_voice_and_response(self):
        audio = Speech(b"mp3", 1.5, 24000, None)
        with patch.object(chatterbox, "generate_speech", return_value=audio) as generate:
            for body, voice in [({}, "female"), ({"voice": "male"}, "male")]:
                response = self.client.post(self.path, json={"text": " سلام ", **body})
                request = generate.call_args.args[0]
                self.assertEqual((request.text, request.voice), ("سلام", voice))
                self.assertEqual(response.content, audio.mp3)
                self.assertEqual(response.headers["content-type"], "audio/mpeg")
                self.assertEqual(response.headers["x-audio-sample-rate"], "24000")

    def test_voice_is_not_a_file_path(self):
        response = self.client.post(self.path, json={"text": "سلام", "voice": "../other"})
        self.assertEqual(response.status_code, 422)

    def test_missing_checkpoint(self):
        with patch.object(chatterbox, "_load", side_effect=ConfigurationError("Missing weights")):
            response = self.client.post(self.path, json={"text": "سلام"})
        self.assertEqual(response.status_code, 503)

    def test_split_preserves_persian_words(self):
        text = "سلام، وقتتون بخیر. چطور می‌تونم کمکتون کنم؟ " * 12
        pieces = list(chatterbox.split_text(text))
        self.assertTrue(all(0 < len(piece) <= 160 for piece in pieces))
        self.assertEqual(" ".join(pieces), text.strip())
