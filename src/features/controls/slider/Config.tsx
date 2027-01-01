import React from 'react';
import { Checkbox, FormControlLabel, Typography } from '@mui/material';
import type { ControlConfigProps } from '../shared/types';
import { useI18n } from '../../../i18n';

// Render the slider-specific settings fields.
export default function SliderConfig({
  options,
  busy,
  setOption,
}: ControlConfigProps) {
  const { t } = useI18n();
  return (
    <>
      <FormControlLabel
        label={t('resetOnRelease')}
        control={
          <Checkbox
            checked={options.resetOnRelease === true}
            disabled={busy}
            onChange={(event) =>
              setOption('resetOnRelease', event.target.checked)
            }
          />
        }
      />
      <FormControlLabel
        label={t('reverseRotation')}
        control={
          <Checkbox
            checked={options.reverseRotation === true}
            disabled={busy}
            onChange={(event) =>
              setOption('reverseRotation', event.target.checked)
            }
          />
        }
      />
      <Typography variant="caption">{t('controlChangesNextInput')}</Typography>
    </>
  );
}
