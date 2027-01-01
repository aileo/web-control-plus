import React from 'react';
import { Typography } from '@mui/material';
import { useErrorMessage } from '../../../utils/error-message';

// Render an error message for a control.
function Error({ error }: { error?: unknown }) {
  const formatError = useErrorMessage();
  return error ? (
    <Typography
      role="alert"
      variant="caption"
      color="error"
      sx={{ overflowWrap: 'anywhere' }}
    >
      {formatError(error)}
    </Typography>
  ) : null;
}

export default Error;
