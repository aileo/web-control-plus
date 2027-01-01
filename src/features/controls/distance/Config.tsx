import React from 'react';
import { TextField } from '@mui/material';
import type { ControlConfigProps } from '../shared/types';
import { useI18n } from '../../../i18n';

// Render the distance scale selector.
export default function DistanceConfig({
  options,
  busy,
  setOption,
}: ControlConfigProps) {
  const { t } = useI18n();
  return (
    <TextField
      select
      label={t('scale')}
      value={options.scale}
      disabled={busy}
      slotProps={{ select: { native: true } }}
      onChange={(event) => setOption('scale', event.target.value)}
    >
      <option value="progressive">{t('progressive')}</option>
      <option value="linear">{t('linear')}</option>
    </TextField>
  );
}
