import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import {
  useAddControl,
  useBoardOccupancy,
  useDevice,
  useHub,
} from '../../core/hooks';
import { getControlChoices, stepAngleRange } from '../../core/controls';
import { findSpace } from '../../core/control-layout';
import { getDeviceType } from '../../utils/device-types';
import { legoColors } from '../../theme/lego';
import ControlPreview from '../modules/controls/ControlPreview';
import Size, { SizePreview } from '../../features/controls/shared/Size';
import type { ControlType, Size as TileSize } from '../../core/types';
import type { DialogBusyProps } from '../types';
import useModalAction from '../../core/hooks/useModalAction';
import { controlLabelKeys, useI18n } from '../../i18n';

const previews = '& [data-control-preview], & [data-size-preview]';
const zoom = { [previews]: { transform: 'scale(1.03)' } };

const choiceSx = {
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  width: '100%',
  minHeight: 196,
  gap: 1,
  p: 1.5,
  borderRadius: 1,
  border: '2px solid transparent',
  color: legoColors.dark,
  [previews]: { transition: 'transform 150ms ease-out' },
  '@media (hover: hover)': { '&:not(.Mui-disabled):hover': zoom },
  '&.Mui-focusVisible': {
    ...zoom,
    borderColor: legoColors.blue,
    outline: `2px solid ${legoColors.dark}`,
  },
  '@media (prefers-reduced-motion: reduce)': {
    [previews]: { transition: 'none', transform: 'none !important' },
  },
  '&.Mui-disabled': { opacity: 0.45 },
};

// Render the form for creating a control on a device port.
function CreateControl({
  uuid,
  port,
  busy,
  onBusyChange,
}: DialogBusyProps & {
  uuid: string;
  port: string;
}) {
  const device = useDevice(uuid, port);
  const { t } = useI18n();
  const stepRange = stepAngleRange(device);
  const hub = useHub(uuid);
  const controls = useBoardOccupancy();
  const add = useAddControl();
  const { close, error, clearError, run } = useModalAction(onBusyChange);
  const proposals = getControlChoices(device);
  const [selection, setSelection] = useState<{
    type: ControlType;
    motorMode?: 'speed' | 'servo' | 'step';
  } | null>(null);
  const type = selection?.type ?? null;
  const definition = proposals.find(
    (value) => value.type === type && value.motorMode === selection?.motorMode
  );
  const available = hub?.online && device?.connected;
  const choices = definition ? [definition] : proposals;
  const choiceLabel = (choice: (typeof proposals)[number]) =>
    `${t(controlLabelKeys[choice.type])}${
      choice.motorMode ? ` - ${t(choice.motorMode)}` : ''
    }`;
  const full =
    choices.length > 0 &&
    !choices.some((value) =>
      value.sizes.some((size) => findSpace(controls, size))
    );
  // Validate and create a control using the selected tile size.
  const create = (size: TileSize) => {
    if (type)
      run(() =>
        add({
          type,
          uuid,
          port,
          ...size,
          ...(selection?.motorMode && {
            options: {
              mode: selection.motorMode,
              ...(selection.motorMode === 'step' &&
                stepRange && {
                  angle: Math.max(
                    stepRange.minDegrees,
                    Math.min(15, stepRange.maxDegrees)
                  ),
                }),
            },
          }),
        })
      );
  };
  const firstSize = definition?.sizes.find((size) => findSpace(controls, size));
  return (
    <>
      <DialogTitle id="control-dialog-title">
        {t(type ? 'chooseTileSize' : 'chooseControl')}
      </DialogTitle>
      <DialogContent
        dividers
        sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}
      >
        <Typography>
          {hub?.name || uuid} - {port} -{' '}
          {t(getDeviceType(device?.type.text).labelKey)}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {t(type ? 'chooseSizeHint' : 'chooseControlHint')}
        </Typography>
        {!available && (
          <Alert severity="warning">{t('disconnectedDevice')}</Alert>
        )}
        {available && !proposals.length && (
          <Alert severity="warning">{t('noCompatibleControl')}</Alert>
        )}
        {type && !definition && available && (
          <Alert severity="warning">{t('deviceChanged')}</Alert>
        )}
        {full && <Alert severity="warning">{t('boardFullControl')}</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
        <Box
          role="group"
          aria-label={t(type ? 'tileSizes' : 'controlTypes')}
          sx={{
            display: 'grid',
            gap: 1,
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
          }}
        >
          {!type &&
            proposals.map((proposal, index) => (
              <ButtonBase
                key={`${proposal.type}-${proposal.motorMode ?? ''}`}
                type="button"
                autoFocus={index === 0}
                aria-label={t('chooseNamed', { name: choiceLabel(proposal) })}
                disabled={busy || !available}
                sx={choiceSx}
                onClick={() => {
                  setSelection({
                    type: proposal.type,
                    motorMode: proposal.motorMode,
                  });
                  clearError();
                }}
              >
                <ControlPreview type={proposal.type} hubColor={hub?.color} />
                <Typography component="span" variant="subtitle2">
                  {choiceLabel(proposal)}
                </Typography>
              </ButtonBase>
            ))}
          {definition?.sizes.map((size) => {
            const fits = Boolean(findSpace(controls, size));
            return (
              <ButtonBase
                key={`${size.w}x${size.h}`}
                type="button"
                aria-label={t('createNamedSize', {
                  name: choiceLabel(definition),
                  width: size.w,
                  height: size.h,
                })}
                autoFocus={firstSize === size}
                disabled={busy || !available || !fits}
                onClick={() => create(size)}
                sx={choiceSx}
              >
                <Box
                  sx={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    py: 0.5,
                  }}
                >
                  <SizePreview w={size.w} h={size.h} hubColor={hub?.color} />
                </Box>
                <Typography component="span" variant="caption">
                  <Size w={size.w} h={size.h} />
                </Typography>
                {!fits && (
                  <Typography component="span" variant="caption">
                    {t('noSpace')}
                  </Typography>
                )}
              </ButtonBase>
            );
          })}
        </Box>
      </DialogContent>
      <DialogActions>
        {type && (
          <Button
            color="inherit"
            disabled={busy}
            onClick={() => {
              setSelection(null);
              clearError();
            }}
          >
            {t('back')}
          </Button>
        )}
        <Button color="inherit" onClick={close} disabled={busy}>
          {t('cancel')}
        </Button>
      </DialogActions>
    </>
  );
}

export default CreateControl;
