from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class SpeechRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    text: str = Field(min_length=1)
    voice: str = Field(default="Zephyr", min_length=1)


class ElevenLabsRequest(SpeechRequest):
    voice: str = Field(default="george", min_length=1)


class ChatterboxRequest(SpeechRequest):
    voice: Literal["female", "male"] = "female"


class OmniVoiceRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid", allow_inf_nan=False)

    text: str = Field(min_length=1, max_length=2000)
    language: str = Field(default="Persian", min_length=1, max_length=80)
    instruct: str | None = Field(default=None, max_length=300)
    num_step: int = Field(default=32, ge=1, le=100)
    speed: float = Field(default=1.0, ge=0.5, le=2.0)
    ref_audio: str | None = Field(default=None, pattern=r"^[\w-][\w .-]*\.(wav|mp3|flac)$", max_length=160)
    ref_text: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def validate_reference(self):
        if self.ref_text and not self.ref_audio:
            raise ValueError("ref_text requires ref_audio")
        if self.instruct and self.ref_audio:
            raise ValueError("Choose either voice instructions or reference audio")
        return self


class PiperLcaRequest(SpeechRequest):
    text: str = Field(min_length=1, max_length=2000)
    voice: Literal["Mana"] = "Mana"
