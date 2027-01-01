import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button } from '@mui/material';
import {
  useControls,
  useBoardOccupancy,
  useBoardInstructions,
  useControlsError,
  useClearControlsError,
  useRetryControls,
  useUpdateControl,
  useUpdateProgramLayout,
  usePostMessage,
  usePrograms,
  useSelectedBoardId,
} from '../../../core/hooks';
import {
  BOARD_COLUMNS,
  BOARD_ROWS,
  canPlace,
  findSpace,
  snapSize,
  snapToSize,
} from '../../../core/control-layout';
import GridLayout from './GridLayout';
import GridControls from './GridControls';
import BoardInstructions from './BoardInstructions';
import { programSizes, type ProgramTile } from '../../../core/program';
import type { Control, Rect } from '../../../core/types';
import type { LayoutGesture, LayoutPreview, StartGesture } from '../../types';
import { useErrorMessage } from '../../../utils/error-message';
import { useI18n } from '../../../i18n';

type LayoutTarget =
  { type: 'control'; tile: Control } | { type: 'program'; tile: ProgramTile };
type Gesture = {
  kind: LayoutGesture;
  target: LayoutTarget;
  boardId: string;
  origin: { x: number; y: number };
  pointerId: number;
  element: HTMLElement;
};
const rectangleKeys = ['x', 'y', 'w', 'h'] as const;

// Render the board and coordinate pointer-based control layout gestures.
function Grid({ flushTop = false }: { flushTop?: boolean }) {
  const errorMessage = useErrorMessage();
  const { t } = useI18n();
  const controls = useControls();
  const occupancy = useBoardOccupancy();
  const instructions = useBoardInstructions();
  const error = useControlsError();
  const clearError = useClearControlsError();
  const retry = useRetryControls();
  const update = useUpdateControl();
  const updateProgramLayout = useUpdateProgramLayout();
  const postMessage = usePostMessage();
  const programs = usePrograms();
  const selectedBoard = useSelectedBoardId();
  const board = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const mounted = useRef(false);
  const [preview, setPreview] = useState<LayoutPreview | null>(null);

  // Cancel the active layout gesture and release its pointer.
  const cancel = useCallback((event?: React.PointerEvent<HTMLElement>) => {
    const active = gesture.current;
    if (event && active && event.pointerId !== active.pointerId) return;
    gesture.current = null;
    setPreview(null);
    if (active && active.element.hasPointerCapture?.(active.pointerId)) {
      active.element.releasePointerCapture(active.pointerId);
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    // Cancel a drag when the pointer leaves the grid.
    const leave = () => cancel();
    window.addEventListener('blur', leave);
    return () => {
      mounted.current = false;
      gesture.current = null;
      window.removeEventListener('blur', leave);
    };
  }, [cancel]);
  useEffect(() => {
    const active = gesture.current;
    if (
      active &&
      (active.boardId !== selectedBoard ||
        (active.target.type === 'control'
          ? !controls.has(active.target.tile.id)
          : !programs.some(
              (program) =>
                program.id === active.target.tile.id &&
                program.boardId === selectedBoard
            )))
    )
      cancel();
  }, [controls, programs, selectedBoard, cancel]);

  // Convert a pointer event into grid coordinates.
  const point = (event: React.PointerEvent<HTMLElement>) => {
    const rect = board.current!.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / (rect.width / BOARD_COLUMNS),
      y: (event.clientY - rect.top) / (rect.height / BOARD_ROWS),
    };
  };
  // Capture the control and pointer at the start of a layout gesture.
  const start = (
    event: React.PointerEvent<HTMLElement>,
    target: LayoutTarget,
    kind: LayoutGesture
  ) => {
    if (event.button !== 0 || !event.isPrimary || gesture.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    gesture.current = {
      kind,
      target,
      boardId: selectedBoard,
      origin: point(event),
      pointerId: event.pointerId,
      element: event.currentTarget,
    };
    setPreview({ id: target.tile.id, rect: target.tile, valid: true });
  };
  const startControl: StartGesture = (event, tile, kind) =>
    start(event, { type: 'control', tile }, kind);
  const startProgram: StartGesture<ProgramTile> = (event, tile, kind) =>
    start(event, { type: 'program', tile }, kind);
  // Calculate the proposed control placement for the active pointer.
  const candidate = (
    event: React.PointerEvent<HTMLElement>
  ): LayoutPreview | null => {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return null;
    const position = point(event);
    const dx = position.x - active.origin.x;
    const dy = position.y - active.origin.y;
    const { target, kind } = active;
    const control = target.tile;
    const rect: Rect =
      kind === 'move'
        ? {
            x: control.x + Math.round(dx),
            y: control.y + Math.round(dy),
            w: control.w,
            h: control.h,
          }
        : {
            x: control.x,
            y: control.y,
            ...(target.type === 'control'
              ? snapSize(target.tile.type, control.w + dx, control.h + dy)
              : snapToSize(programSizes, control.w + dx, control.h + dy)),
          };
    return {
      id: control.id,
      rect,
      valid: canPlace(occupancy, rect, control.id),
    };
  };
  // Update the active layout preview while a pointer moves.
  const move = (event: React.PointerEvent<HTMLElement>) => {
    const next = candidate(event);
    if (next) setPreview(next);
  };
  // Apply a completed move or resize to the selected control.
  const apply = async (active: Gesture, next: LayoutPreview) => {
    cancel();
    const current =
      active.target.type === 'control'
        ? controls.get(active.target.tile.id)
        : programs.find((program) => program.id === active.target.tile.id);
    if (
      !current ||
      active.boardId !== selectedBoard ||
      rectangleKeys.some((key) => current[key] !== active.target.tile[key])
    ) {
      postMessage({
        level: 'warning',
        text: t(
          active.target.type === 'control' ? 'controlChanged' : 'programChanged'
        ),
      });
      return;
    }
    if (!next.valid) {
      postMessage({
        level: 'warning',
        text: t('spaceOccupied'),
      });
      return;
    }
    if (rectangleKeys.every((key) => current[key] === next.rect[key])) return;
    try {
      if (active.target.type === 'control') await update(next.id, next.rect);
      else updateProgramLayout(next.id, next.rect, active.target.tile);
      if (mounted.current)
        postMessage({
          level: 'success',
          text: t(active.kind === 'move' ? 'controlMoved' : 'controlResized', {
            name: current.title,
          }),
        });
    } catch (cause) {
      if (mounted.current)
        postMessage({
          level: 'error',
          text: errorMessage(cause),
        });
    }
  };
  // Commit or cancel a pointer gesture when it ends.
  const finish = (event: React.PointerEvent<HTMLElement>) => {
    const active = gesture.current;
    const next = candidate(event);
    if (active && next) apply(active, next);
  };
  const full = !findSpace(occupancy, { w: 1, h: 1 });
  return (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        px: { xs: 1, sm: 2 },
        pb: { xs: 1, sm: 2 },
        pt: flushTop ? 0 : { xs: 1, sm: 2 },
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {full && (
        <Alert severity="warning" sx={{ mb: 1 }}>
          {t('boardFull')}{' '}
          {t(instructions ? 'boardFullHelp' : 'boardFullRemove')}
        </Alert>
      )}
      {Boolean(error) && (
        <Alert
          severity="error"
          onClose={clearError}
          sx={{ mb: 1 }}
          action={
            <Button color="inherit" size="small" onClick={retry}>
              {t('retrySensors')}
            </Button>
          }
        >
          {errorMessage(error)}
        </Alert>
      )}
      <GridLayout
        boardRef={board}
        alignTop={flushTop}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={cancel}
      >
        <BoardInstructions boardRef={board} />
        <GridControls
          controls={controls}
          onGesture={startControl}
          programs={programs.filter(
            (program) => program.boardId === selectedBoard
          )}
          onProgramGesture={startProgram}
        />
        {preview && (
          <Box
            data-layout-preview={preview.valid ? 'valid' : 'invalid'}
            aria-hidden="true"
            sx={{
              pointerEvents: 'none',
              zIndex: 2,
              position: 'absolute',
              left: `${(preview.rect.x * 100) / BOARD_COLUMNS}%`,
              top: `${(preview.rect.y * 100) / BOARD_ROWS}%`,
              width: `${(preview.rect.w * 100) / BOARD_COLUMNS}%`,
              height: `${(preview.rect.h * 100) / BOARD_ROWS}%`,
              border: '3px dashed',
              borderColor: preview.valid ? 'primary.main' : 'error.main',
              bgcolor: preview.valid ? 'action.selected' : 'action.hover',
            }}
          />
        )}
      </GridLayout>
    </Box>
  );
}

export default Grid;
