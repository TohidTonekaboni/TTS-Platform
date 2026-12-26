from dataclasses import dataclass
from io import BytesIO

import soundfile as sf
from mutagen import MutagenError
from mutagen.mp3 import MP3

SAMPLE_RATE = 24000


class InvalidAudio(Exception):
    pass


@dataclass(frozen=True)
class Speech:
    mp3: bytes
    duration: float
    sample_rate: int
    generation_id: str | None

    @classmethod
    def from_pcm(cls, pcm: bytes, generation_id: str | None) -> "Speech":
        if not pcm or len(pcm) % 2:
            raise InvalidAudio
        output = BytesIO()
        with sf.SoundFile(output, "w", samplerate=SAMPLE_RATE, channels=1, format="MP3") as audio:
            audio.buffer_write(pcm, dtype="int16")
        return cls(output.getvalue(), len(pcm) / (SAMPLE_RATE * 2), SAMPLE_RATE, generation_id)

    @classmethod
    def from_mp3(cls, data: bytes, generation_id: str | None) -> "Speech":
        try:
            info = MP3(BytesIO(data)).info
        except (MutagenError, ValueError, OSError) as exc:
            raise InvalidAudio from exc
        return cls(data, info.length, info.sample_rate, generation_id)
