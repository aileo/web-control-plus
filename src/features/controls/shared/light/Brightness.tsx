import React from 'react';
import SliderFace, { RangeInput } from '../SliderFace';
import { useI18n } from '../../../../i18n';

// Render the brightness slider for a light control.
function Brightness({
  value,
  step,
  vertical,
  onChange,
}: {
  value: number;
  step: number;
  vertical: boolean;
  onChange: (value: number) => void;
}) {
  const { t } = useI18n();
  return (
    <SliderFace
      speed={value}
      min={0}
      max={100}
      vertical={vertical}
      input={
        <RangeInput
          aria-label={t('lightBrightness')}
          vertical={vertical}
          min={0}
          max={100}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      }
    />
  );
}

export default Brightness;
