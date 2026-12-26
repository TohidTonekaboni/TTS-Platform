import atexit
import json
import os
import subprocess
import sys
import time
from functools import lru_cache
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Lock

import soundfile as sf

from ..repository import ConfigurationError
from ..schemas import PiperLcaRequest
from .speech import Speech
from .text import split_text

ROOT = Path(__file__).resolve().parents[3]
RESOURCES = ROOT / "piper-lca-resources"
VOICE = RESOURCES / "Mana-Persian-Piper/fa_IR-mana-medium.onnx"
SCRIPT = RESOURCES / "Piper-with-LCA-Phonemizer/src/piper/enhance_phonemizer/correct_phonemes.py"
_lock = Lock()


@lru_cache(maxsize=1)
def _voice():
    if not VOICE.is_file() or not VOICE.with_suffix(".onnx.json").is_file():
        raise ConfigurationError("Missing Mana Persian Piper model or configuration.")
    try:
        from piper_tts import PiperVoice
    except ImportError as exc:
        raise ConfigurationError("Install piper-tts from backend/requirements.txt.") from exc
    return PiperVoice.load(VOICE)


class Phonemizer:
    def __init__(self):
        tokenizer = RESOURCES / "persian-ezafe-albert/quantized"
        if not (tokenizer / "tokenizer.json").exists():
            tokenizer = ROOT / "persian-ezafe-albert/quantized"
        weights = tokenizer / "model_quantized.onnx"
        if not weights.is_file():
            weights = ROOT / "models/persian-ezafe-albert/quantized/model_quantized.onnx"
        dataset = ROOT / "models/HomoRich-G2P-Persian/data/train-01.parquet"
        for path in (SCRIPT, tokenizer / "tokenizer.json", weights, dataset):
            if not path.is_file():
                raise ConfigurationError(f"Missing Piper LCA resource: {path.name}")

        # The notebook service uses fixed g2p_in/g2p_out filenames in its temp directory.
        self.folder = TemporaryDirectory(prefix="piper-lca-")
        self.directory = Path(self.folder.name)
        self.process = subprocess.Popen(
            [sys.executable, "-u", str(SCRIPT)], cwd=SCRIPT.parent,
            env={**os.environ, "TMPDIR": self.folder.name, "EZAFE_MODEL_DIR": str(tokenizer),
                 "EZAFE_ONNX": str(weights), "HOMORICH_PARQUET": str(dataset)},
        )

    def close(self):
        if self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait()
        self.folder.cleanup()

    def phonemes(self, text: str) -> list[str]:
        incoming = self.directory / "g2p_in"
        outgoing = self.directory / "g2p_out"
        deadline = time.monotonic() + 120
        # The server creates both files only after loading its models.
        submitted = False
        while time.monotonic() < deadline:
            if self.process.poll() is not None:
                raise RuntimeError("Piper LCA phonemizer exited")
            if not submitted and incoming.exists() and outgoing.exists():
                pending = self.directory / "pending"
                pending.write_text(json.dumps({"text": text}), encoding="utf-8")
                pending.replace(incoming)
                submitted = True
            if submitted and outgoing.stat().st_size:
                try:
                    result = json.loads(outgoing.read_text(encoding="utf-8"))
                except json.JSONDecodeError:
                    # The server writes the response directly, possibly in multiple writes.
                    continue
                outgoing.write_bytes(b"")
                if not result or not isinstance(result, list):
                    raise RuntimeError("Empty Piper LCA phonemes")
                return result
            time.sleep(0.02)
        raise TimeoutError("Piper LCA phonemizer timed out")


_service: Phonemizer | None = None


@atexit.register
def _stop():
    global _service
    if _service is not None:
        _service.close()
        _service = None


def generate_speech(request: PiperLcaRequest) -> Speech:
    import numpy as np

    global _service
    with _lock:
        voice = _voice()
        if _service is None:
            _service = Phonemizer()
        try:
            # Keep each piece below the Ezafe tokenizer's 128-token limit.
            chunks = []
            for piece in split_text(request.text, limit=120):
                phonemes = _service.phonemes(piece)
                ids = voice.phonemes_to_ids(phonemes)
                chunks.append(voice.phoneme_ids_to_audio(ids))
        except Exception as exc:
            _stop()
            raise RuntimeError("Piper LCA generation failed") from exc

    samples = np.concatenate(chunks)
    samples /= max(float(np.max(np.abs(samples))), 1e-8)
    rate = voice.config.sample_rate
    output = BytesIO()
    sf.write(output, samples, rate, format="MP3")
    return Speech(output.getvalue(), len(samples) / rate, rate, None)
