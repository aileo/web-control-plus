import React from 'react';
import { IconButton, TextField, Typography } from '@mui/material';
import Clear from '@mui/icons-material/Clear';
import type { ControlType } from '../types';
import { controlTypes } from '../definitions';
import { normalizeShortcutKey, shortcutLabel } from './shortcuts';
import { useI18n, type MessageKey } from '../../../i18n';

const actionKeys: Record<string, MessageKey> = {
  forwardKey: 'forward',
  backwardKey: 'backward',
  stopKey: 'stopControl',
  toggleKey: 'toggle',
  increase10Key: 'increase10',
  increase1Key: 'increase1',
  decrease1Key: 'decrease1',
  decrease10Key: 'decrease10',
};
const keyboardKeys: Record<string, MessageKey> = {
  Space: 'keySpace',
  ArrowUp: 'keyArrowUp',
  ArrowDown: 'keyArrowDown',
  ArrowLeft: 'keyArrowLeft',
  ArrowRight: 'keyArrowRight',
  Backspace: 'keyBackspace',
  Delete: 'keyDelete',
  Home: 'keyHome',
  End: 'keyEnd',
  PageUp: 'keyPageUp',
  PageDown: 'keyPageDown',
};

// Render editable keyboard bindings declared by a control type.
export default function ShortcutFields({
  type,
  options,
  busy,
  setOption,
}: {
  type: ControlType;
  options: Record<string, string | number | boolean>;
  busy: boolean;
  setOption: (key: string, value: string | number | boolean) => void;
}) {
  const { t, locale } = useI18n();
  const fields = controlTypes[type].shortcutFields;
  if (!fields.length) return null;
  return (
    <>
      <Typography variant="subtitle2">{t('actionKeys')}</Typography>
      <Typography variant="caption">{t('shortcutHint')}</Typography>
      {fields.map(({ option, label }) => (
        <TextField
          key={option}
          label={t('shortcutKey', {
            action: actionKeys[option] ? t(actionKeys[option]) : label,
          })}
          value={
            keyboardKeys[shortcutLabel(String(options[option] ?? ''))]
              ? t(keyboardKeys[shortcutLabel(String(options[option] ?? ''))])
              : shortcutLabel(String(options[option] ?? ''))
          }
          placeholder={t('notAssigned')}
          disabled={busy}
          onKeyDown={(event) => {
            if (
              !(event.target instanceof HTMLInputElement) ||
              [' ', 'Enter', 'Tab', 'Escape'].includes(event.key)
            )
              return;
            event.preventDefault();
            event.stopPropagation();
            if (
              event.repeat ||
              event.nativeEvent.isComposing ||
              event.ctrlKey ||
              event.altKey ||
              event.metaKey
            )
              return;
            const key = normalizeShortcutKey(event.key);
            if (key) setOption(option, key);
          }}
          slotProps={{
            input: {
              readOnly: true,
              endAdornment: (
                <IconButton
                  type="button"
                  aria-label={t('clearShortcut', {
                    action: (actionKeys[option]
                      ? t(actionKeys[option])
                      : label
                    ).toLocaleLowerCase(locale),
                  })}
                  disabled={busy || !options[option]}
                  onClick={() => setOption(option, '')}
                >
                  <Clear fontSize="small" />
                </IconButton>
              ),
            },
          }}
        />
      ))}
    </>
  );
}
