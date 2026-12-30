from ..repository import request_speech
from ..schemas import SpeechRequest
from .speech import Speech


PERSIAN_INSTRUCTIONS = (
    "Speak in Iranian Persian (Farsi, fa-IR) with a natural standard Tehran accent. "
    "Read only the supplied text, exactly once. Do not translate, paraphrase or add words. "
    "Preserve conversational forms and pronounce embedded English terms naturally. "
    "Read numbers, dates and currencies using Iranian conventions. "
    "Follow the punctuation and context for pauses, emphasis, questions and emotion."
)


def generate_speech(request: SpeechRequest) -> Speech:
    return request_speech(
        model="google/gemini-3.8-flash-tts",
        provider="google-ai-studio",
        response_format="pcm",
        instructions=PERSIAN_INSTRUCTIONS,
        text=request.text,
        voice=request.voice,
    )
