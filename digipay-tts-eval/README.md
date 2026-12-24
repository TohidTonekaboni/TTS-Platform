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

## Mock and real backend

With no configuration the app uses a mock backend in the browser:

- Models and metrics are fictional.
- Audio is a synthetic hum, not speech.
- Data is kept in `localStorage`. Clear the `digipay-tts-mock-v1` key to reset it.
- "Kavir XL" fails on its first attempt to demonstrate retry.

To use a real backend, copy `.env.example` to `.env` and set `VITE_API_BASE_URL`.
No component changes are needed if the backend follows the contract below.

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
