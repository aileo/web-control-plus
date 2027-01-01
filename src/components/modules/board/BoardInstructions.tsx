import React from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  useBoardInstructions,
  useDismissInstructions,
  useHelpVisibilityPreference,
  useLatestConnectedHub,
  useSetHubMenu,
  useHubMenu,
  useHubShortcut,
} from '../../../core/hooks';
import { INSTRUCTIONS_TILE } from '../../../core/control-layout';
import { tileSx } from '../../../theme/lego';
import ConnectHub from '../hub/ConnectHub';
import HubButton from '../hub/HubButton';
import InstructionStep from './InstructionStep';
import type { BoardRef } from '../../types';
import { useI18n } from '../../../i18n';
import { guideUrl } from '../../../i18n-core';
import { useErrorMessage } from '../../../utils/error-message';

// Render dismissible instructions for the current board.
function BoardInstructions({ boardRef }: { boardRef: BoardRef }) {
  const { t, locale } = useI18n();
  const errorMessage = useErrorMessage();
  const steps = [
    t('instructionStep1'),
    t('instructionStep2'),
    t('instructionStep3'),
    t('instructionStep4'),
  ];
  const { x, y, w, h } = INSTRUCTIONS_TILE;
  const visible = useBoardInstructions();
  const dismiss = useDismissInstructions();
  const preference = useHelpVisibilityPreference();
  const latestHub = useLatestConnectedHub();
  const setHubMenu = useSetHubMenu();
  const hubMenu = useHubMenu();
  const shortcut = useHubShortcut();
  const hubLabel = latestHub && (latestHub.name || latestHub.uuid);
  // Hide instructions and persist the user's preference.
  const hide = () => {
    dismiss();
    boardRef.current?.focus();
  };
  const remember = (
    <FormControlLabel
      label={t('doNotShowAgain')}
      sx={{ m: 0, alignSelf: 'flex-start', minHeight: 32 }}
      slotProps={{ typography: { variant: 'caption' } }}
      control={
        <Checkbox
          size="small"
          sx={{
            p: 0.5,
            '&.Mui-focusVisible': {
              outline: '2px solid',
              outlineColor: 'text.primary',
              outlineOffset: 1,
            },
          }}
          checked={preference.hidden}
          onChange={(event) => preference.remember(event.target.checked)}
        />
      }
    />
  );
  return visible ? (
    <Box
      data-board-instructions
      sx={{
        zIndex: 1,
        minWidth: 0,
        minHeight: 0,
        gridColumn: `${x + 1} / span ${w}`,
        gridRow: `${y + 1} / span ${h}`,
        ...tileSx(),
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        p: 2,
        gap: 0.5,
      }}
    >
      <Typography
        component="span"
        variant="h6"
        sx={{ color: 'info.main', fontWeight: 800 }}
      >
        {t('howItWorks')}
      </Typography>
      <Box
        component="ol"
        sx={{
          listStyle: 'none',
          m: 0,
          p: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        {steps.map((step, index) => (
          <InstructionStep key={step} number={index + 1}>
            <Box
              sx={{
                minWidth: 0,
                ...((index === 0 || index === 1) && {
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1,
                }),
              }}
            >
              <Typography component="div" variant="body2">
                {step}
              </Typography>
              {index === 0 && <ConnectHub />}
              {index === 1 && latestHub && (
                <Tooltip disableInteractive title={hubLabel}>
                  <HubButton
                    hub={latestHub}
                    ref={(element) => {
                      shortcut.current = element
                        ? { element, uuid: latestHub.uuid }
                        : null;
                    }}
                    aria-label={t('openHubMenu', {
                      name: hubLabel || latestHub.uuid,
                    })}
                    aria-haspopup="dialog"
                    aria-expanded={hubMenu === latestHub.uuid}
                    onClick={() => setHubMenu(latestHub.uuid)}
                  />
                </Tooltip>
              )}
            </Box>
          </InstructionStep>
        ))}
      </Box>
      <Typography component="span" variant="caption">
        {t('sessionNote')}
      </Typography>
      {remember}
      {preference.error && (
        <Alert severity="warning">{errorMessage(preference.error)}</Alert>
      )}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
        <Button
          id="board-more-help"
          color="inherit"
          aria-label={`${t('howToUseBoard')} (${t('opensNewTab')})`}
          href={guideUrl('help', locale)}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t('moreHelp')}
        </Button>
        <Button color="inherit" variant="outlined" onClick={hide}>
          {t('dismissTile')}
        </Button>
      </Box>
    </Box>
  ) : null;
}

export default BoardInstructions;
