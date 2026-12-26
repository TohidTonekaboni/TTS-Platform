import logging
from collections.abc import Callable
from time import perf_counter
from typing import TypeVar
from uuid import uuid4

import requests
from fastapi import APIRouter, HTTPException, Response

from .models import Speech, chatterbox, elevenlabs, gemini, omni_voice, piper_lca
from .models.speech import InvalidAudio
from .repository import ConfigurationError
from .schemas import ChatterboxRequest, ElevenLabsRequest, OmniVoiceRequest, PiperLcaRequest, SpeechRequest

RequestT = TypeVar("RequestT", bound=SpeechRequest | OmniVoiceRequest)

router = APIRouter(prefix="/tts/models", tags=["TTS"])
MP3_RESPONSE = {
    200: {"content": {"audio/mpeg": {"schema": {"type": "string", "format": "binary"}}}}
}


@router.post("/gemeni/", response_class=Response, responses=MP3_RESPONSE)
def gemeni(request: SpeechRequest) -> Response:
    return speech_response(request, gemini.generate_speech, "gemini", "gemeni.mp3")


@router.post("/elevenlabs/", response_class=Response, responses=MP3_RESPONSE)
def elevenlabs_tts(request: ElevenLabsRequest) -> Response:
    return speech_response(request, elevenlabs.generate_speech, "elevenlabs", "elevenlabs.mp3")


@router.post("/chatter-box/", response_class=Response, responses=MP3_RESPONSE)
def chatterbox_tts(request: ChatterboxRequest) -> Response:
    return speech_response(request, chatterbox.generate_speech, "chatterbox", "chatterbox.mp3")


@router.post("/omni-voice/", response_class=Response, responses=MP3_RESPONSE)
def omni_voice_tts(request: OmniVoiceRequest) -> Response:
    return speech_response(request, omni_voice.generate_speech, "omnivoice", "omnivoice.mp3")


@router.post("/piper-lca/", response_class=Response, responses=MP3_RESPONSE)
def piper_lca_tts(request: PiperLcaRequest) -> Response:
    return speech_response(request, piper_lca.generate_speech, "piper_lca", "piper-lca.mp3")


def speech_response(
    request: RequestT, generate_speech: Callable[[RequestT], Speech],
    name: str, filename: str,
) -> Response:
    logger = logging.getLogger(f"tts.{name}")
    start = perf_counter()
    request_id = uuid4().hex
    logger.info("Started request_id=%s characters=%d", request_id, len(request.text))

    def failure(status: int, detail: str, exc: Exception) -> HTTPException:
        upstream = getattr(exc, "response", None)
        logger.error(
            "Failed request_id=%s status=%d error=%s upstream_status=%s elapsed_s=%.3f",
            request_id, status, type(exc).__name__, getattr(upstream, "status_code", "-"),
            perf_counter() - start,
        )
        return HTTPException(status, detail, headers={"X-Request-Id": request_id})

    try:
        speech = generate_speech(request)
    except omni_voice.InvalidInput as exc:
        raise failure(422, str(exc), exc) from exc
    except ConfigurationError as exc:
        raise failure(503, str(exc), exc) from exc
    except requests.Timeout as exc:
        raise failure(504, "OpenRouter timed out.", exc) from exc
    except requests.exceptions.ProxyError as exc:
        raise failure(502, "Proxy connection failed.", exc) from exc
    except requests.RequestException as exc:
        raise failure(502, "OpenRouter speech request failed.", exc) from exc
    except InvalidAudio as exc:
        raise failure(502, "OpenRouter returned invalid audio.", exc) from exc

    except (RuntimeError, ValueError, OSError) as exc:
        if name == "piper_lca":
            raise failure(500, "Local Piper LCA synthesis failed.", exc) from exc
        if name == "omnivoice":
            raise failure(500, "Local OmniVoice synthesis failed.", exc) from exc
        if name == "chatterbox":
            raise failure(500, "Local Chatterbox synthesis failed.", exc) from exc
        raise failure(500, "MP3 encoding failed.", exc) from exc

    elapsed = perf_counter() - start
    logger.info(
        "Completed request_id=%s generation_id=%r elapsed_s=%.3f audio_s=%.2f mp3_bytes=%d",
        request_id, speech.generation_id, elapsed, speech.duration, len(speech.mp3),
    )
    headers = {
        "X-Request-Id": request_id,
        "Content-Disposition": f'attachment; filename="{filename}"',
        "X-Audio-Sample-Rate": str(speech.sample_rate),
        "X-Audio-Duration-Seconds": f"{speech.duration:.2f}",
        "X-Processing-Time-Seconds": f"{elapsed:.2f}",
    }
    if speech.generation_id:
        headers["X-Generation-Id"] = speech.generation_id
    return Response(speech.mp3, media_type="audio/mpeg", headers=headers)
