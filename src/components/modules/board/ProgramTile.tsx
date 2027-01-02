import React, { useEffect, useRef, useState } from 'react';
import * as english from 'blockly/msg/en';
import * as french from 'blockly/msg/fr';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
  Tooltip,
} from '@mui/material';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Stop from '@mui/icons-material/Stop';
import Settings from '@mui/icons-material/Settings';
import LinkOff from '@mui/icons-material/LinkOff';
import DragIndicator from '@mui/icons-material/DragIndicator';
import OpenInFull from '@mui/icons-material/OpenInFull';
import ErrorOutline from '@mui/icons-material/ErrorOutlineOutlined';
import History from '@mui/icons-material/History';
import { tileSx } from '../../../theme/lego';
import type { StartGesture } from '../../types';
import {
  Blockly,
  configureProgramBlocks,
  connectedProgramToolbox,
  programTheme,
  programToolboxIcons,
  programVariableFlyout,
  removeUnusedProgramVariable,
} from '../../../core/program-blocks';
import palette, { boardTabColors } from '../../../theme/colors';
import { programReferences } from '../../../core/program-runtime';
import type { ProgramTile as ProgramRecord } from '../../../core/program';
import {
  useDevices,
  useHubs,
  useProgramStates,
  useRemoveProgram,
  useStartProgram,
  useStopProgram,
  useUpdateProgram,
} from '../../../core/hooks';
import { useI18n } from '../../../i18n';
import {
  localizableError,
  useErrorMessage,
} from '../../../utils/error-message';
import ProgramLogDialog from './ProgramLogDialog';

export function ProgramEditor({
  program,
  close,
}: {
  program: ProgramRecord;
  close: () => void;
}) {
  const { t, locale } = useI18n();
  const describeError = useErrorMessage();
  const hubs = useHubs();
  const devices = useDevices();
  const states = useProgramStates();
  const update = useUpdateProgram();
  const remove = useRemoveProgram();
  const start = useStartProgram();
  const stop = useStopProgram();
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const workspace = useRef<Blockly.WorkspaceSvg | null>(null);
  const toolboxKey = useRef('');
  const workspaceLocale = useRef(locale);
  const keyboardTarget = useRef<HTMLDivElement | null>(null);
  const mounted = useRef(true);
  const test = useRef<{ owner: object; controller: AbortController } | null>(
    null
  );
  const [title, setTitle] = useState(program.title);
  const [error, setError] = useState<unknown>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [showVariables, setShowVariables] = useState(false);
  const [variableError, setVariableError] = useState<string | null>(null);
  const [, refreshVariables] = useState(0);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const running = states.get(program.id)?.running === true;
  const state = states.get(program.id);
  const hasProgramError = Boolean(state && Object.hasOwn(state, 'error'));
  const locked = testing || stopping;
  const initial = useRef(program);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      test.current?.controller.abort();
    };
  }, []);

  useEffect(() => {
    if (test.current && !busy && !running) {
      test.current.controller.abort();
      test.current = null;
      setTesting(false);
    }
  }, [busy, running]);

  useEffect(
    () => () => {
      workspace.current?.dispose();
      workspace.current = null;
      toolboxKey.current = '';
    },
    [host]
  );

  useEffect(() => {
    if (!host) return;
    const text = t;
    try {
      const translations = locale === 'fr' ? french : english;
      Blockly.setLocale(
        Object.entries(translations).reduce<Record<string, string>>(
          (messages, [key, value]) => {
            if (typeof value === 'string') messages[key] = value;
            return messages;
          },
          {}
        )
      );
      const unavailable = configureProgramBlocks(
        hubs,
        devices,
        {
          motor: text('programMotor'),
          speed: text('speed'),
          stop: text('programStopMotor'),
          led: text('programLed'),
          distance: text('programDistance'),
          color: text('color'),
          colorValue: text('programColorValue'),
          minimumDuration: text('programMinimumDuration'),
          rotation: text('programMotorMoves'),
          battery: text('programBattery'),
          current: text('programCurrent'),
          voltage: text('programVoltage'),
          rssi: text('programSignal'),
          attach: text('programAttach'),
          detach: text('programDetach'),
          tilt: text('programTilt'),
          wait: text('programWait'),
          whileRunning: text('programWhileRunning'),
          unavailable: text('unavailable'),
          red: text('programRed'),
          green: text('programGreen'),
          blue: text('programBlue'),
          yellow: text('programYellow'),
          white: text('programWhite'),
          when: text('programWhen'),
          keyPressed: text('programKeyPressed'),
          keyReleased: text('programKeyReleased'),
          repeatPolicy: text('programRepeatPolicy'),
          ignore: text('programIgnore'),
          queue: text('programQueue'),
          parallel: text('programParallel'),
          restart: text('programRestart'),
          black: text('programBlack'),
          pink: text('programPink'),
          purple: text('programPurple'),
          lightBlue: text('programLightBlue'),
          cyan: text('programCyan'),
          orange: text('programOrange'),
          noColor: text('programNoColor'),
          decrement: text('programDecrement'),
          decrementHint: text('programDecrementHint'),
          removeVariable: text('programRemoveVariable'),
          variableInUse: text('programVariableInUse'),
          variableMissing: text('programVariableMissing'),
          variableReadOnly: text('programVariableReadOnly'),
        },
        programReferences(
          workspace.current
            ? Blockly.serialization.workspaces.save(workspace.current)
            : initial.current.workspace
        )
      );
      const toolbox = connectedProgramToolbox(
        {
          kind: 'categoryToolbox',
          contents: [
            {
              kind: 'program_heading',
              text: text('programEvents'),
              cssconfig: {
                container: 'programToolboxHeading programToolboxHeading-events',
              },
            },
            {
              kind: 'category',
              name: text('programSensors'),
              colour: palette.error.main,
              cssconfig: {
                icon: 'programToolboxIcon programToolboxIcon-sensors',
              },
              contents: [
                { kind: 'block', type: 'wcp_when_color' },
                { kind: 'block', type: 'wcp_when_distance' },
                { kind: 'block', type: 'wcp_when_tilt' },
                { kind: 'block', type: 'wcp_when_rotation' },
              ],
            },
            {
              kind: 'category',
              name: text('programHub'),
              colour: palette.error.main,
              cssconfig: { icon: 'programToolboxIcon programToolboxIcon-hub' },
              contents: [
                { kind: 'block', type: 'wcp_when_battery' },
                { kind: 'block', type: 'wcp_when_current' },
                { kind: 'block', type: 'wcp_when_voltage' },
                { kind: 'block', type: 'wcp_when_rssi' },
                { kind: 'block', type: 'wcp_when_attach' },
                { kind: 'block', type: 'wcp_when_detach' },
              ],
            },
            {
              kind: 'category',
              name: text('programKeyboard'),
              colour: palette.error.main,
              cssconfig: {
                icon: 'programToolboxIcon programToolboxIcon-keyboard',
              },
              contents: [
                { kind: 'block', type: 'wcp_when_keyboard' },
                { kind: 'block', type: 'wcp_when_keyboard_released' },
              ],
            },
            {
              kind: 'program_heading',
              text: text('programActions'),
              cssconfig: {
                container:
                  'programToolboxHeading programToolboxHeading-actions',
              },
            },
            {
              kind: 'category',
              name: text('programMotors'),
              colour: palette.info.main,
              cssconfig: {
                icon: 'programToolboxIcon programToolboxIcon-motors',
              },
              contents: [
                {
                  kind: 'block',
                  type: 'wcp_motor',
                  inputs: {
                    SPEED: {
                      shadow: { type: 'math_number', fields: { NUM: 50 } },
                    },
                  },
                },
                { kind: 'block', type: 'wcp_stop' },
              ],
            },
            {
              kind: 'category',
              name: text('programLights'),
              colour: palette.info.main,
              cssconfig: {
                icon: 'programToolboxIcon programToolboxIcon-lights',
              },
              contents: [{ kind: 'block', type: 'wcp_led' }],
            },
            {
              kind: 'program_heading',
              text: text('programSensors'),
              cssconfig: {
                container:
                  'programToolboxHeading programToolboxHeading-sensors',
              },
            },
            {
              kind: 'category',
              name: text('color'),
              colour: palette.success.main,
              cssconfig: {
                icon: 'programToolboxIcon programToolboxIcon-color',
              },
              contents: [
                { kind: 'block', type: 'wcp_color' },
                { kind: 'block', type: 'wcp_color_value' },
              ],
            },
            {
              kind: 'category',
              name: text('programDistance'),
              colour: palette.success.main,
              cssconfig: {
                icon: 'programToolboxIcon programToolboxIcon-distance',
              },
              contents: [{ kind: 'block', type: 'wcp_distance' }],
            },
            {
              kind: 'category',
              name: text('programTilt'),
              colour: palette.success.main,
              cssconfig: { icon: 'programToolboxIcon programToolboxIcon-tilt' },
              contents: [{ kind: 'block', type: 'wcp_tilt' }],
            },
            {
              kind: 'program_heading',
              text: text('programControl'),
              cssconfig: {
                container:
                  'programToolboxHeading programToolboxHeading-control',
              },
            },
            {
              kind: 'category',
              name: text('programFlow'),
              colour: boardTabColors.purple.main,
              cssconfig: { icon: 'programToolboxIcon programToolboxIcon-flow' },
              contents: [
                {
                  kind: 'block',
                  type: 'controls_repeat_ext',
                  inputs: {
                    TIMES: {
                      shadow: { type: 'math_number', fields: { NUM: 10 } },
                    },
                  },
                },
                { kind: 'block', type: 'wcp_forever' },
                {
                  kind: 'block',
                  type: 'controls_if',
                  extraState: { hasElse: true },
                },
                { kind: 'block', type: 'controls_if' },
              ],
            },
            {
              kind: 'category',
              name: text('programTime'),
              colour: boardTabColors.purple.main,
              cssconfig: { icon: 'programToolboxIcon programToolboxIcon-time' },
              contents: [
                {
                  kind: 'block',
                  type: 'wcp_wait',
                  inputs: {
                    SECONDS: {
                      shadow: { type: 'math_number', fields: { NUM: 1 } },
                    },
                  },
                },
              ],
            },
            {
              kind: 'category',
              name: text('programLogicMath'),
              colour: boardTabColors.purple.main,
              cssconfig: { icon: 'programToolboxIcon programToolboxIcon-math' },
              contents: [
                { kind: 'block', type: 'logic_compare' },
                { kind: 'block', type: 'logic_boolean' },
                { kind: 'block', type: 'math_number' },
                { kind: 'block', type: 'math_arithmetic' },
              ],
            },
            {
              kind: 'category',
              name: text('programVariables'),
              colour: boardTabColors.purple.main,
              cssconfig: {
                icon: 'programToolboxIcon programToolboxIcon-variables',
              },
              custom: 'VARIABLE',
            },
          ],
        },
        unavailable
      );
      const key = JSON.stringify([
        locale,
        [...hubs].map(([uuid, hub]) => [
          uuid,
          hub.name,
          hub.online,
          [...(devices.get(uuid)?.values() ?? [])].map((device) => [
            device.port,
            device.connected,
            device.type.num,
            device.connectionId,
            device.servoDriver?.kind,
          ]),
        ]),
      ]);
      if (workspace.current) {
        if (toolboxKey.current !== key)
          workspace.current.updateToolbox(toolbox);
        if (workspaceLocale.current !== locale) {
          const ws = workspace.current;
          const draft = Blockly.serialization.workspaces.save(ws);
          const undo = [...ws.getUndoStack()];
          const redo = [...ws.getRedoStack()];
          Blockly.Events.disable();
          try {
            Blockly.serialization.workspaces.load(draft, ws);
            ws.getUndoStack().splice(0, ws.getUndoStack().length, ...undo);
            ws.getRedoStack().splice(0, ws.getRedoStack().length, ...redo);
          } finally {
            Blockly.Events.enable();
          }
        }
      } else {
        const ws = Blockly.inject(host, {
          theme: programTheme,
          toolbox,
          sounds: typeof window.AudioContext === 'function',
          trashcan: true,
          scrollbars: true,
        });
        workspace.current = ws;
        ws.registerToolboxCategoryCallback('VARIABLE', programVariableFlyout);
        ws.registerButtonCallback('WCP_REMOVE_VARIABLE', () => {
          if (ws.isReadOnly()) return;
          setVariableError(null);
          setShowVariables(true);
        });
        Blockly.serialization.workspaces.load(initial.current.workspace, ws);
        Blockly.svgResize(ws);
      }
      if (locked) workspace.current.hideComponents();
      workspace.current.setIsReadOnly(locked);
      workspaceLocale.current = locale;
      toolboxKey.current = key;
    } catch (cause) {
      setError(cause);
      workspace.current?.dispose();
      workspace.current = null;
    }
  }, [host, hubs, devices, t, locale, locked]);

  const stopTest = async () => {
    const { current } = test;
    if (!current) return;
    setBusy(true);
    setStopping(true);
    current.controller.abort();
    try {
      await stop(program.id, { owner: current.owner });
    } finally {
      if (test.current === current) test.current = null;
      if (mounted.current) {
        setTesting(false);
        setStopping(false);
        setBusy(false);
      }
    }
  };
  const closeEditor = async () => {
    try {
      await stopTest();
      if (mounted.current) close();
    } catch (cause) {
      if (mounted.current) setError(cause);
    }
  };
  const runTest = async () => {
    if (test.current || busy || running) return;
    const current = { owner: {}, controller: new AbortController() };
    test.current = current;
    setBusy(true);
    setTesting(true);
    setError(null);
    try {
      if (!workspace.current)
        throw localizableError('programEditorUnavailable');
      const draft = Blockly.serialization.workspaces.save(workspace.current);
      workspace.current.hideComponents();
      workspace.current.setIsReadOnly(true);
      await start(program.id, {
        workspace: draft,
        owner: current.owner,
        signal: current.controller.signal,
        ...(keyboardTarget.current
          ? { keyboardTarget: keyboardTarget.current }
          : {}),
      });
    } catch (cause) {
      current.controller.abort();
      if (test.current === current) test.current = null;
      if (mounted.current) {
        workspace.current?.setIsReadOnly(false);
        setTesting(false);
        setError(cause);
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const save = () => {
    if (busy || running || locked) return;
    try {
      if (!workspace.current)
        throw localizableError('programEditorUnavailable');
      update(
        program.id,
        title,
        Blockly.serialization.workspaces.save(workspace.current)
      );
      close();
    } catch (cause) {
      setError(cause);
    }
  };
  const removeTile = async () => {
    setBusy(true);
    setError(null);
    try {
      await remove(program.id);
      close();
    } catch (cause) {
      setConfirmRemove(false);
      setError(cause);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      onClose={() => {
        if (!busy && !confirmRemove) void closeEditor();
      }}
      fullWidth
      maxWidth="lg"
      aria-labelledby="program-editor-title"
    >
      <DialogTitle id="program-editor-title">{t('programEditor')}</DialogTitle>
      <DialogContent dividers>
        <TextField
          fullWidth
          label={t('title')}
          value={title}
          disabled={busy || locked}
          onChange={(event) => setTitle(event.target.value)}
          margin="dense"
        />
        {running && !testing && (
          <Alert severity="info">{t('programStopBeforeEditing')}</Alert>
        )}
        <Alert severity={testing ? 'info' : 'warning'} sx={{ mt: 1 }}>
          {testing ? t('programTestingDraft') : t('programTestSafety')}
          {locked && ` ${t('programTestLocked')}`}
        </Alert>
        {(error !== null || hasProgramError) && (
          <Alert severity="error">
            {describeError(error !== null ? error : state?.error)}
          </Alert>
        )}
        <Box
          ref={keyboardTarget}
          role="group"
          tabIndex={testing && !stopping ? 0 : -1}
          aria-label={t('programTestKeyboard')}
          aria-describedby="program-test-keyboard-hint"
          sx={{
            mt: 1,
            p: 1.5,
            border: '1px dashed',
            borderColor: 'divider',
            borderRadius: 1,
            '&:focus-visible': {
              outline: '2px solid',
              outlineColor: 'primary.main',
            },
          }}
        >
          <Typography id="program-test-keyboard-hint" variant="body2">
            {t('programTestKeyboardHint')}
          </Typography>
        </Box>
        <Box
          ref={setHost}
          sx={{
            height: 'min(60vh, 550px)',
            width: '100%',
            mt: 2,
            overflow: 'hidden',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            '& .blocklyToolbox': {
              backgroundColor: 'secondary.main',
              fontFamily: 'inherit',
              padding: '8px 0',
              boxSizing: 'border-box',
              overflowY: 'auto',
              overscrollBehavior: 'contain',
            },
            '& .blocklyToolboxCategory': {
              borderRadius: 1,
              height: 'auto',
              minHeight: 34,
              display: 'flex',
              alignItems: 'center',
            },
            '& .blocklyToolboxCategoryLabel': {
              fontFamily: 'inherit',
              fontSize: 14,
            },
            '& .blocklyTreeRowContentContainer': {
              display: 'flex',
              alignItems: 'center',
            },
            '& .programToolboxHeading': {
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              px: 1.5,
              py: 0.75,
              mt: 1,
              fontSize: 12,
              fontWeight: 700,
              textTransform: 'uppercase',
              color: 'text.secondary',
              cursor: 'default',
            },
            '& .programToolboxHeading:first-child': { mt: 0 },
            '& .programToolboxIcon, & .programToolboxHeading::before': {
              content: '""',
              display: 'inline-block',
              width: 18,
              height: 18,
              flexShrink: 0,
              backgroundColor: 'currentColor',
              maskSize: 'contain',
              maskRepeat: 'no-repeat',
              maskPosition: 'center',
            },
            '& .programToolboxIcon': { mx: 1 },
            ...Object.fromEntries(
              Object.entries(programToolboxIcons).map(([name, url]) => [
                `& .programToolboxIcon-${name}, ` +
                  `& .programToolboxHeading-${name}::before`,
                { maskImage: `url("${url}")` },
              ])
            ),
          }}
        />
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap' }}>
        <Button startIcon={<History />} onClick={() => setShowLog(true)}>
          {t('programLogOpen')}
        </Button>
        <Button
          color="error"
          sx={{ mr: 'auto' }}
          disabled={busy || locked}
          onClick={() => setConfirmRemove(true)}
        >
          {t('removeProgram')}
        </Button>
        <Button
          color="inherit"
          disabled={busy}
          onClick={() => {
            void closeEditor();
          }}
        >
          {t('cancel')}
        </Button>
        {testing || stopping ? (
          <Button
            color="error"
            startIcon={<Stop />}
            disabled={stopping}
            onClick={() => {
              void stopTest().catch(setError);
            }}
          >
            {stopping ? t('programTestStopping') : t('programStopTest')}
          </Button>
        ) : (
          <Button
            startIcon={<PlayArrow />}
            disabled={busy || running}
            onClick={() => {
              void runTest();
            }}
          >
            {t('programTest')}
          </Button>
        )}
        <Button
          variant="contained"
          disabled={busy || running || locked}
          onClick={save}
        >
          {t('save')}
        </Button>
      </DialogActions>
      <Dialog
        open={confirmRemove}
        onClose={() => {
          if (!busy) setConfirmRemove(false);
        }}
        aria-labelledby="remove-program-title"
      >
        <DialogTitle id="remove-program-title">
          {t('removeProgramQuestion')}
        </DialogTitle>
        <DialogActions>
          <Button disabled={busy} onClick={() => setConfirmRemove(false)}>
            {t('cancel')}
          </Button>
          <Button
            color="error"
            disabled={busy}
            onClick={() => {
              void removeTile();
            }}
          >
            {t('remove')}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={showVariables}
        onClose={() => setShowVariables(false)}
        aria-labelledby="remove-variable-title"
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle id="remove-variable-title">
          {t('programRemoveVariable')}
        </DialogTitle>
        <DialogContent dividers>
          {variableError && <Alert severity="error">{variableError}</Alert>}
          {!workspace.current?.getVariableMap().getAllVariables().length && (
            <Typography>{t('programNoVariables')}</Typography>
          )}
          {workspace.current
            ?.getVariableMap()
            .getAllVariables()
            .map((variable) => {
              const used =
                Blockly.Variables.getVariableUsesById(
                  workspace.current!,
                  variable.getId()
                ).length > 0;
              return (
                <Box
                  key={variable.getId()}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                >
                  <Typography sx={{ flex: 1, overflowWrap: 'anywhere' }}>
                    {variable.getName()}
                    {used && ` (${t('programVariableUsed')})`}
                  </Typography>
                  <Button
                    disabled={used || locked}
                    aria-label={t('programRemoveNamedVariable', {
                      name: variable.getName(),
                    })}
                    onClick={() => {
                      if (!workspace.current) {
                        setVariableError(t('programVariableMissing'));
                        return;
                      }
                      const result = removeUnusedProgramVariable(
                        workspace.current,
                        variable.getId()
                      );
                      if (result === 'deleted') {
                        setVariableError(null);
                        refreshVariables((previous) => previous + 1);
                        workspace.current.refreshToolboxSelection();
                      } else if (result === 'used')
                        setVariableError(t('programVariableInUse'));
                      else if (result === 'readonly')
                        setVariableError(t('programVariableReadOnly'));
                      else setVariableError(t('programVariableMissing'));
                    }}
                  >
                    {t('remove')}
                  </Button>
                </Box>
              );
            })}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowVariables(false)}>{t('close')}</Button>
        </DialogActions>
      </Dialog>
      {showLog && (
        <ProgramLogDialog program={program} close={() => setShowLog(false)} />
      )}
    </Dialog>
  );
}

export default function ProgramTile({
  program,
  onGesture,
}: {
  program: ProgramRecord;
  onGesture?: StartGesture<ProgramRecord>;
}) {
  const { t } = useI18n();
  const describeError = useErrorMessage();
  const hubs = useHubs();
  const states = useProgramStates();
  const start = useStartProgram();
  const stop = useStopProgram();
  const [editing, setEditing] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const state = states.get(program.id);
  const hasProgramError = Boolean(state && Object.hasOwn(state, 'error'));
  const compact = program.w === 1;
  let referenced: string[] = [];
  let referenceError: unknown = null;
  try {
    referenced = [
      ...new Set(programReferences(program.workspace).map(({ uuid }) => uuid)),
    ];
  } catch (cause) {
    referenceError = cause;
  }
  const actionError = error !== null ? error : state?.error;
  const displayedError =
    error !== null || hasProgramError ? actionError : referenceError;
  const invoke = async (action: () => Promise<void>) => {
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(cause);
    }
  };
  return (
    <Paper
      component="section"
      variant="outlined"
      aria-labelledby={`${program.id}-title`}
      data-program-id={program.id}
      sx={{
        ...tileSx(),
        position: 'relative',
        zIndex: 1,
        gridColumn: `${program.x + 1} / span ${program.w}`,
        gridRow: `${program.y + 1} / span ${program.h}`,
        ...(state?.running ? { borderColor: 'success.main' } : {}),
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{ display: 'flex', alignItems: 'center', minWidth: 0, px: 0.25 }}
      >
        <Tooltip disableInteractive title={t('dragToMove')}>
          <Box
            component="span"
            role="img"
            aria-label={t('moveNamed', { name: program.title })}
            onPointerDown={(event) => onGesture?.(event, program, 'move')}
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
        <Tooltip title={program.title} describeChild>
          <Typography
            id={`${program.id}-title`}
            variant="caption"
            noWrap
            sx={{ flex: 1, fontWeight: 'bold' }}
          >
            {program.title}
          </Typography>
        </Tooltip>
        <Tooltip title={t('programLogFor', { name: program.title })}>
          <IconButton
            size="small"
            aria-label={t('programLogFor', { name: program.title })}
            onClick={() => setShowLog(true)}
          >
            <History fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title={t('settingsFor', { name: program.title })}>
          <IconButton
            size="small"
            aria-label={t('settingsFor', { name: program.title })}
            onClick={() => setEditing(true)}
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
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 0.5,
          px: 0.75,
          py: 0.25,
        }}
      >
        {(error !== null || hasProgramError || referenceError !== null) &&
          (compact ? (
            <Tooltip title={describeError(displayedError)}>
              <Box
                role="alert"
                tabIndex={0}
                aria-label={describeError(displayedError)}
                sx={{ color: 'error.main', display: 'flex' }}
              >
                <ErrorOutline fontSize="small" />
              </Box>
            </Tooltip>
          ) : (
            <Alert severity="error">{describeError(displayedError)}</Alert>
          ))}
        <IconButton
          size="large"
          color={state?.running ? 'error' : 'success'}
          sx={{
            width: compact ? 48 : 80,
            height: compact ? 48 : 80,
            flexShrink: 0,
            bgcolor: state?.running ? 'error.main' : 'success.main',
            color: state?.running
              ? 'error.contrastText'
              : 'success.contrastText',
            '&:hover': {
              bgcolor: state?.running ? 'error.dark' : 'success.dark',
            },
          }}
          aria-label={state?.running ? t('programStop') : t('programRun')}
          onClick={() => {
            void invoke(() =>
              state?.running ? stop(program.id) : start(program.id)
            );
          }}
        >
          {state?.running ? (
            <Stop sx={{ fontSize: compact ? 32 : 56 }} />
          ) : (
            <PlayArrow sx={{ fontSize: compact ? 32 : 56 }} />
          )}
        </IconButton>
      </Box>
      <Box
        sx={{ display: 'flex', alignItems: 'center', minWidth: 0, pl: 0.75 }}
      >
        <Stack
          direction="row"
          sx={{
            gap: 0.5,
            flex: 1,
            minWidth: 0,
            alignItems: 'center',
            overflow: 'auto',
          }}
        >
          {referenced.map((uuid) => {
            const hub = hubs.get(uuid);
            const online = hub?.online === true;
            const name = hub?.name ?? uuid;
            const label = online ? name : `${name} (${t('offline')})`;
            if (compact)
              return (
                <Tooltip key={uuid} title={label}>
                  <Box
                    component="span"
                    role="img"
                    tabIndex={0}
                    aria-label={label}
                    sx={{
                      flexShrink: 0,
                      width: 12,
                      height: 12,
                      borderRadius: '50%',
                      bgcolor: online ? hub.color : 'error.main',
                      border: '1px solid',
                      borderColor: 'text.secondary',
                      display: 'inline-flex',
                    }}
                  >
                    {!online && (
                      <LinkOff sx={{ fontSize: 10, color: 'white' }} />
                    )}
                  </Box>
                </Tooltip>
              );
            return (
              <Chip
                key={uuid}
                size="small"
                label={label}
                title={label}
                icon={online ? undefined : <LinkOff />}
                color={online ? 'default' : 'error'}
                variant={online ? 'filled' : 'outlined'}
                sx={{
                  maxWidth: '100%',
                  flexShrink: 0,
                  ...(online ? { bgcolor: hub.color, color: 'black' } : {}),
                }}
              />
            );
          })}
        </Stack>
        <Tooltip disableInteractive title={t('dragToResize')}>
          <Box
            component="span"
            role="img"
            aria-label={t('resizeNamed', { name: program.title })}
            onPointerDown={(event) => onGesture?.(event, program, 'resize')}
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
      {editing && (
        <ProgramEditor program={program} close={() => setEditing(false)} />
      )}
      {showLog && (
        <ProgramLogDialog program={program} close={() => setShowLog(false)} />
      )}
    </Paper>
  );
}
