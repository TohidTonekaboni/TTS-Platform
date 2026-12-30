import unittest
from unittest.mock import patch
from uuid import uuid4

from fastapi import BackgroundTasks
from pydantic import ValidationError

from backend.src import datasets


class DatasetVoiceTests(unittest.TestCase):
    def test_server_controls_voice(self):
        with self.assertRaises(ValidationError):
            datasets.AddSample(text="سلام", request_id=uuid4(), voice="Zephyr")

    @patch.object(datasets, "lookup")
    @patch.object(datasets, "connection")
    @patch.object(datasets.random, "choice")
    def test_assign_once_and_reuse_on_replay(self, choose, connect, lookup):
        voices = ("Zephyr", "Charon", "Achird", "Iapetus", "Sulafat", "Kore")
        self.assertEqual(datasets.DATASET_VOICES, voices)
        db = connect.return_value.__enter__.return_value
        dataset_id = uuid4()
        for voice in voices:
            with self.subTest(voice=voice):
                choose.reset_mock()
                choose.return_value = voice
                body = datasets.AddSample(text="۱۴۰۵/۰۲/۰۹", request_id=uuid4())
                row = {"id": uuid4(), "text": body.text, "voice": voice, "status": "generating"}
                db.execute.return_value.fetchone.side_effect = [None, row, row]
                datasets.add(dataset_id, body, BackgroundTasks())
                self.assertEqual(db.execute.call_args.args[1][-3:],
                                 (body.text, "نهم اردیبهشت هزار و چهارصد و پنج", voice))
                replay = datasets.add(dataset_id, body, BackgroundTasks())
                self.assertEqual(replay["voice"], voice)
                choose.assert_called_once_with(voices)
