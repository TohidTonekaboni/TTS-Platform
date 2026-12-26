import unittest
from unittest.mock import patch

import numpy as np
from fastapi.testclient import TestClient

from backend.main import app
from backend.src.models import piper_lca


class PiperLcaTests(unittest.TestCase):
    client = TestClient(app)
    path = "/tts/models/piper-lca/"

    @patch.object(piper_lca, "_service")
    @patch.object(piper_lca, "_voice")
    def test_corrected_phonemes_drive_mana(self, load, service):
        voice = load.return_value
        voice.config.sample_rate = 22050
        service.phonemes.return_value = ["s", "a"]
        voice.phonemes_to_ids.return_value = [1, 2]
        voice.phoneme_ids_to_audio.return_value = np.zeros(22050, dtype=np.float32)
        result = self.client.post(self.path, json={"text": " سلام "})
        self.assertEqual(result.status_code, 200)
        service.phonemes.assert_called_once_with("سلام")
        voice.phonemes_to_ids.assert_called_once_with(["s", "a"])
        voice.phoneme_ids_to_audio.assert_called_once_with([1, 2])
        self.assertEqual(result.headers["content-type"], "audio/mpeg")
        self.assertEqual(result.headers["x-audio-sample-rate"], "22050")
        self.assertEqual(result.headers["x-audio-duration-seconds"], "1.00")

    def test_invalid_input(self):
        for body in [{"text": " "}, {"text": "سلام", "voice": "other"}, {"text": "a" * 2001}]:
            self.assertEqual(self.client.post(self.path, json=body).status_code, 422)
