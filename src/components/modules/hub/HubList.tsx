import React from 'react';
import { Box, Stack } from '@mui/material';

import { useHubs } from '../../../core/hooks';
import Hub from './Hub';
import ConnectHub from './ConnectHub';
import { useI18n } from '../../../i18n';

// Render the available hub list and its connection actions.
function HubList() {
  const hubs = useHubs();
  const { t } = useI18n();

  return (
    <Box>
      <Stack
        component="nav"
        aria-label={t('hubs')}
        direction="row"
        spacing={2}
        sx={{ minWidth: 0, alignItems: 'center' }}
      >
        <ConnectHub />
        <Box sx={{ display: 'flex', gap: 1, overflowX: 'auto', py: 1 }}>
          {[...hubs.values()].reverse().map((hub) => (
            <Hub key={hub.uuid} uuid={hub.uuid} />
          ))}
        </Box>
      </Stack>
    </Box>
  );
}

export default HubList;
