import React from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

import Layout from './components/Layout';
import theme from './theme/mui-theme';
import { I18nProvider } from './i18n';

const root = document.getElementById('root');
if (!root) throw new Error('Application root not found');
createRoot(root).render(
  <I18nProvider>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Layout />
    </ThemeProvider>
  </I18nProvider>
);
