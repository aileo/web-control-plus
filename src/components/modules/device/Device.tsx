import React from 'react';
import {
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
} from '@mui/material';

import { getDeviceType } from '../../../utils/device-types';
import { useDevice, useOpenModal } from '../../../core/hooks';
import { getControlTypes } from '../../../core/controls';
import { useI18n } from '../../../i18n';

// Render a device entry with its available control actions.
function Device({
  uuid,
  port,
  onCreate,
}: {
  uuid: string;
  port: string;
  onCreate?: (port: string) => void;
}) {
  const device = useDevice(uuid, port);
  const openModal = useOpenModal();
  const { t } = useI18n();
  if (!device || typeof port !== 'string' || !port.trim()) return null;
  const { connected, type } = device;
  const { labelKey, icon: Icon } = getDeviceType(type.text);
  const name =
    !connected && type.text === 'UNKNOWN' ? t('emptyPort') : t(labelKey);
  const status = t(connected ? 'connected' : 'disconnected');
  const shortPort = /^[A-Z]$|^\d+$/.test(port) ? `Port ${port}` : t('builtIn');
  const actionable = connected && getControlTypes(device).length > 0;
  const tooltip = `${port} - ${name} - ${status}`;
  const content = (
    <>
      <ListItemIcon sx={{ minWidth: 32, mt: 0.5 }}>
        <Icon fontSize="small" />
      </ListItemIcon>
      <ListItemText
        primary={name}
        secondary={`${shortPort} - ${status}`}
        sx={{ my: 0, overflowWrap: 'anywhere' }}
        slotProps={{
          primary: { variant: 'body2' },
          secondary: { variant: 'caption' },
        }}
      />
    </>
  );

  return (
    <Tooltip
      disableInteractive
      placement="top"
      slotProps={{
        tooltip: { sx: { maxWidth: 240, overflowWrap: 'anywhere' } },
      }}
      title={actionable ? `${tooltip} - ${t('createControl')}` : tooltip}
      describeChild
    >
      <ListItem
        aria-label={`${port}: ${name}, ${status}`}
        sx={(theme) => ({
          minWidth: 0,
          px: actionable ? 0 : 1,
          py: actionable ? 0 : 0.5,
          alignItems: 'flex-start',
          opacity: connected ? 1 : theme.palette.action.disabledOpacity,
        })}
      >
        {actionable ? (
          <ListItemButton
            component="button"
            type="button"
            aria-label={t('createControlFor', { port, name })}
            onClick={() =>
              onCreate
                ? onCreate(port)
                : openModal('createControl', { uuid, port })
            }
            sx={{
              px: 1,
              py: 0.5,
              alignItems: 'flex-start',
              height: '100%',
              width: '100%',
            }}
          >
            {content}
          </ListItemButton>
        ) : (
          content
        )}
      </ListItem>
    </Tooltip>
  );
}

export default Device;
