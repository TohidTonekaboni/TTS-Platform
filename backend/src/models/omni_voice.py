import atexit
import json
import os
import subprocess
from select import select
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Lock

from ..repository import ConfigurationError
from ..schemas import OmniVoiceRequest
from .speech import Speech

ROOT = Path(__file__).resolve().parents[3]
_lock = Lock()
_worker = None


class InvalidInput(ValueError):
    pass


@atexit.register
def _stop():
    global _worker
    if _worker is not None:
        _worker.stdin.close()
        try:
            _worker.wait(timeout=5)
        except subprocess.TimeoutExpired:
            _worker.kill()
            _worker.wait()
        _worker.stdout.close()
        _worker = None


def _start():
    global _worker
    if _worker is None or _worker.poll() is not None:
        _stop()
        python = os.getenv("OMNIVOICE_PYTHON") or ROOT / "models/OmniVoice/.venv/bin/python"
        if not Path(python).is_file():
            raise ConfigurationError("Set OMNIVOICE_PYTHON to the separate OmniVoice environment's Python.")
        _worker = subprocess.Popen(
            [python, "-I", Path(__file__).with_name("omni_worker.py")],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8",
        )
    return _worker


def generate_speech(request: OmniVoiceRequest) -> Speech:
    kwargs = request.model_dump(exclude_none=True)
    if request.ref_audio:
        root = Path(os.getenv("OMNIVOICE_VOICES_DIR") or ROOT / "models/omnivoice-voices").resolve()
        reference = (root / request.ref_audio).resolve()
        if reference.parent != root or not reference.is_file():
            raise InvalidInput("Reference audio not found in the OmniVoice voices directory.")
        kwargs["ref_audio"] = str(reference)

    # Serialize requests to a single warm model in its own Transformers environment.
    with _lock, TemporaryDirectory() as folder:
        output = Path(folder) / "speech.pcm"
        worker = _start()
        worker.stdin.write(json.dumps({"kwargs": kwargs, "output": str(output)}) + "\n")
        worker.stdin.flush()
        if not select([worker.stdout], [], [], 600)[0]:
            _stop()
            raise RuntimeError("OmniVoice generation timed out")
        status = worker.stdout.readline().strip()
        if status == "invalid":
            raise InvalidInput("Check the OmniVoice language, instructions and reference audio.")
        if status == "unavailable":
            raise ConfigurationError("OmniVoice could not load. Check its environment, model and MPS access.")
        if status != "ok":
            _stop()
            raise RuntimeError("OmniVoice worker failed")
        return Speech.from_pcm(output.read_bytes(), None)
