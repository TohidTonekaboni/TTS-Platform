import os
from typing import Literal
from urllib.parse import quote

import requests

from .models.speech import InvalidAudio, Speech


class ConfigurationError(Exception):
    pass


def proxy_settings() -> dict[str, str] | None:
    host = os.getenv("PROXY_HOST")
    port = os.getenv("PROXY_PORT")
    if not host and not port:
        return None
    if not host or not port:
        raise ConfigurationError("Set both PROXY_HOST and PROXY_PORT.")

    username = os.getenv("PROXY_USERNAME")
    auth = ""
    if username:
        password = os.getenv("PROXY_PASSWORD", "")
        auth = f"{quote(username, safe='')}:{quote(password, safe='')}@"
    url = f"http://{auth}{host}:{port}"
    return {"http": url, "https": url}


def request_speech(
    *, model: str, provider: str, text: str, voice: str, response_format: Literal["pcm", "mp3"],
    instructions: str | None = None,
) -> Speech:
    key = os.getenv("OPENROUTER_API_KEY")
    if not key:
        raise ConfigurationError("OPENROUTER_API_KEY is missing.")

    with requests.Session() as session:
        session.trust_env = False
        response = session.post(
            "https://openrouter.ai/api/v1/audio/speech",
            headers={"Authorization": f"Bearer {key}"},
            json={
                "model": model,
                "input": text,
                "voice": voice,
                "response_format": response_format,
                **({"instructions": instructions} if instructions else {}),
                "provider": {"only": [provider]},
            },
            proxies=proxy_settings(),
            timeout=300,
        )
        response.raise_for_status()

    mime = response.headers.get("Content-Type", "").split(";")[0].strip().lower()
    if mime and not mime.startswith("audio/") and mime != "application/octet-stream":
        raise InvalidAudio

    generation_id = response.headers.get("X-Generation-Id")
    if response_format == "mp3":
        return Speech.from_mp3(response.content, generation_id)
    return Speech.from_pcm(response.content, generation_id)
