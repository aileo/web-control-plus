import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Switch,
  Typography,
} from '@mui/material';
import {
  useClearProgramLog,
  useHubs,
  useProgramLogs,
} from '../../../core/hooks';
import type { ProgramLogEntry } from '../../../core/hooks/useControls';
import type { ProgramTile as ProgramRecord } from '../../../core/program';
import {
  colorToken,
  programLogStory,
  type StoryLine,
} from '../../../core/program-log-story';
import { useI18n } from '../../../i18n';
import { useErrorMessage } from '../../../utils/error-message';

// Trace hints only used to word the story.
const hiddenDetails = [
  'leftType',
  'rightType',
  'leftName',
  'rightName',
  'type',
  'initial',
];

function StoryText({ text }: { text: string }) {
  // split() yields: text, hex, name, text, hex, name, ..., text
  const parts = text.split(colorToken);
  return (
    <>
      {parts.map((part, index) => {
        // eslint-disable-next-line react/no-array-index-key
        if (index % 3 === 0) return <span key={index}>{part}</span>;
        if (index % 3 === 2) return null;
        return (
          // eslint-disable-next-line react/no-array-index-key
          <Box component="strong" key={index} sx={{ whiteSpace: 'nowrap' }}>
            <Box
              component="span"
              aria-hidden="true"
              sx={{
                display: 'inline-block',
                width: '0.9em',
                height: '0.9em',
                mr: 0.5,
                borderRadius: '50%',
                border: 1,
                borderColor: 'text.secondary',
                bgcolor: part,
                verticalAlign: '-0.1em',
              }}
            />
            {parts[index + 1]}
          </Box>
        );
      })}
    </>
  );
}

function Story({ lines }: { lines: StoryLine[] }) {
  const { t, locale } = useI18n();
  const runs: StoryLine[][] = [];
  lines.forEach((line) => {
    const run = runs[runs.length - 1];
    if (run?.[0].runId === line.runId) run.push(line);
    else runs.push([line]);
  });
  return (
    <>
      {runs.map((run) => (
        <Box component="section" key={run[0].id} sx={{ mb: 2 }}>
          <Typography variant="subtitle2" component="h3">
            {run[0].test ? t('programLogTestRun') : t('programLogRun')} #
            {run[0].runId} ·{' '}
            {new Date(run[0].timestamp).toLocaleTimeString(locale)}
          </Typography>
          <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0 }}>
            {run.map((line) => (
              <Box
                component="li"
                key={line.id}
                sx={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 1,
                  px: 1,
                  py: 0.5,
                  borderRadius: 1,
                  overflowWrap: 'anywhere',
                  ...(line.error
                    ? { bgcolor: 'error.main', color: 'error.contrastText' }
                    : {}),
                }}
              >
                <span aria-hidden="true">{line.icon}</span>
                <Typography variant="body1" component="span">
                  <StoryText text={line.text} />
                  {line.count > 1 && (
                    <Box component="span" sx={{ ml: 1, opacity: 0.7 }}>
                      ×{line.count}
                    </Box>
                  )}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </>
  );
}

function Details({ entries }: { entries: ProgramLogEntry[] }) {
  const { t, locale } = useI18n();
  const describeError = useErrorMessage();
  const labels: Record<string, string> = {
    lifecycle: t('programLogLifecycle'),
    error: t('programLogError'),
    condition: t('programLogCondition'),
    event: t('programLogEvent'),
    variable: t('programLogVariable'),
    sensor: t('programLogSensor'),
    action: t('programLogAction'),
    name: t('programLogName'),
    value: t('programLogValue'),
    status: t('programLogStatus'),
    source: t('programLogSource'),
    uuid: t('programHub'),
    port: t('programLogPort'),
    axis: t('programLogAxis'),
    operator: t('programLogOperator'),
    left: t('programLogLeft'),
    right: t('programLogRight'),
    result: t('programLogResult'),
    branch: t('programLogBranch'),
    else: t('programLogElse'),
    count: t('programLogCount'),
    threshold: t('programLogThreshold'),
    duration: t('programLogDuration'),
    policy: t('programRepeatPolicy'),
  };
  const values: Record<string, string> = {
    attempted: t('programLogAttempted'),
    started: t('programLogStarted'),
    startupComplete: t('programLogStartupComplete'),
    stopped: t('programLogStopped'),
    requested: t('programLogRequested'),
    completed: t('programLogCompleted'),
    reading: t('programLogReading'),
    matched: t('programLogMatched'),
    unmatched: t('programLogUnmatched'),
    waiting: t('programLogWaiting'),
    cancelled: t('programLogCancelled'),
    triggered: t('programLogTriggered'),
    ignored: t('programLogIgnored'),
    queued: t('programLogQueued'),
    restarted: t('programLogRestarted'),
    true: t('programLogTrue'),
    false: t('programLogFalse'),
    IGNORE: t('programIgnore'),
    QUEUE: t('programQueue'),
    PARALLEL: t('programParallel'),
    RESTART: t('programRestart'),
  };
  const kinds: Record<string, string> = {
    color: t('color'),
    distance: t('programDistance'),
    tilt: t('programTilt'),
    rotation: t('programMotorMoves'),
    battery: t('programBattery'),
    current: t('programCurrent'),
    voltage: t('programVoltage'),
    rssi: t('programSignal'),
    attach: t('programAttach'),
    detach: t('programDetach'),
    keyboard: t('programKeyboard'),
    motor: t('programMotor'),
    stop: t('programStopMotor'),
    light: t('programLed'),
    wait: t('programWait'),
  };
  const errorText = (error: unknown) => {
    const translated = describeError(error);
    if (error instanceof Error && error.message !== translated)
      return `${translated} (${error.message})`;
    return translated;
  };
  return (
    <Box component="ol" sx={{ pl: 3, m: 0 }}>
      {entries.map((entry) => (
        <Box
          component="li"
          key={entry.id}
          sx={{ mb: 1, overflowWrap: 'anywhere' }}
        >
          <Typography variant="caption" component="div">
            {new Date(entry.timestamp).toLocaleString(locale)} ·{' '}
            {entry.test ? t('programLogTestRun') : t('programLogRun')} #
            {entry.runId} · {labels[entry.kind]}
          </Typography>
          <Typography variant="body2" component="div">
            {entry.kind === 'error'
              ? errorText(entry.error)
              : Object.entries(entry.data)
                  .filter(([key]) => !hiddenDetails.includes(key))
                  .map(([key, value]) => {
                    let rendered = String(value);
                    if (
                      key === 'status' ||
                      typeof value === 'boolean' ||
                      key === 'policy'
                    )
                      rendered = values[rendered] ?? rendered;
                    if (key === 'event' || key === 'sensor' || key === 'action')
                      rendered = kinds[rendered] ?? rendered;
                    return `${labels[key] ?? key}: ${rendered}`;
                  })
                  .join(' · ')}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export default function ProgramLogDialog({
  program,
  close,
}: {
  program: ProgramRecord;
  close: () => void;
}) {
  const { t, locale } = useI18n();
  const describeError = useErrorMessage();
  const hubs = useHubs();
  const logs = useProgramLogs();
  const clear = useClearProgramLog();
  const log = logs.get(program.id);
  const [details, setDetails] = useState(false);
  const [content, setContent] = useState<HTMLDivElement | null>(null);
  // Follow new lines unless the reader has scrolled up.
  const follow = useRef(true);
  useEffect(() => {
    if (content && follow.current) content.scrollTop = content.scrollHeight;
  }, [content, log, details]);
  return (
    <Dialog
      open
      onClose={close}
      fullWidth
      maxWidth="md"
      aria-labelledby={`${program.id}-log-title`}
    >
      <DialogTitle id={`${program.id}-log-title`}>
        {t('programLogTitle', { name: program.title })}
      </DialogTitle>
      <DialogContent
        dividers
        ref={setContent}
        onScroll={(event: React.UIEvent<HTMLDivElement>) => {
          const box = event.currentTarget;
          follow.current =
            box.scrollHeight - box.scrollTop - box.clientHeight < 24;
        }}
      >
        {Boolean(log?.dropped) && (
          <Typography variant="caption">
            {t('programLogDropped', { count: log!.dropped })}
          </Typography>
        )}
        {!log?.entries.length && (
          <Typography>{t('programLogEmpty')}</Typography>
        )}
        {Boolean(log?.entries.length) && (
          <Box aria-label={t('programLogEntries')} role="log" aria-live="off">
            {details ? (
              <Details entries={log!.entries} />
            ) : (
              <Story
                lines={programLogStory(log!.entries, {
                  t,
                  locale,
                  hubs,
                  describeError,
                })}
              />
            )}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <FormControlLabel
          sx={{ mr: 'auto', ml: 1 }}
          control={
            <Switch
              checked={details}
              onChange={(_event, checked) => setDetails(checked)}
            />
          }
          label={t('programLogDetails')}
        />
        <Button
          onClick={() => clear(program.id)}
          disabled={!log?.entries.length}
        >
          {t('programLogClear')}
        </Button>
        <Button onClick={close}>{t('close')}</Button>
      </DialogActions>
    </Dialog>
  );
}
