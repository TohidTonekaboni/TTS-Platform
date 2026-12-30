## OmniVoice

Chatterbox pins Transformers 5.2.0 and OmniVoice needs 5.3 or later. Run the API
from the regular backend environment. It starts a separate OmniVoice process on
first use and reuses it across requests. From the project root, create a Python
3.12 environment if you don't already have one.

```sh
python3.12 -m venv models/OmniVoice/.venv
models/OmniVoice/.venv/bin/python -m pip install -r backend/requirements-omnivoice.txt
```

To use an existing environment, set `OMNIVOICE_PYTHON` in the root `.env` to
the absolute path of its Python executable. The default model is
`k2-fsa/OmniVoice` in the Hugging Face cache. Set `OMNIVOICE_MODEL` to a
local checkpoint directory to override it. The default is Apple MPS with
float16. Set `OMNIVOICE_DEVICE=cpu` for CPU inference with float32.

`POST /tts/models/omni-voice/` returns a 24 kHz MP3.

```json
{"text":"سلام، روز خوبی داشته باشید.","language":"Persian","instruct":"female, low pitch","num_step":32,"speed":1.0}
```

Only text is required. For reference speech, omit `instruct` and supply
`ref_audio` as a WAV, MP3 or FLAC filename in `models/omnivoice-voices/`
(or `OMNIVOICE_VOICES_DIR`). Supply the matching transcript as `ref_text`
to skip automatic transcription and its potential model download.

## Piper LCA

`POST /tts/models/piper-lca/` accepts `{"text":"سلام، روز خوبی داشته باشید."}`.
The voice defaults to Mana. The response is an MP3 at the model's native
sample rate (22,050 Hz). The first request loads the local model and starts
a private phonemizer process. The notebook does not need to be running.

The backend uses the resources from `piper-lca-resources/inference.ipynb`.
Keep these files under the project root:

- `piper-lca-resources/Mana-Persian-Piper/fa_IR-mana-medium.onnx` and its `.onnx.json` configuration
- `piper-lca-resources/Piper-with-LCA-Phonemizer/src/piper/enhance_phonemizer/correct_phonemes.py` and the adjacent Piper communication module. Use the notebook's local version that supports `EZAFE_MODEL_DIR`, `EZAFE_ONNX` and `HOMORICH_PARQUET`.
- `piper-lca-resources/persian-ezafe-albert/quantized/` with the tokenizer and `model_quantized.onnx`
- `models/HomoRich-G2P-Persian/data/train-01.parquet`

Run with Python 3.12. The notebook's Hazm installation is also compatible.

## Datasets and benchmarks

Install the backend requirements in the application environment. The root
`.env` supplies `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`,
`POSTGRES_PASSWORD`, `POSTGRES_DB`, and `POSTGRES_SCHEMA` (default
`public`). The schema must exist and allow table creation. Use a direct
PostgreSQL connection because workers use session advisory locks.

Run `docker compose up -d minio` from the repository root. Set
`MINIO_HOST`, `MINIO_PORT`, `MINIO_ROOT_USER`, and `MINIO_ROOT_PASSWORD`.
Optional settings are `MINIO_BUCKET` (default `tts-datasets`) and
`MINIO_SECURE=true` for TLS. Tables and the bucket are created on first
use. Keep this unauthenticated development API on a trusted local network.
The browser reads MP3s through the API and receives no storage credentials.

Open /datasets in the Vite app. Each new sample independently receives one random Gemini voice
from Zephyr, Charon, Achird, Iapetus, Sulafat and Kore. The server stores
the voice before generation and reuses it on retries. Omit the voice field
when submitting text. Generation uses OpenRouter. Set
`OPENROUTER_API_KEY`. Generation sends text externally and may incur charges.
Deleting a sample removes its audio and benchmark measurements. Submit a UUID request_id per sample and reuse it for retries.
Reopening a dataset resumes interrupted jobs. If storage cleanup fails,
retry deletion from the dataset list. Deletion also removes benchmark history.

At /benchmarks choose a dataset and a local voice. A run processes the ready
samples present at submission. Each successful inference contributes to
mean latency and aggregate real-time factor (total inference seconds divided
by total generated audio seconds). Timing includes cold starts and model lock
waits. Run one benchmark at a time for comparable results. Generated benchmark
audio is discarded after measurement. Playback uses the saved dataset audio.
Opening the run list resumes unfinished runs.

From the repository root, with the backend running, use
`TTS_TEST_URL=http://127.0.0.1:8000 .venv/bin/python -m unittest backend.tests.test_datasets_live`
to create, exercise and delete a temporary dataset against real services.

Gemini expands valid Solar Hijri dates written as YYYY/MM/DD or YYYY/M/D
(years 1300–1499, Persian, Arabic or Latin digits) before synthesis.
For example, ۱۴۰۵/۰۲/۰۹ becomes نهم اردیبهشت هزار و چهارصد و پنج.
Dataset samples retain the original in `text` and the Gemini input in
`normalized_text`. Existing completed samples keep a null normalized value.
The first dataset request adds the nullable column, requiring table ownership
or equivalent privileges. Evaluation candidates still receive the original text.
