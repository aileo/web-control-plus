import React, { useCallback, useEffect, useRef } from 'react';
import { Box, Tooltip, Typography } from '@mui/material';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import ArrowDownward from '@mui/icons-material/ArrowDownward';
import ArrowForward from '@mui/icons-material/ArrowForward';
import ArrowBack from '@mui/icons-material/ArrowBack';
import StopIcon from '@mui/icons-material/Stop';
import { useMotorControl, usePositionControl } from '../../../core/hooks';
import { legoColors } from '../../../theme/lego';
import Error from '../shared/Error';
import useServoRelease from '../shared/useServoRelease';
import type { ControlOf } from '../../../core/types';
import { useI18n } from '../../../i18n';

// Render the directional buttons for a motor control.
export function ArrowsFace({
  vertical = false,
  speed = 0,
  runSpeed = 100,
  stopOnRelease = true,
  preview = false,
  servo = false,
  available = true,
  getButtonProps,
}: {
  vertical?: boolean;
  speed?: number;
  runSpeed?: number;
  stopOnRelease?: boolean;
  preview?: boolean;
  servo?: boolean;
  available?: boolean;
  getButtonProps?: (
    value: number
  ) => React.ButtonHTMLAttributes<HTMLButtonElement>;
}) {
  const { t } = useI18n();
  const directions = vertical
    ? [
        { label: t('forward'), value: runSpeed, Icon: ArrowUpward },
        { label: t('stopControl'), value: 0, Icon: StopIcon },
        { label: t('backward'), value: -runSpeed, Icon: ArrowDownward },
      ]
    : [
        { label: t('backward'), value: -runSpeed, Icon: ArrowBack },
        { label: t('stopControl'), value: 0, Icon: StopIcon },
        { label: t('forward'), value: runSpeed, Icon: ArrowForward },
      ];
  return (
    <Box
      sx={{
        width: '100%',
        height: '100%',
        display: 'flex',
        minHeight: vertical ? 132 : 44,
        minWidth: 44,
        containerType: 'size',
        '--arrow-size': vertical
          ? 'min(100cqw, calc(100cqh / 3))'
          : 'min(calc(100cqw / 3), 100cqh)',
        flexDirection: vertical ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 0,
      }}
    >
      {directions.map(({ label, value, Icon }, index) => {
        let background = 'success.main';
        if (value === 0)
          background = stopOnRelease
            ? 'action.disabledBackground'
            : legoColors.red;
        else if (speed * value > 0) background = 'success.dark';
        let action = t(stopOnRelease ? 'holdToGo' : 'go');
        if (servo) action = t('moveTo');
        const face = (
          <Box
            component={preview ? 'span' : 'button'}
            type={preview ? undefined : 'button'}
            aria-label={preview ? undefined : label}
            disabled={preview ? undefined : !available}
            {...getButtonProps?.(value)}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              width: 'var(--arrow-size)',
              height: 'var(--arrow-size)',
              minWidth: 44,
              minHeight: 44,
              boxSizing: 'border-box',
              p: 0,
              border: `2px solid ${legoColors.dark}`,
              borderLeftWidth: !vertical && index > 0 ? 0 : undefined,
              borderTopWidth: vertical && index > 0 ? 0 : undefined,
              borderRadius: vertical
                ? ['8px 8px 0 0', 0, '0 0 8px 8px'][index]
                : ['8px 0 0 8px', 0, '0 8px 8px 0'][index],
              bgcolor: background,
              color:
                value === 0 && stopOnRelease
                  ? 'text.secondary'
                  : legoColors.light,
              boxShadow:
                speed * value > 0
                  ? `inset 0 0 0 2px ${legoColors.dark}`
                  : undefined,
              touchAction: 'none',
              position: 'relative',
              cursor: preview ? undefined : 'pointer',
              '&:focus-visible': {
                zIndex: 1,
                outline: `3px solid ${legoColors.dark}`,
                outlineOffset: 2,
              },
              ...(!preview && {
                '&:hover': {
                  bgcolor: value === 0 ? background : 'success.dark',
                },
                '&:active': {
                  bgcolor: value === 0 ? background : 'success.dark',
                },
              }),
            }}
          >
            <Icon
              sx={{ fontSize: 'max(28px, calc(var(--arrow-size) * 0.6))' }}
            />
          </Box>
        );
        return preview ? (
          <React.Fragment key={label}>{face}</React.Fragment>
        ) : (
          <Tooltip
            disableInteractive
            key={label}
            title={
              value === 0 ? t('stopMotor') : `${action} ${label.toLowerCase()}`
            }
          >
            {face}
          </Tooltip>
        );
      })}
    </Box>
  );
}

function SpeedArrows({ control }: { control: ControlOf<'arrows'> }) {
  const { speed, command, error, available, connectionId } = useMotorControl(
    control.id
  );
  type Live = {
    available: boolean;
    connectionId: number | undefined;
    uuid: string;
    port: string;
  };
  type Held = Live & {
    source: 'pointer' | 'keyboard';
    pointerId?: number;
    key?: string;
    stopOnRelease: boolean;
  };
  const held = useRef<Held | null>(null);
  const live = useRef<Live>({
    available,
    connectionId,
    uuid: control.uuid,
    port: control.port,
  });
  live.current = {
    available,
    connectionId,
    uuid: control.uuid,
    port: control.port,
  };
  const vertical = control.w < control.h;
  // Release the held motor command when its captured policy permits.
  const release = useCallback(
    (force = false) => {
      const active = held.current;
      held.current = null;
      if (
        active &&
        (force || active.stopOnRelease) &&
        live.current.available &&
        active.connectionId === live.current.connectionId &&
        active.uuid === live.current.uuid &&
        active.port === live.current.port
      )
        command(0, true);
    },
    [command]
  );
  useEffect(() => {
    // Stop the motor when a held pointer leaves its button.
    const leave = () => release(true);
    // Release active motor commands before changing boards.
    const switchBoard = () => release();
    window.addEventListener('blur', leave);
    window.addEventListener('board-input-release', switchBoard);
    return () => {
      held.current = null;
      window.removeEventListener('blur', leave);
      window.removeEventListener('board-input-release', switchBoard);
    };
  }, [release, connectionId, available, control.uuid, control.port]);
  // Start a motor command from a pointer or keyboard activation.
  const press = (
    event:
      | React.PointerEvent<HTMLButtonElement>
      | React.KeyboardEvent<HTMLButtonElement>,
    value: number,
    source: Held['source']
  ) => {
    if (!available || held.current) return;
    if ('pointerId' in event && (event.button !== 0 || !event.isPrimary))
      return;
    if ('key' in event && (![' ', 'Enter'].includes(event.key) || event.repeat))
      return;
    event.preventDefault();
    if ('pointerId' in event) {
      event.currentTarget.focus();
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    held.current = {
      ...live.current,
      source,
      pointerId: 'pointerId' in event ? event.pointerId : undefined,
      key: 'key' in event ? event.key : undefined,
      stopOnRelease: control.options.stopOnRelease,
    };
    command(value);
  };
  // Release the motor command owned by the active pointer.
  const releasePointer = (
    event: React.PointerEvent<HTMLButtonElement>,
    force = false
  ) => {
    if (
      held.current?.source === 'pointer' &&
      held.current.pointerId === event.pointerId
    )
      release(force);
  };
  // Stop a motor when its keyboard activation is released.
  const releaseKey = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (held.current?.source === 'keyboard' && held.current.key === event.key) {
      event.preventDefault();
      release();
    }
  };
  return (
    <Box
      sx={{
        height: '100%',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <ArrowsFace
          vertical={vertical}
          speed={speed}
          runSpeed={control.options.speed}
          stopOnRelease={control.options.stopOnRelease}
          available={available}
          getButtonProps={(value) =>
            value === 0
              ? {
                  onClick: () => {
                    held.current = null;
                    command(0);
                  },
                }
              : {
                  onPointerDown: (event) => press(event, value, 'pointer'),
                  onPointerUp: releasePointer,
                  onPointerCancel: (event) => releasePointer(event, true),
                  onLostPointerCapture: (event) => releasePointer(event, true),
                  onKeyDown: (event) => press(event, value, 'keyboard'),
                  onKeyUp: releaseKey,
                  onBlur: () => release(),
                }
          }
        />
      </Box>
      <Typography variant="caption" aria-live="polite" align="center">
        {speed}%
      </Typography>
      <Error error={error} />
    </Box>
  );
}

function ServoArrows({ control }: { control: ControlOf<'arrows'> }) {
  const { t } = useI18n();
  const {
    state,
    reference,
    available,
    ready,
    move,
    center,
    step,
    stop,
    error,
  } = usePositionControl(control.id, true);
  const isStep = control.options.mode === 'step';
  const autoReturn = !isStep && control.options.autoReturnToCenter;
  const release = useServoRelease(autoReturn, reference, center);
  const activate = (value: number) => {
    if (value === 0) {
      release.clear();
      void stop();
    } else if (isStep) void step(value < 0 ? -1 : 1);
    else void move(value < 0 ? 0 : 1);
  };
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <ArrowsFace
          vertical={control.w < control.h}
          servo
          stopOnRelease={false}
          available={available}
          getButtonProps={(value) => ({
            disabled:
              value === 0 ? !available : !ready && !(autoReturn && reference),
            'aria-disabled': value !== 0 && !ready ? true : undefined,
            onClick: (event) => {
              if (!autoReturn || value === 0) activate(value);
              else if (ready && event.detail === 0) {
                activate(value);
                void center();
              }
            },
            onPointerDown: (event) => {
              if (
                !autoReturn ||
                value === 0 ||
                !ready ||
                event.button !== 0 ||
                !event.isPrimary ||
                !release.begin(event.pointerId)
              )
                return;
              event.currentTarget.setPointerCapture?.(event.pointerId);
              activate(value);
            },
            onPointerUp: (event) => {
              if (value !== 0) release.release(event.pointerId);
            },
            onPointerCancel: (event) => release.cancel(event.pointerId),
            onLostPointerCapture: (event) => release.cancel(event.pointerId),
            onBlur: release.clear,
            onKeyDown: (event) => {
              if (value === 0 || ![' ', 'Enter'].includes(event.key)) return;
              event.preventDefault();
              if (
                !event.repeat &&
                ready &&
                (!autoReturn || release.begin(event.key))
              )
                activate(value);
            },
            onKeyUp: (event) => {
              if (value !== 0 && [' ', 'Enter'].includes(event.key)) {
                event.preventDefault();
                release.release(event.key);
              }
            },
          })}
        />
      </Box>
      {!isStep && state?.target != null && (
        <Typography variant="caption">
          {t('requestedAngle', { value: state.target })}
        </Typography>
      )}
      {!isStep &&
        state &&
        state.target == null &&
        !state.active &&
        available &&
        !error && (
          <Typography variant="caption">{t('resetServoZero')}</Typography>
        )}
      {!available && (
        <Typography variant="caption">{t('positioningUnavailable')}</Typography>
      )}
      <Error error={error} />
    </Box>
  );
}

export default function Arrows({ control }: { control: ControlOf<'arrows'> }) {
  return control.options.mode !== 'speed' ? (
    <ServoArrows control={control} />
  ) : (
    <SpeedArrows control={control} />
  );
}
