import re

from ..repository import request_speech
from ..schemas import SpeechRequest
from .persian_amounts import normalize_amounts
from .persian_dates import normalize_dates, number_under_100
from .speech import Speech


PERSIAN_INSTRUCTIONS = (
    "Speak in Iranian Persian (Farsi, fa-IR) with a natural standard Tehran accent. "
    "Read only the supplied text, exactly once. Do not translate, paraphrase or add words. "
    "Preserve conversational forms and pronounce embedded English terms naturally. "
    "Read numbers, dates and currencies using Iranian conventions. "
    "Follow the punctuation and context for pauses, emphasis, questions and emotion."
)


_NUMBER_PAIR = re.compile(r"(?<![\w/])(\d+)/(\d+)(?![\w/])")


# In an RTL branch label, spaces around the slash separate two visual runs.
_BRANCH_CODE = re.compile(
    r"(کد\s+شعبه(?:\s+را)?(?:\s+به[\s‌]+صورت)?\s*[:：]?\s*)"
    r"(\d+)[^\S\n]+/[^\S\n]+(\d+)(?![\w/])"
)


def _read_branch_code(match: re.Match[str]) -> str:
    def read_group(group: str) -> str:
        if len(group) > 2 or int(group[0]) == 0:
            return " ".join(number_under_100(int(digit)) for digit in group)
        return number_under_100(int(group))

    label, right, left = match.groups()
    return f"{label.rstrip()} {read_group(left)} اسلش {read_group(right)}"


_REMAINING = r"(?<!\w)(?:زمان|وقت|مهلت)\s+باقی[\s\u200c]*مانده\s*[:：]?\s*"
_COUNTDOWN = re.compile(rf"({_REMAINING})(\d{{1,2}}):(\d{{2}})(?![\w:])")
_CLOCK = re.compile(
    rf"({_REMAINING})?(?<!\w)(?<!\d:)(\d{{2}}):(\d{{2}}):(\d{{2}})(?![\w:])"
)


def _read_clock(match: re.Match[str]) -> str:
    remaining, hours, minutes, seconds = match.groups()
    if remaining or int(hours) > 23 or int(minutes) > 59 or int(seconds) > 59:
        return match[0]
    return (f"{number_under_100(int(hours))} و {number_under_100(int(minutes))} دقیقه و "
            f"{number_under_100(int(seconds))} ثانیه")


def _read_countdown(match: re.Match[str]) -> str:
    label, minutes, seconds = match.groups()
    minutes, seconds = int(minutes), int(seconds)
    if seconds >= 60:
        return match[0]
    parts = []
    if minutes:
        parts.append(f"{number_under_100(minutes)} دقیقه")
    if seconds or not minutes:
        parts.append(f"{number_under_100(seconds)} ثانیه")
    return label.rstrip() + " " + " و ".join(parts)


def normalize_input(text: str) -> str:
    text = _BRANCH_CODE.sub(_read_branch_code, text)
    text = normalize_amounts(text)
    text = _CLOCK.sub(_read_clock, text)
    text = _COUNTDOWN.sub(_read_countdown, text)
    # Explicitly speak the separator in receipt labels such as ۱/۴.
    return _NUMBER_PAIR.sub(r"\1 اسلش \2", normalize_dates(text))


def generate_speech(request: SpeechRequest) -> Speech:
    return synthesize_normalized(normalize_input(request.text), request.voice)


def synthesize_normalized(text: str, voice: str) -> Speech:
    return request_speech(
        model="google/gemini-3.8-flash-tts",
        provider="google-ai-studio",
        response_format="pcm",
        instructions=PERSIAN_INSTRUCTIONS,
        text=text,
        voice=voice,
    )
