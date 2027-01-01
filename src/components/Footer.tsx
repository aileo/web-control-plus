import React from 'react';
import { AppBar, Toolbar, Stack, Link, Button } from '@mui/material';
import StopCircle from '@mui/icons-material/StopCircle';
import { usePostMessage, useStopAll } from '../core/hooks';
import { useErrorMessage } from '../utils/error-message';
import { LocaleSelector, useI18n } from '../i18n';
import { guideUrl } from '../i18n-core';

// Render the footer links, help action, and stop-all control.
function Footer() {
  const errorMessage = useErrorMessage();
  const { t, locale } = useI18n();
  const stop = useStopAll();
  const postMessage = usePostMessage();
  return (
    <AppBar
      position="sticky"
      component="footer"
      color="info"
      sx={{ top: 'auto', bottom: 0, flexShrink: 0 }}
    >
      <Toolbar sx={{ justifyContent: 'center' }}>
        <Stack
          direction="row"
          spacing={2}
          useFlexGap
          sx={{
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            py: 1,
            '& :is(a, button):focus-visible': {
              outline: '2px solid currentColor',
              outlineOffset: 3,
            },
          }}
        >
          <img
            src={new URL(
              '../../assets/images/GitHub-Mark-Light-32px.png',
              import.meta.url
            ).toString()}
            alt=""
          />
          <span>{t('viewOnGithub')}</span>
          <Link
            color="inherit"
            href="https://github.com/aileo/web-control-plus"
          >
            {t('sources')}
          </Link>
          <Link
            color="inherit"
            href="https://github.com/aileo/web-control-plus/issues"
          >
            {t('issues')}
          </Link>
          <Link
            id="footer-help"
            color="inherit"
            href={guideUrl('help', locale)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t('help')} (${t('opensNewTab')})`}
          >
            {t('help')}
          </Link>
          <Link
            color="inherit"
            href={guideUrl('about', locale)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t('about')} (${t('opensNewTab')})`}
          >
            {t('about')}
          </Link>
          <Button
            variant="contained"
            color="error"
            startIcon={<StopCircle />}
            aria-label={t('stopAllDescription')}
            onClick={() => {
              void stop().catch((cause) =>
                postMessage({ level: 'error', text: errorMessage(cause) })
              );
            }}
          >
            {t('stopAll')}
          </Button>
          <LocaleSelector />
        </Stack>
      </Toolbar>
    </AppBar>
  );
}

export default Footer;
