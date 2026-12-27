import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI

if __package__:
    from .src.benchmarks import router as benchmarks
    from .src.datasets import router as datasets
    from .src.routes import router
    from .src.swagger import swagger_docs
else:
    from src.benchmarks import router as benchmarks
    from src.datasets import router as datasets
    from src.routes import router
    from src.swagger import swagger_docs

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

logger = logging.getLogger("tts")
level = os.getenv("LOG_LEVEL", "INFO").strip().upper()
logger.setLevel(logging.getLevelNamesMapping().get(level, logging.INFO))
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s %(message)s"))
    logger.addHandler(handler)
logger.propagate = False

app = FastAPI(title="TTS Platform", docs_url=None)
app.include_router(router)
app.include_router(datasets)
app.include_router(benchmarks)
app.add_api_route("/docs", swagger_docs, include_in_schema=False)

if __name__ == "__main__":
    import uvicorn

    target = f"{__package__}.main:app" if __package__ else "main:app"
    uvicorn.run(target, host="127.0.0.1", port=8000, reload=True)
