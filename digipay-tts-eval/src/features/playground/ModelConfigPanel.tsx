import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { defaultSelection } from '../../utils/selection';
import type { ModelSelection, TtsModel } from '../../types/domain';
import { ParamField } from './ParamField';

interface Props {
  models: TtsModel[];
  selections: ModelSelection[];
  onChange: (selections: ModelSelection[]) => void;
}

export function ModelConfigPanel({ models, selections, onChange }: Props) {
  const patch = (modelId: string, change: Partial<ModelSelection>) =>
    onChange(selections.map((s) => (s.modelId === modelId ? { ...s, ...change } : s)));

  return (
    <Paper variant="outlined" component="section" aria-label="Model configuration" className="flex flex-col gap-2.5 p-4">
      <div className="flex items-center justify-between">
        <Typography variant="h2">Models</Typography>
        <Typography variant="caption" color="text.secondary">{selections.length} of {models.length} selected</Typography>
      </div>
      {models.map((model) => {
        const selection = selections.find((s) => s.modelId === model.id);
        return (
          <Paper key={model.id} variant="outlined" sx={{ borderColor: selection ? '#84A9F5' : 'divider' }} className="px-3 py-2">
            <FormControlLabel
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
            />
            {selection && (
              <div className="flex flex-col gap-3 border-t border-gray-100 pt-3 pb-1">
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
                {model.params.map((spec) => (
                  <ParamField key={spec.key} spec={spec} value={selection.params[spec.key] ?? spec.default}
                    onChange={(value) => patch(model.id, { params: { ...selection.params, [spec.key]: value } })} />
                ))}
              </div>
            )}
          </Paper>
        );
      })}
    </Paper>
  );
}
