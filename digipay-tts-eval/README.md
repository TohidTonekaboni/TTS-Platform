# DigiPay TTS Evaluation Platform

Internal web UI for comparing Text-to-Speech models on identical input text.

Stack: Vite, React 18, TypeScript, MUI (+ `@mui/x-date-pickers`), Tailwind CSS v4,
TanStack Query, React Router, Lucide icons.

## Run

Requires Node 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test
npm run build      # type check + production build in dist/
```

## Speech generation

Run `python3 backend/main.py` from the repository root and `npm run dev` from this directory.
Vite forwards `/tts/` to FastAPI on port 8000. In production, route that path to FastAPI on the same origin.
Keep OpenRouter credentials in the repository root `.env`.

Each model has its own Generate button. Generating another model with the same text adds it to the latest comparison. Repeating a model or changing the text starts a new run. Experiments and MP3s
are stored in this browser’s IndexedDB. Keep the tab open during generation. Playback and downloads
reuse the saved files. Check OpenRouter before retrying an interrupted run.

Chatterbox runs locally for Persian text. Install `backend/requirements.txt` and place the
base files in `models/chatterbox-base/` and the Farsi checkpoint in
`models/chatterbox_farsi/` with `t3_fa.safetensors` and `voices/{female,male}.wav`.
Override the models root with `CHATTERBOX_MODELS_DIR` or set `CHATTERBOX_DEVICE=cpu`
to disable acceleration. The default device order is CUDA, MPS, then CPU.
`POST /tts/models/chatter-box/` accepts `{"text":"سلام","voice":"female"}` and returns MP3.

Set `VITE_USE_MOCK=true` to use the offline demo instead. The optional `VITE_API_BASE_URL`
selects a separate server implementing the full experiment contract below.

## Proposed API contract

Types are in `src/types/domain.ts`; the client is `src/api/httpApi.ts`.

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/models` | | `TtsModel[]` |
| GET | `/experiments` | | `ExperimentSummary[]` |
| POST | `/experiments` | `{ name, description? }` | `Experiment` |
| GET | `/experiments/:id` | | `Experiment` |
| POST | `/experiments/:id/duplicate` | | `Experiment` |
| DELETE | `/experiments/:id` | | removes audio too |
| PUT | `/experiments/:id/draft` | `Draft` | |
| POST | `/experiments/:id/runs` | `{ inputText, selections }` | |
| POST | `/jobs/:id/retry` | | |
| GET | `/audio/:id` | | audio file |

Requests send cookies (`credentials: 'include'`), so configure CORS to match, or
change `send()` in `httpApi.ts` to use your authentication scheme.

Job updates are polled every 2 s. To use SSE or WebSocket, replace `subscribe()`
in `httpApi.ts`.

## Structure

```
src/
  api/          TtsApi interface, HTTP client, mock backend
  types/        domain model
  hooks/        TanStack Query hooks
  components/   layout, reusable audio player, shared states
  features/
    experiments/  dashboard, table, dialogs
    playground/   text input, model config, results, metrics
  utils/
```

## Extending

- **New model setting:** return it in the model's `params`; the UI renders a slider, switch or select.
- **New metric (MOS, CER, ...):** add it to `AudioResult.metrics`; the comparison table adds the column.
- **New module (leaderboard, datasets, ...):** add a route in `App.tsx` and set `to` in `AppShell.tsx`.

## Not included yet

Result export, evaluation modules, authentication, list pagination, and Jalali
calendar support. Colours are placeholders until official DigiPay assets are supplied.
