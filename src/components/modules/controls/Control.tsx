import React from 'react';
import {
  Box,
  Button,
  IconButton,
  Paper,
  Tooltip,
  Typography,
} from '@mui/material';
import DragIndicator from '@mui/icons-material/DragIndicator';
import OpenInFull from '@mui/icons-material/OpenInFull';
import Settings from '@mui/icons-material/Settings';
import {
  useControlStatus,
  useHub,
  useOpenModal,
  useRetryControls,
} from '../../../core/hooks';
import { getDeviceType } from '../../../utils/device-types';
import { controlTypes } from '../../../core/controls';
import { tileSx } from '../../../theme/lego';
import ControlError from '../../../features/controls/shared/Error';
import controlUI from '../../../features/controls/ui';
import type { Control as ControlRecord } from '../../../core/types';
import type { StartGesture } from '../../types';
import { useI18n } from '../../../i18n';
import { useErrorMessage } from '../../../utils/error-message';

// Render one control tile with status, settings, and device actions.
function Control({
  control,
  onGesture,
}: {
  control: ControlRecord;
  onGesture?: StartGesture;
}) {
  const { device, available, reason, subscription } = useControlStatus(
    control.id
  );
  const { t } = useI18n();
  const formatError = useErrorMessage();
  const hub = useHub(control.uuid);
  const openModal = useOpenModal();
  const retry = useRetryControls();
  // Open the settings dialog for this control.
  const openConfig = () => openModal('controlConfig', { id: control.id });
  const { labelKey, icon: Icon } = getDeviceType(device?.type.text);
  const label = t(labelKey);
  const waiting =
    controlTypes[control.type].mode && subscription?.state !== 'ready';
  let content: React.ReactNode = null;
  if (available && device)
    content = (
      <Box
        sx={{
          width: '100%',
          minHeight: 0,
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        {controlUI[control.type].render(control, device)}
      </Box>
    );
  if (!available) {
    content = (
      <Typography
        variant="caption"
        role="status"
        sx={{ alignSelf: 'center', textAlign: 'center' }}
      >
        {reason && formatError(reason)}
      </Typography>
    );
  } else if (waiting) {
    content = (
      <Box sx={{ alignSelf: 'center', textAlign: 'center' }}>
        {subscription?.error ? (
          <>
            <ControlError error={subscription.error} />
            <Button color="inherit" size="small" onClick={retry}>
              {t('retrySensor')}
            </Button>
          </>
        ) : (
          <Typography variant="caption" role="status">
            {t('connectingSensor')}
          </Typography>
        )}
      </Box>
    );
  }
  return (
    <Paper
      component="section"
      variant="outlined"
      aria-labelledby={`${control.id}-title`}
      sx={{
        ...tileSx(hub?.color),
        height: '100%',
        minWidth: 0,
        minHeight: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box
        sx={{ display: 'flex', alignItems: 'center', minWidth: 0, px: 0.25 }}
      >
        <Tooltip disableInteractive title={t('dragToMove')}>
          <Box
            component="span"
            role="img"
            aria-label={t('moveNamed', { name: control.title })}
            onPointerDown={(event) => onGesture?.(event, control, 'move')}
            sx={{
              display: 'inline-flex',
              p: '5px',
              cursor: 'grab',
              touchAction: 'none',
            }}
          >
            <DragIndicator fontSize="small" />
          </Box>
        </Tooltip>
        <Tooltip title={control.title} describeChild>
          <Typography
            id={`${control.id}-title`}
            variant="caption"
            noWrap
            sx={{ flex: 1, fontWeight: 'bold' }}
          >
            {control.title}
          </Typography>
        </Tooltip>
        <Tooltip title={t('controlSettings')}>
          <IconButton
            size="small"
            aria-label={t('configureNamed', { name: control.title })}
            onClick={openConfig}
          >
            <Settings fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'stretch',
          px: 0.75,
          py: 0.25,
        }}
      >
        {content}
      </Box>
      <Box
        sx={{ display: 'flex', alignItems: 'center', minWidth: 0, pl: 0.75 }}
      >
        {(control.type === 'slider' || control.type === 'arrows') && (
          <Typography
            data-motor-mode={control.options.mode}
            variant="caption"
            sx={{ fontSize: 10, mr: 0.5 }}
          >
            {t(control.options.mode)}
          </Typography>
        )}
        <Icon sx={{ fontSize: 12, mr: 0.5, flexShrink: 0 }} />
        <Tooltip
          title={`${hub?.name || control.uuid} - ${control.port} - ${label}`}
          describeChild
        >
          <Typography
            variant="caption"
            noWrap
            sx={{ flex: 1, color: 'text.secondary', fontSize: 10 }}
          >
            {control.port} - {hub?.name || control.uuid}
          </Typography>
        </Tooltip>
        <Tooltip disableInteractive title={t('dragToResize')}>
          <Box
            component="span"
            role="img"
            aria-label={t('resizeNamed', { name: control.title })}
            onPointerDown={(event) => onGesture?.(event, control, 'resize')}
            sx={{
              display: 'inline-flex',
              p: '5px',
              cursor: 'nwse-resize',
              touchAction: 'none',
            }}
          >
            <OpenInFull sx={{ fontSize: 16 }} />
          </Box>
        </Tooltip>
      </Box>
    </Paper>
  );
}

export default Control;
