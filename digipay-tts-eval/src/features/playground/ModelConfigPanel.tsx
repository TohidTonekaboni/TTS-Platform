import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { usesLiveSpeech } from '../../api';
import { defaultSelection } from '../../utils/selection';
import type { ModelSelection, TtsModel } from '../../types/domain';
import { ParamField } from './ParamField';

interface Props {
  models: TtsModel[];
  onGenerate: (selection: ModelSelection) => void;
  busyModels: Set<string>;
  hasText: boolean;
  selections: ModelSelection[];
  onChange: (selections: ModelSelection[]) => void;
}

export function ModelConfigPanel({ models, selections, onChange, onGenerate, busyModels, hasText }: Props) {
  const patch = (modelId: string, change: Partial<ModelSelection>) =>
    onChange(selections.map((s) => (s.modelId === modelId ? { ...s, ...change } : s)));

  return (
    <Paper variant="outlined" component="section" aria-label="Model configuration" className="flex flex-col gap-2.5 p-4">
      <div className="flex items-center justify-between">
        <Typography variant="h2">Models</Typography>
        {!usesLiveSpeech && <Typography variant="caption" color="text.secondary">{selections.length} of {models.length} selected</Typography>}
      </div>
      {models.map((model) => {
        const selection = selections.find((s) => s.modelId === model.id);
        return (
          <Paper key={model.id} variant="outlined" sx={{ borderColor: selection ? '#84A9F5' : 'divider' }} className="px-3 py-2">
            {usesLiveSpeech ? (
              <div className="py-2">
                <strong>{model.name}</strong> <span className="text-xs text-gray-500">{model.version}</span>
              </div>
            ) : <FormControlLabel
              sx={{ alignItems: 'center', width: '100%' }}
              control={
                <Checkbox
                  checked={Boolean(selection)}
                  onChange={(e) =>
                    onChange(e.target.checked ? [...selections, defaultSelection(model)] : selections.filter((s) => s.modelId !== model.id))
                  }
                />
              }
              label={
                <span>
                  <strong>{model.name}</strong> <span className="text-xs text-gray-500">{model.version}</span>
                  <span className="block text-xs text-gray-500">{model.description}</span>
                </span>
              }
            />}
            {selection && (
              <div className="flex flex-col gap-3 border-t border-gray-100 pt-3 pb-1">
                {usesLiveSpeech && model.id === 'piper-lca' ? (
                  <Typography variant="body2" color="text.secondary">
                    Mana · Persian · Local synthesis with LCA phoneme correction
                  </Typography>
                ) : usesLiveSpeech && model.id === 'omnivoice' ? (
                  <>
                    <TextField size="small" label="Language" value={selection.language}
                      onChange={e => patch(model.id, { language: e.target.value })} />
                    <TextField size="small" label="Voice instructions" placeholder="female, low pitch"
                      disabled={Boolean(selection.params.ref_audio)} value={selection.voice ?? ''}
                      onChange={e => patch(model.id, { voice: e.target.value })} />
                    <TextField size="small" label="Reference filename (optional)"
                      helperText="Use a file from models/omnivoice-voices/ instead of voice instructions."
                      value={selection.params.ref_audio ?? ''}
                      onChange={e => patch(model.id, { voice: '', params: { ...selection.params,
                        ref_audio: e.target.value, ref_text: e.target.value ? selection.params.ref_text ?? '' : '' } })} />
                    {Boolean(selection.params.ref_audio) && (
                      <TextField size="small" label="Reference transcript (optional)" multiline
                        value={selection.params.ref_text ?? ''}
                        onChange={e => patch(model.id, { params: { ...selection.params, ref_text: e.target.value } })} />
                    )}
                  </>
                ) : usesLiveSpeech && model.id === 'chatterbox' ? (
                  <TextField select size="small" label="Voice" value={selection.voice}
                    onChange={(e) => patch(model.id, { voice: e.target.value })}
                    helperText="Persian · Runs locally. The first request loads the model.">
                    {model.voices.map(voice => <MenuItem key={voice} value={voice}>{voice}</MenuItem>)}
                  </TextField>
                ) : usesLiveSpeech ? (
                  <TextField size="small" label="Voice" placeholder={model.voices[0]}
                    value={selection.voice ?? ''}
                    onChange={(e) => patch(model.id, { voice: e.target.value })}
                    helperText={`Leave blank for ${model.voices[0]}. Language is detected automatically.`} />
                ) : (
                <div className="grid grid-cols-2 gap-2">
                  <TextField select size="small" label="Voice" disabled={!model.voices.length} value={selection.voice ?? ''}
                    onChange={(e) => patch(model.id, { voice: e.target.value })}>
                    {model.voices.length ? model.voices.map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>) : <MenuItem value="">Default</MenuItem>}
                  </TextField>
                  <TextField select size="small" label="Language" value={selection.language}
                    onChange={(e) => patch(model.id, { language: e.target.value })}>
                    {model.languages.map((l) => <MenuItem key={l} value={l}>{l}</MenuItem>)}
                  </TextField>
                </div>
                )}
                {model.params.map((spec) => (
                  <ParamField key={spec.key} spec={spec} value={selection.params[spec.key] ?? spec.default}
                    onChange={(value) => patch(model.id, { params: { ...selection.params, [spec.key]: value } })} />
                ))}
                {usesLiveSpeech && (
                  <Button variant="contained" disabled={!hasText} loading={busyModels.has(model.id)}
                    onClick={() => onGenerate(selection)}>
                    Generate {model.name} speech
                  </Button>
                )}
              </div>
            )}
          </Paper>
        );
      })}
    </Paper>
  );
}
