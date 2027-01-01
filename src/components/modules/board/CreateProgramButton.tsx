import React, { useState } from 'react';
import { Badge, IconButton, Tooltip } from '@mui/material';
import Extension from '@mui/icons-material/Extension';
import Add from '@mui/icons-material/Add';
import {
  useAddProgram,
  usePostMessage,
  usePrograms,
} from '../../../core/hooks';
import { useI18n } from '../../../i18n';
import { useErrorMessage } from '../../../utils/error-message';
import { ProgramEditor } from './ProgramTile';

export default function CreateProgramButton() {
  const errorMessage = useErrorMessage();
  const { t } = useI18n();
  const addProgram = useAddProgram();
  const programs = usePrograms();
  const postMessage = usePostMessage();
  const [newProgramId, setNewProgramId] = useState<string | null>(null);
  const program = programs.find((item) => item.id === newProgramId);
  return (
    <>
      <Tooltip title={t('addProgram')}>
        <IconButton
          color="inherit"
          aria-label={t('addProgram')}
          onClick={() => {
            try {
              const created = addProgram(t('programDefaultTitle'));
              setNewProgramId(created.id);
            } catch (cause) {
              postMessage({ level: 'error', text: errorMessage(cause) });
            }
          }}
        >
          <Badge
            overlap="circular"
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            badgeContent={<Add sx={{ fontSize: 14 }} />}
            sx={{
              '& .MuiBadge-badge': {
                bgcolor: 'info.dark',
                color: 'info.contrastText',
                width: 16,
                height: 16,
                minWidth: 16,
                padding: 0,
                borderRadius: '50%',
              },
            }}
          >
            <Extension />
          </Badge>
        </IconButton>
      </Tooltip>
      {program && (
        <ProgramEditor program={program} close={() => setNewProgramId(null)} />
      )}
    </>
  );
}
