from ..repository import request_speech
from ..schemas import SpeechRequest
from .speech import Speech


def generate_speech(request: SpeechRequest) -> Speech:
    return request_speech(
        model="google/gemini-3.8-flash-tts",
        provider="google-ai-studio",
        response_format="pcm",
        text=request.text,
        voice=request.voice,
    )
