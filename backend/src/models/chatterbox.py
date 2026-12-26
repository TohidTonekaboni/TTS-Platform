import gc
import logging
import os
import re
import textwrap
from contextlib import ExitStack, contextmanager
from functools import lru_cache
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Lock
from unittest.mock import patch

import soundfile as sf

from ..repository import ConfigurationError
from ..schemas import ChatterboxRequest
from .speech import Speech

logger = logging.getLogger("tts.chatterbox")
_lock = Lock()
BASE_FILES = ("ve.pt", "s3gen.pt", "conds.pt", "grapheme_mtl_merged_expanded_v1.json")


@lru_cache(maxsize=1)
def _load():
    root = Path(os.getenv("CHATTERBOX_MODELS_DIR") or Path(__file__).resolve().parents[3] / "models").resolve()
    base = root / "chatterbox-base"
    candidates = [root / "chatterbox-farsi", root / "chatterbox_farsi", Path("/models/chatterbox-farsi")]
    checkpoint = next((p for p in candidates if (p / "t3_fa.safetensors").is_file()), None)
    if not checkpoint or not all((base / name).is_file() for name in BASE_FILES):
        raise ConfigurationError("Missing Chatterbox base files or Farsi weights. Check CHATTERBOX_MODELS_DIR.")
    try:
        import torch
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    except ImportError as exc:
        raise ConfigurationError("Install the Chatterbox dependencies from backend/requirements.txt.") from exc

    device = os.getenv("CHATTERBOX_DEVICE", "auto").lower()
    if device == "auto":
        device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
    if device not in {"cpu", "cuda", "mps"}:
        raise ConfigurationError("CHATTERBOX_DEVICE must be auto, cuda, mps or cpu.")
    logger.info("Loading local Farsi model device=%s", device)
    with TemporaryDirectory() as folder:
        bundle = Path(folder)
        for name in BASE_FILES:
            (bundle / name).symlink_to(base / name)
        (bundle / "t3_mtl23ls_v2.safetensors").symlink_to(checkpoint / "t3_fa.safetensors")
        # Farsi uses the Arabic token and needs no Chinese dictionary download.
        with patch("chatterbox.models.tokenizers.tokenizer.ChineseCangjieConverter", return_value=None):
            model = ChatterboxMultilingualTTS.from_local(bundle, device)
    return torch, model, device, checkpoint / "voices"


def split_text(text, limit=160):
    current = ""
    for sentence in re.split(r"(?<=[.!?؟])\s+", text.strip()):
        for part in textwrap.wrap(sentence, width=limit, break_on_hyphens=False):
            if current and len(current) + 1 + len(part) > limit:
                yield current
                current = ""
            current = (current + " " + part).strip()
    if current:
        yield current


@contextmanager
def _temporary_hooks(model):
    # Chatterbox 0.1.7 adds alignment hooks on every call. Preserve pre-existing hooks.
    with ExitStack() as stack:
        def track(register):
            def register_hook(*args, **kwargs):
                handle = register(*args, **kwargs)
                stack.callback(handle.remove)
                return handle
            return register_hook

        for layer in model.t3.tfmr.layers:
            attention = layer.self_attn
            stack.enter_context(patch.object(
                attention, "register_forward_hook", track(attention.register_forward_hook)
            ))
        yield


def _generate(torch, model, device, piece):
    for _ in range(3):
        try:
            with _temporary_hooks(model), torch.inference_mode():
                wav = model.generate(piece, language_id="ar").cpu()
        finally:
            if device == "mps":
                gc.collect()
                torch.mps.empty_cache()
        if wav.shape[-1] / model.sr >= len(piece) / 40:
            break
    return wav


def generate_speech(request: ChatterboxRequest) -> Speech:
    # Voice conditioning and attention hooks are mutable state on the shared model.
    with _lock:
        torch, model, device, voices = _load()
        reference = voices / f"{request.voice}.wav"
        if not reference.is_file():
            raise ConfigurationError("Missing Chatterbox reference voice.")
        model.prepare_conditionals(str(reference))
        pieces = []
        for piece in split_text(request.text):
            if pieces:
                pieces.append(torch.zeros(1, int(0.25 * model.sr)))
            pieces.append(_generate(torch, model, device, piece))
        samples = torch.cat(pieces, dim=-1).flatten().numpy()
    output = BytesIO()
    sf.write(output, samples, model.sr, format="MP3")
    return Speech(output.getvalue(), len(samples) / model.sr, model.sr, None)
