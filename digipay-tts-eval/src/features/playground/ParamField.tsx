import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Slider from '@mui/material/Slider';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import type { ParamSpec, ParamValue } from '../../types/domain';

interface Props {
  spec: ParamSpec;
  value: ParamValue;
  onChange: (value: ParamValue) => void;
}

export function ParamField({ spec, value, onChange }: Props) {
  if (spec.type === 'switch') {
    return (
      <FormControlLabel
        label={spec.label}
        control={<Switch size="small" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />}
        sx={{ ml: 0, gap: 1 }}
      />
    );
  }
  if (spec.type === 'select') {
    return (
      <TextField select size="small" label={spec.label} value={value} onChange={(e) => onChange(e.target.value)}>
        {spec.options.map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
      </TextField>
    );
  }
  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="w-20 flex-none text-gray-600">{spec.label}</span>
      <Slider size="small" aria-label={spec.label} min={spec.min} max={spec.max} step={spec.step}
        value={Number(value)} onChange={(_e, v) => onChange(v as number)} />
      <span className="w-10 flex-none text-right font-['IBM_Plex_Mono']">{Number(value).toFixed(2)}{spec.unit}</span>
    </div>
  );
}
