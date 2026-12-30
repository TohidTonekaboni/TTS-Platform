"""Run against a live TTS backend with TTS_TEST_URL=http://127.0.0.1:8000."""
import os
import time
import unittest
from uuid import uuid4

import requests

from backend.src.models.speech import Speech


@unittest.skipUnless(os.getenv("TTS_TEST_URL"), "requires live PostgreSQL, MinIO, Gemini and Piper")
class DatasetIntegration(unittest.TestCase):
    def test_round_trip(self):
        base = os.environ["TTS_TEST_URL"] + "/tts/datasets"
        created = requests.post(base, json={"name": f"Integration {uuid4()}"}, timeout=30)
        created.raise_for_status()
        url = base + "/" + created.json()["id"]
        try:
            def submit(text, token):
                return requests.post(url + "/samples", json={"text": text, "request_id": token}, timeout=30)

            self.assertEqual(submit("   ", str(uuid4())).status_code, 422)
            for text in ("سلام دنیا", "روز خوبی داشته باشید"):
                token = str(uuid4())
                first = submit(text, token)
                self.assertEqual(first.status_code, 202)
                replay = submit(text, token).json()
                self.assertEqual(first.json()["id"], replay["id"])
                self.assertEqual(first.json()["voice"], replay["voice"])
                self.assertEqual(submit("دیگر", token).status_code, 409)
            deadline = time.monotonic() + 330
            while time.monotonic() < deadline:
                rows = requests.get(url, timeout=30).json()["samples"]
                if all(row["status"] != "generating" for row in rows):
                    break
                time.sleep(2)
            self.assertEqual(len(rows), 2)
            for row in rows:
                self.assertEqual(row["model"], "gemini")
                self.assertIn(row["voice"], ("Zephyr", "Charon", "Achird", "Iapetus", "Sulafat", "Kore"))
                self.assertEqual(row["status"], "ready", row)
                audio = requests.get(f"{url}/samples/{row['id']}/audio", timeout=30)
                self.assertEqual(audio.headers["Content-Type"], "audio/mpeg")
                self.assertEqual(len(audio.content), row["size_bytes"])
                self.assertGreater(Speech.from_mp3(audio.content, None).duration, 0)

            runs = os.environ["TTS_TEST_URL"] + "/tts/benchmarks"
            run_id = str(uuid4())
            config = {"dataset_id": created.json()["id"], "engine": "piper-lca", "id": run_id}
            for _ in range(2):
                run = requests.post(runs, json=config, timeout=30)
                self.assertEqual(run.status_code, 202)
                self.assertEqual(run.json()["total"], 2)
            result_url = runs + "/" + run_id
            deadline = time.monotonic() + 90
            while time.monotonic() < deadline:
                results = requests.get(result_url, timeout=30).json()
                if all(item["latency"] for item in results):
                    break
                time.sleep(2)
            self.assertEqual({item["sample_id"] for item in results}, {row["id"] for row in rows})
            self.assertTrue(all(item["latency"] and item["duration"] for item in results))
            sample_url = url + "/samples/" + rows[0]["id"]
            self.assertEqual(requests.delete(sample_url, timeout=30).status_code, 204)
            self.assertEqual(requests.get(sample_url + "/audio", timeout=30).status_code, 404)
            self.assertEqual(requests.get(url, timeout=30).json()["sample_count"], 1)
            self.assertEqual(len(requests.get(result_url, timeout=30).json()), 1)
        finally:
            requests.delete(url, timeout=60).raise_for_status()
        self.assertEqual(requests.get(url, timeout=30).status_code, 404)
        self.assertEqual(requests.get(result_url, timeout=30).status_code, 404)
