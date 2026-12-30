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
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Stop from '@mui/icons-material/Stop';
import Settings from '@mui/icons-material/Settings';
import LinkOff from '@mui/icons-material/LinkOff';
import {
  Blockly,
  configureProgramBlocks,
  connectedProgramToolbox,
  programTheme,
  programToolboxIcons,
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
import errorMessage from '../../../utils/error-message';

export function ProgramEditor({
  program,
  close,
}: {
  program: ProgramRecord;
  close: () => void;
}) {
  const { t, locale } = useI18n();
  const hubs = useHubs();
  const devices = useDevices();
  const states = useProgramStates();
  const update = useUpdateProgram();
  const remove = useRemoveProgram();
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const workspace = useRef<Blockly.WorkspaceSvg | null>(null);
  const toolboxKey = useRef('');
  const [title, setTitle] = useState(program.title);
  const [error, setError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = states.get(program.id)?.running === true;
  const initial = useRef(program);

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
      } else {
        const ws = Blockly.inject(host, {
          theme: programTheme,
          toolbox,
          trashcan: true,
          scrollbars: true,
        });
        workspace.current = ws;
        Blockly.serialization.workspaces.load(initial.current.workspace, ws);
        Blockly.svgResize(ws);
      }
      toolboxKey.current = key;
    } catch (cause) {
      setError(errorMessage(cause));
      workspace.current?.dispose();
      workspace.current = null;
    }
  }, [host, hubs, devices, t, locale]);

  const save = () => {
    try {
      if (!workspace.current) throw new Error(t('programEditorUnavailable'));
      update(
        program.id,
        title,
        Blockly.serialization.workspaces.save(workspace.current)
      );
      close();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };
  const removeTile = async () => {
    setBusy(true);
    setError('');
    try {
      await remove(program.id);
      close();
    } catch (cause) {
      setConfirmRemove(false);
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      onClose={() => {
        if (!busy && !confirmRemove) close();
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
          onChange={(event) => setTitle(event.target.value)}
          margin="dense"
        />
        {running && (
          <Alert severity="info">{t('programStopBeforeEditing')}</Alert>
        )}
        {error && <Alert severity="error">{error}</Alert>}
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
        <Button
          color="error"
          sx={{ mr: 'auto' }}
          disabled={busy}
          onClick={() => setConfirmRemove(true)}
        >
          {t('removeProgram')}
        </Button>
        <Button color="inherit" disabled={busy} onClick={close}>
          {t('cancel')}
        </Button>
        <Button variant="contained" disabled={busy || running} onClick={save}>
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
    </Dialog>
  );
}

export default function ProgramTile({ program }: { program: ProgramRecord }) {
  const { t } = useI18n();
  const hubs = useHubs();
  const states = useProgramStates();
  const start = useStartProgram();
  const stop = useStopProgram();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const state = states.get(program.id);
  let referenced: string[] = [];
  let referenceError = '';
  try {
    referenced = [
      ...new Set(programReferences(program.workspace).map(({ uuid }) => uuid)),
    ];
  } catch (cause) {
    referenceError = errorMessage(cause);
  }
  const invoke = async (action: () => Promise<void>) => {
    setError('');
    try {
      await action();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };
  return (
    <Box
      data-program-id={program.id}
      sx={{
        position: 'relative',
        zIndex: 1,
        gridColumn: `${program.x + 1} / span ${program.w}`,
        gridRow: `${program.y + 1} / span ${program.h}`,
        bgcolor: 'background.paper',
        border: '2px solid',
        borderColor: state?.running ? 'success.main' : 'divider',
        borderRadius: 2,
        p: 1,
        display: 'grid',
        gridTemplateRows: 'minmax(0, 1fr) auto minmax(0, 1fr)',
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      <IconButton
        size="small"
        aria-label={t('settingsFor', { name: program.title })}
        onClick={() => setEditing(true)}
        sx={{ position: 'absolute', top: 2, right: 2, zIndex: 1 }}
      >
        <Settings />
      </IconButton>
      <Box sx={{ minHeight: 0, overflow: 'auto', pr: 4 }}>
        <Typography sx={{ fontWeight: 'bold', overflowWrap: 'anywhere' }}>
          {program.title}
        </Typography>
        {(error || state?.error || referenceError) && (
          <Alert severity="error">
            {error || state?.error || referenceError}
          </Alert>
        )}
      </Box>
      <Box
        sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}
      >
        <IconButton
          size="large"
          color={state?.running ? 'error' : 'success'}
          sx={{
            width: 80,
            height: 80,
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
            <Stop sx={{ fontSize: 56 }} />
          ) : (
            <PlayArrow sx={{ fontSize: 56 }} />
          )}
        </IconButton>
      </Box>
      <Stack
        direction="row"
        sx={{
          gap: 0.5,
          flexWrap: 'wrap',
          alignContent: 'flex-end',
          alignItems: 'flex-end',
          minHeight: 0,
          overflow: 'auto',
        }}
      >
        {referenced.map((uuid) => {
          const hub = hubs.get(uuid);
          const online = hub?.online === true;
          const name = hub?.name ?? uuid;
          const label = online ? name : `${name} (${t('offline')})`;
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
                ...(online ? { bgcolor: hub.color, color: 'black' } : {}),
              }}
            />
          );
        })}
      </Stack>
      {editing && (
        <ProgramEditor program={program} close={() => setEditing(false)} />
      )}
    </Box>
  );
}
