import os
import unittest
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.main import app
from backend.src.models import Speech, omni_voice


class OmniVoiceTests(unittest.TestCase):
    client = TestClient(app)
    path = "/tts/models/omni-voice/"

    def test_defaults(self):
        with patch.object(omni_voice, "generate_speech", return_value=Speech(b"mp3", 1, 24000, None)) as generate:
            response = self.client.post(self.path, json={"text": " سلام "})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["content-type"], "audio/mpeg")
        self.assertEqual(generate.call_args.args[0].model_dump(exclude_none=True), {
            "text": "سلام", "language": "Persian", "num_step": 32, "speed": 1.0,
        })

    def test_invalid_inputs_do_not_start_worker(self):
        with patch.object(omni_voice, "_start") as start:
            for attrs in [{"speed": 0}, {"num_step": -1}, {"ref_text": "hello"},
                          {"ref_audio": "../test.wav"}, {"ref_audio": "a.wav", "instruct": "male"}]:
                with self.subTest(attrs=attrs):
                    response = self.client.post(self.path, json={"text": "سلام", **attrs})
                    self.assertEqual(response.status_code, 422)
            start.assert_not_called()

    def test_missing_reference(self):
        with TemporaryDirectory() as root, patch.dict(os.environ, {"OMNIVOICE_VOICES_DIR": root}):
            response = self.client.post(self.path, json={"text": "سلام", "ref_audio": "missing.wav"})
            self.assertEqual(response.status_code, 422)
