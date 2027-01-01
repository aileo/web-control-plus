import React from 'react';
import { Box } from '@mui/material';
import { studSx, tileSx } from '../../../theme/lego';
import type { Size as TileSize } from '../../../core/types';
import { useI18n } from '../../../i18n';

// Render a control size preview inside a selection tile.
export function SizePreview({
  w,
  h,
  hubColor,
}: TileSize & { hubColor?: string }) {
  const unit = 144 / Math.max(w, h);
  return (
    <Box
      aria-hidden="true"
      data-size-preview={`${w}x${h}`}
      sx={{
        ...tileSx(hubColor),
        width: w * unit,
        height: h * unit,
        display: 'grid',
        gridTemplateColumns: `repeat(${w}, 1fr)`,
        gridTemplateRows: `repeat(${h}, 1fr)`,
      }}
    >
      {Array.from({ length: w * h }, (_, index) => (
        <Box
          key={index}
          data-stud
          sx={{ ...studSx, fontSize: Math.max(4, Math.min(12, unit * 0.12)) }}
        />
      ))}
    </Box>
  );
}

// Render a visual representation of a control tile's dimensions.
function Size({ w, h }: TileSize) {
  const { t } = useI18n();
  return (
    <>
      {w} {t(w === 1 ? 'columnOne' : 'columnMany')} x {h}{' '}
      {t(h === 1 ? 'rowOne' : 'rowMany')}
    </>
  );
}

export default Size;
