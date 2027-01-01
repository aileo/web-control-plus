import React from 'react';
import {
  Checkbox,
  FormControlLabel,
  TextField,
  Typography,
} from '@mui/material';
import { useI18n } from '../../../i18n';

export default function ServoBounds({
  min,
  max,
  autoReturnToCenter,
  busy,
  setOption,
}: {
  min: unknown;
  max: unknown;
  autoReturnToCenter: boolean;
  busy: boolean;
  setOption: (
    key: 'servoMin' | 'servoMax' | 'autoReturnToCenter',
    value: number | '' | boolean
  ) => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <Typography variant="caption">{t('servoBoundsHint')}</Typography>
      {(
        [
          ['servoMin', t('servoMin'), min],
          ['servoMax', t('servoMax'), max],
        ] as const
      ).map(([key, label, value]) => (
        <TextField
          key={key}
          label={label}
          type="number"
          value={typeof value === 'number' ? value : ''}
          required
          disabled={busy}
          slotProps={{ htmlInput: { step: 1 } }}
          onChange={(event) =>
            setOption(
              key,
              event.target.value === '' ? '' : Number(event.target.value)
            )
          }
        />
      ))}
      <FormControlLabel
        label={t('autoReturnCenter')}
        control={
          <Checkbox
            checked={autoReturnToCenter}
            disabled={busy}
            onChange={(event) =>
              setOption('autoReturnToCenter', event.target.checked)
            }
          />
        }
      />
    </>
  );
}
