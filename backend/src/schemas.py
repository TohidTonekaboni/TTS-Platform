from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SpeechRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    text: str = Field(min_length=1)
    voice: str = Field(default="Zephyr", min_length=1)


class ElevenLabsRequest(SpeechRequest):
    voice: str = Field(default="george", min_length=1)


class ChatterboxRequest(SpeechRequest):
    voice: Literal["female", "male"] = "female"
