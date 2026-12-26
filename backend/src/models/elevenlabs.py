from ..repository import request_speech
from ..schemas import SpeechRequest
from .speech import Speech


def generate_speech(request: SpeechRequest) -> Speech:
    return request_speech(
        model="elevenlabs/eleven-v4",
        provider="elevenlabs",
        response_format="mp3",
        text=request.text,
        voice=request.voice,
    )
