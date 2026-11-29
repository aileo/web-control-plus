import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { ThemeProvider } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import theme from '../src/theme/mui-theme.ts';
import palette from '../src/theme/colors.ts';

test('focused input labels and outlines use the accessible info color', () => {
  const markup = renderToString(
    React.createElement(
      ThemeProvider,
      { theme },
      ...(['standard', 'filled', 'outlined'] as const).map((variant) =>
        React.createElement(TextField, {
          key: variant,
          label: variant,
          variant,
          focused: true,
        })
      )
    )
  );
  assert.match(markup, new RegExp(palette.info.main.slice(1), 'i'));
  assert.match(markup, /Mui-focused:not\(\.Mui-error\)/);
});
