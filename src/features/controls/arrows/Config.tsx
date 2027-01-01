import React from 'react';
import {
  Checkbox,
  FormControlLabel,
  TextField,
  Typography,
} from '@mui/material';
import type { ControlConfigProps } from '../shared/types';
import { useI18n } from '../../../i18n';

// Render the arrows-specific speed and release settings.
export default function ArrowsConfig({
  options,
  busy,
  setOption,
}: ControlConfigProps) {
  const { t } = useI18n();
  return (
    <>
      <TextField
        label={`${t('speed')} (%)`}
        type="number"
        value={options.speed}
        required
        disabled={busy}
        onChange={(event) =>
          setOption(
            'speed',
            event.target.value === '' ? '' : Number(event.target.value)
          )
        }
        slotProps={{ htmlInput: { min: 1, max: 100, step: 1 } }}
      />
      <FormControlLabel
        label={t('stopOnRelease')}
        control={
          <Checkbox
            checked={options.stopOnRelease === true}
            disabled={busy}
            onChange={(event) =>
              setOption('stopOnRelease', event.target.checked)
            }
          />
        }
      />
      <Typography variant="caption">{t('controlChangesNextInput')}</Typography>
    </>
  );
}
