import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import { useHub, useRenameHub } from '../../core/hooks';
import type { DialogBusyProps } from '../types';
import useModalAction from '../../core/hooks/useModalAction';
import { useI18n } from '../../i18n';

// Render and manage the selected hub's configuration.
function HubConfig({
  uuid,
  busy,
  onBusyChange,
}: DialogBusyProps & {
  uuid: string;
}) {
  const { t } = useI18n();
  const hub = useHub(uuid);
  const rename = useRenameHub();
  const { close, error, run } = useModalAction(onBusyChange);
  const [name, setName] = useState(hub?.name ?? '');
  // Validate and save the hub's edited name.
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    run(() => rename(uuid, name));
  };
  return (
    <Box component="form" onSubmit={save}>
      <DialogTitle id="control-dialog-title">{t('hubSettings')}</DialogTitle>
      <DialogContent
        dividers
        sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
      >
        {error && <Alert severity="error">{error}</Alert>}
        {!hub?.online && (
          <Alert severity="warning">{t('hubDisconnected')}</Alert>
        )}
        <TextField
          autoFocus
          label={t('hubName')}
          value={name}
          required
          disabled={busy || !hub?.online}
          onChange={(event) => setName(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 14 } }}
        />
        <Typography variant="caption">
          {t('address')}: {hub?.mac ?? uuid}
        </Typography>
        <Typography variant="caption">
          {t('firmware')}: {hub?.system.firmware ?? t('unavailable')}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" disabled={busy} onClick={close}>
          {t('cancel')}
        </Button>
        <Button type="submit" disabled={busy || !hub?.online}>
          {t('save')}
        </Button>
      </DialogActions>
    </Box>
  );
}

export default HubConfig;
