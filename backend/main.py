import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI

if __package__:
    from .src.routes import router
else:
    from src.routes import router

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

logger = logging.getLogger("tts")
level = os.getenv("LOG_LEVEL", "INFO").strip().upper()
logger.setLevel(logging.getLevelNamesMapping().get(level, logging.INFO))
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s %(message)s"))
    logger.addHandler(handler)
logger.propagate = False

app = FastAPI(title="TTS Platform")
app.include_router(router)

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000, reload=True)
