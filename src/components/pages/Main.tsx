import React, { useEffect, useRef, useState } from 'react';
import {
  AppBar,
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormLabel,
  IconButton,
  Stack,
  TextField,
  Toolbar,
  Tooltip,
} from '@mui/material';
import Settings from '@mui/icons-material/Settings';
import GraphicEq from '@mui/icons-material/GraphicEq';
import Add from '@mui/icons-material/Add';
import Check from '@mui/icons-material/Check';
import { BOARD_COLORS, type BoardColor } from '../../core/board-colors';
import { boardTabColors } from '../../theme/colors';
import {
  useActiveBoards,
  useAddBoard,
  useBoards,
  useRemoveBoard,
  useSelectBoard,
  useSelectedBoardId,
  useUpdateBoardSettings,
  usePrograms,
} from '../../core/hooks';
import { useErrorMessage } from '../../utils/error-message';
import Grid from '../modules/board/Grid';
import { useI18n } from '../../i18n';

const colorOptions = [
  undefined,
  ...(Object.keys(BOARD_COLORS) as BoardColor[]),
];

// Render the main board workspace and its project controls.
function Main() {
  const errorMessage = useErrorMessage();
  const { t } = useI18n();
  const boards = useBoards();
  const selected = useSelectedBoardId();
  const active = useActiveBoards();
  const add = useAddBoard();
  const select = useSelectBoard();
  const updateSettings = useUpdateBoardSettings();
  const remove = useRemoveBoard();
  const programs = usePrograms();
  const board = boards.find((item) => item.id === selected)!;
  const [dialog, setDialog] = useState<'settings' | 'remove' | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState<BoardColor | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const selectedTab = useRef<HTMLDivElement>(null);
  useEffect(() => {
    selectedTab.current?.scrollIntoView?.({
      block: 'nearest',
      inline: 'nearest',
    });
  }, [selected]);
  // Open board settings and remember the element to restore focus to.
  const openSettings = (opener: HTMLElement) => {
    returnFocus.current = opener;
    setName(board.name);
    setColor(board.color);
    setError('');
    setDialog('settings');
  };
  // Remove the currently selected board after its controls are stopped.
  const removeSelected = async () => {
    setBusy(true);
    try {
      await remove(selected);
      const next = boards.find((item) => item.id !== selected);
      returnFocus.current = next
        ? document.getElementById(`tab-${next.id}`)
        : null;
      setDialog(null);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  };
  // Keep keyboard focus movement within the board tab list.
  const onTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % boards.length;
    else if (event.key === 'ArrowLeft')
      next = (index - 1 + boards.length) % boards.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = boards.length - 1;
    else return;
    event.preventDefault();
    select(boards[next].id);
    document.getElementById(`tab-${boards[next].id}`)?.focus();
  };
  // Save the current project through the browser's project storage.
  const save = () => {
    try {
      updateSettings(selected, name, color);
      setDialog(null);
    } catch (cause) {
      setError(cause);
    }
  };
  return (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <AppBar position="static" color="primary" elevation={0}>
        <Toolbar disableGutters variant="dense">
          <Box
            role="tablist"
            aria-label={t('boards')}
            sx={{
              display: 'flex',
              flex: '0 1 auto',
              minWidth: 0,
              overflowX: 'auto',
              alignItems: 'stretch',
            }}
          >
            {boards.map((item, index) => {
              const isSelected = item.id === selected;
              const background = isSelected
                ? 'background.paper'
                : 'transparent';
              const tabColor = item.color && boardTabColors[item.color].main;
              return (
                <Box
                  key={item.id}
                  ref={isSelected ? selectedTab : undefined}
                  role="presentation"
                  sx={{
                    display: 'flex',
                    flexShrink: 0,
                    alignItems: 'center',
                    bgcolor: background,
                    borderBottom: '5px solid',
                    borderBottomColor:
                      tabColor || (isSelected ? 'text.primary' : 'transparent'),
                  }}
                >
                  <ButtonBase
                    role="tab"
                    id={`tab-${item.id}`}
                    aria-controls={`panel-${item.id}`}
                    aria-selected={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => select(item.id)}
                    onKeyDown={(event) => onTabKeyDown(event, index)}
                    sx={{
                      color: 'text.primary',
                      minHeight: 48,
                      minWidth: 90,
                      px: 2,
                      textTransform: 'uppercase',
                      fontSize: '0.875rem',
                      fontWeight: isSelected ? 700 : 500,
                      '&:focus-visible': {
                        outline: '2px solid',
                        outlineOffset: '-3px',
                      },
                    }}
                  >
                    <Box
                      component="span"
                      sx={{
                        display: 'inline-flex',
                        gap: 0.5,
                        alignItems: 'center',
                      }}
                    >
                      <Box
                        component="span"
                        sx={{
                          display: 'grid',
                          maxWidth: { xs: '26vw', sm: 220 },
                          whiteSpace: 'nowrap',
                          '& > span': {
                            gridArea: '1 / 1',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          },
                        }}
                        title={item.name}
                      >
                        {/* Measure both weights to keep tab width stable. */}
                        <Box
                          component="span"
                          aria-hidden="true"
                          sx={{
                            visibility: 'hidden',
                            fontWeight: isSelected ? 500 : 700,
                          }}
                        >
                          {item.name}
                        </Box>
                        <span>{item.name}</span>
                      </Box>
                      {active.has(item.id) && (
                        <GraphicEq
                          role="img"
                          aria-label={t('motorRunning')}
                          titleAccess={t('motorRunning')}
                          fontSize="small"
                        />
                      )}
                    </Box>
                  </ButtonBase>
                  <Box sx={{ width: 30, flexShrink: 0 }}>
                    {isSelected && (
                      <Tooltip title={t('boardSettings')}>
                        <IconButton
                          size="small"
                          sx={{ width: '100%' }}
                          aria-label={t('settingsFor', { name: item.name })}
                          onClick={(event) => openSettings(event.currentTarget)}
                        >
                          <Settings fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </Box>
                </Box>
              );
            })}
          </Box>
          <Tooltip title={t('addBoard')}>
            <IconButton
              aria-label={t('addBoard')}
              color="inherit"
              onClick={add}
              sx={{ flexShrink: 0 }}
            >
              <Add />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>
      <Box
        role="tabpanel"
        id={`panel-${selected}`}
        aria-labelledby={`tab-${selected}`}
        sx={{ flex: 1, minHeight: 0, display: 'flex' }}
      >
        <Grid key={selected} flushTop />
      </Box>
      <Dialog
        open={dialog !== null}
        onClose={() => {
          if (!busy) setDialog(null);
        }}
        disableRestoreFocus
        slotProps={{
          transition: { onExited: () => returnFocus.current?.focus() },
        }}
        aria-labelledby="board-dialog-title"
      >
        <DialogTitle id="board-dialog-title">
          {dialog === 'settings' && t('boardSettings')}
          {dialog === 'remove' && t('removeBoardQuestion')}
        </DialogTitle>
        <DialogContent>
          {dialog === 'remove' ? (
            <DialogContentText>
              {t('removeBoardDescription', { board: board.name })}{' '}
              {error ? errorMessage(error) : ''}
            </DialogContentText>
          ) : (
            <>
              <TextField
                autoFocus
                color="info"
                sx={{
                  '& .MuiInputLabel-root.Mui-focused:not(.Mui-error)': {
                    color: 'text.primary',
                  },
                }}
                label={t('boardName')}
                value={name}
                onChange={(event) => setName(event.target.value)}
                error={Boolean(error)}
                helperText={error ? errorMessage(error) : ''}
                fullWidth
                margin="dense"
              />
              {dialog === 'settings' && (
                <FormControl sx={{ mt: 2 }}>
                  <FormLabel id="board-color-label">{t('tabColor')}</FormLabel>
                  <Stack
                    role="group"
                    aria-labelledby="board-color-label"
                    direction="row"
                    useFlexGap
                    sx={{ flexWrap: 'wrap', gap: 1, mt: 1 }}
                  >
                    {colorOptions.map((key) => {
                      const swatch = key ? boardTabColors[key] : undefined;
                      const label = key
                        ? t(
                            (
                              {
                                red: 'programRed',
                                blue: 'programBlue',
                                green: 'programGreen',
                                purple: 'programPurple',
                              } as const
                            )[key]
                          )
                        : t('default');
                      return (
                        <Button
                          key={label}
                          variant="contained"
                          disableElevation
                          aria-pressed={key === color}
                          onClick={() => setColor(key)}
                          endIcon={key === color ? <Check /> : undefined}
                          sx={{
                            bgcolor: swatch?.main ?? 'secondary.main',
                            color:
                              swatch?.contrastText ?? 'secondary.contrastText',
                            borderRadius: 999,
                            textTransform: 'none',
                            '&:hover': {
                              bgcolor: swatch?.main ?? 'secondary.main',
                              boxShadow: 2,
                            },
                            '&:focus-visible': {
                              outline: '2px solid',
                              outlineColor: 'text.primary',
                              outlineOffset: 2,
                            },
                          }}
                        >
                          {label}
                        </Button>
                      );
                    })}
                  </Stack>
                </FormControl>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions>
          {dialog === 'settings' && (
            <Button
              color="error"
              disabled={boards.length === 1}
              onClick={() => {
                setError('');
                if (
                  board.controlIds.length ||
                  programs.some((program) => program.boardId === board.id)
                )
                  setDialog('remove');
                else void removeSelected();
              }}
            >
              {t('removeBoard')}
            </Button>
          )}
          <Button
            color="inherit"
            disabled={busy}
            onClick={() => setDialog(null)}
          >
            {t('cancel')}
          </Button>
          {dialog === 'remove' ? (
            <Button
              color="error"
              disabled={busy}
              onClick={() => {
                void removeSelected();
              }}
            >
              {t('remove')}
            </Button>
          ) : (
            <Button variant="contained" onClick={save}>
              {t('save')}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default Main;
