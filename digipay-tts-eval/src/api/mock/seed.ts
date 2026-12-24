import { MOCK_MODELS } from './models';
import { PERSIAN_SAMPLE } from '../../utils/sample';
import { defaultSelection } from '../../utils/selection';
import type { StoredExperiment } from './mockApi';

const selections = (ids: string[]) => MOCK_MODELS.filter((m) => ids.includes(m.id)).map(defaultSelection);

function experiment(
  id: string, name: string, description: string, createdAt: string,
  runs: [createdAt: string, text: string, models: string[]][],
): StoredExperiment {
  return {
    id, name, description, createdAt,
    draft: { text: runs.at(-1)?.[1] ?? '', selections: selections(['nava', 'sepid']) },
    runs: runs.map(([at, inputText, models], i) => ({
      id: `${id}-run${i + 1}`,
      createdAt: at,
      inputText,
      jobs: selections(models).map((s) => ({ ...s, id: `${id}-run${i + 1}-${s.modelId}`, attempt: 1, startAt: 0, readyAt: 0 })),
    })),
  };
}

export const seedDb = (): StoredExperiment[] => [
  experiment('exp-payments', 'Payment confirmation prompts', 'Amounts and reference codes read aloud in Persian', '2026-12-22T07:30:00Z', [
    ['2026-12-22T07:34:00Z', 'پرداخت شما با موفقیت انجام شد.', ['nava', 'sepid']],
    ['2026-12-23T13:10:00Z', PERSIAN_SAMPLE, ['nava', 'sepid', 'aria', 'kavir']],
  ]),
  experiment('exp-otp', 'اعلان‌های امنیتی و رمز یکبار مصرف', 'OTP and security warnings', '2026-12-19T05:40:00Z', [
    ['2026-12-19T05:42:00Z', 'رمز یکبار مصرف خود را در اختیار دیگران قرار ندهید.', ['sepid', 'aria']],
  ]),
  experiment('exp-ivr', 'IVR support greetings', 'Mixed Persian and English brand names', '2026-12-15T11:00:00Z', [
    ['2026-12-15T11:00:00Z', 'به پشتیبانی DigiPay خوش آمدید.', ['nava', 'sepid', 'aria']],
  ]),
  experiment('exp-terms', 'English compliance disclaimers', 'Long-form reading stability', '2026-12-10T06:30:00Z', []),
];
