import React from 'react';
import { TextField } from '@mui/material';
import type { ControlConfigProps } from '../shared/types';
import { useI18n } from '../../../i18n';

// Render the color stability selector.
export default function ColorConfig({
  options,
  busy,
  setOption,
}: ControlConfigProps) {
  const { t } = useI18n();
  return (
    <TextField
      select
      label={t('colorStability')}
      value={options.stability}
      disabled={busy}
      helperText={t('colorStabilityHint')}
      slotProps={{ select: { native: true } }}
      onChange={(event) => setOption('stability', Number(event.target.value))}
    >
      <option value={0}>{t('immediate')}</option>
      <option value={150}>{t('stable')}</option>
      <option value={400}>{t('veryStable')}</option>
    </TextField>
  );
}
