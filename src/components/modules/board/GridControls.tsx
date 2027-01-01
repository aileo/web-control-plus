import React from 'react';
import { Box } from '@mui/material';
import Control from '../controls/Control';
import ProgramTile from './ProgramTile';
import type { ProgramTile as ProgramRecord } from '../../../core/program';
import type { Control as ControlRecord } from '../../../core/types';
import type { StartGesture } from '../../types';

// Render board-level controls for layout and board management.
function GridControls({
  controls,
  onGesture,
  programs,
  onProgramGesture,
}: {
  controls: ReadonlyMap<string, ControlRecord>;
  onGesture: StartGesture;
  programs: readonly ProgramRecord[];
  onProgramGesture: StartGesture<ProgramRecord>;
}) {
  const tiles: (
    | { kind: 'control'; record: ControlRecord }
    | { kind: 'program'; record: ProgramRecord }
  )[] = [
    ...[...controls.values()].map((record) => ({
      kind: 'control' as const,
      record,
    })),
    ...programs.map((record) => ({ kind: 'program' as const, record })),
  ];
  return tiles
    .sort((a, b) => a.record.y - b.record.y || a.record.x - b.record.x)
    .map((tile) => {
      if (tile.kind === 'program')
        return (
          <ProgramTile
            key={tile.record.id}
            program={tile.record}
            onGesture={onProgramGesture}
          />
        );
      const control = tile.record;
      return (
        <Box
          key={control.id}
          data-control-id={control.id}
          sx={{
            position: 'relative',
            zIndex: 1,
            gridColumn: `${control.x + 1} / span ${control.w}`,
            gridRow: `${control.y + 1} / span ${control.h}`,
            minHeight: 0,
            minWidth: 0,
          }}
        >
          <Control control={control} onGesture={onGesture} />
        </Box>
      );
    });
}

export default GridControls;
