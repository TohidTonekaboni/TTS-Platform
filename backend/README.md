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
