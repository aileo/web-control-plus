import { useCallback } from 'react';
import { useI18n, type MessageKey } from '../i18n';
import logger from './logger';

export type LocalizableError = {
  kind: 'localizable-error';
  key: MessageKey;
  values?: Record<string, string | number>;
};

export function localizableError(
  key: MessageKey,
  values?: Record<string, string | number>
): LocalizableError {
  return { kind: 'localizable-error', key, values };
}

const knownErrors: Record<string, MessageKey> = {
  'Device disconnected': 'errorDeviceDisconnected',
  'Device is disconnected': 'errorDeviceDisconnected',
  'Different device attached': 'errorDifferentDevice',
  'Servo positioning unavailable': 'errorServoUnavailable',
  'Step positioning unavailable': 'errorStepUnavailable',
  'Light is managed by an active sensor control': 'errorSensorLight',
  'Device does not support lights': 'errorLightUnsupported',
  'Device does not support this light control': 'errorLightControlUnsupported',
  'Light connection unavailable': 'errorLightConnection',
  'Invalid control options': 'errorInvalidOptions',
  'Unknown control type': 'errorUnknownControl',
  'This control no longer exists': 'errorControlGone',
  'This device is not compatible with the control': 'errorIncompatible',
  'Control is busy; please wait': 'errorControlBusy',
  'Control is busy': 'errorControlBusy',
  'Motor is busy': 'errorMotorBusy',
  'Motor disconnected': 'errorMotorDisconnected',
  'Choose a whole-number speed between 1 and 100': 'errorInvalidSpeed',
  'Enter a title between 1 and 80 characters': 'errorTitleLength',
  'Enter a project name between 1 and 80 characters': 'errorProjectNameLength',
  'Board full: no space for this control size': 'errorBoardFull',
  'Choose an empty position inside the 10 by 6 board': 'errorPosition',
  'Unsupported or invalid project format': 'errorProjectFormat',
  'Browser storage is not available': 'errorStorage',
  'A project with this name already exists': 'errorProjectExists',
  'This saved project is missing': 'errorProjectMissing',
  'This saved project is not valid JSON': 'errorProjectJson',
  'Step angle is outside the supported range': 'errorStepAngle',
  'Choose a positive finite step angle': 'errorStepAnglePositive',
  'Configure valid Servo bounds first': 'errorServoBounds',
  'Stop the motor before selecting Servo': 'errorStopMotor',
  'Positioning is not available': 'errorPositionUnavailable',
  'Light connection changed': 'errorLightChanged',
  'Light command was not completed': 'errorLightFailed',
  'Motor controls are paused while this page is hidden': 'errorHidden',
  'A hub scan is already in progress': 'errorHubScan',
  'The new hub is no longer connected': 'errorNewHubGone',
  'Hub devices no longer match': 'errorHubMismatch',
  'The saved hub is no longer offline': 'errorNoLongerOffline',
  'Hub devices changed during replacement': 'errorChangedDuringReplacement',
  'A project is being opened; try again shortly': 'errorProjectOpening',
  'Enter ordered whole-degree Servo bounds that contain zero':
    'errorServoRange',
  'Servo mode is not available on this device': 'errorServoMode',
  'Step mode is not available on this device': 'errorStepMode',
  'Unsupported control size': 'errorInvalidControlSize',
  'Program has no device selected': 'errorProgramDevice',
  'Program editor is unavailable': 'programEditorUnavailable',
  'Program has an invalid device reference': 'errorProgramReference',
  'Invalid program workspace': 'errorProgramWorkspace',
  'Invalid program block': 'errorProgramBlock',
  'Program requires a number': 'errorProgramNumber',
  'Program requires a boolean': 'errorProgramBoolean',
  'Program has a missing input': 'errorProgramInput',
  'Program has a disabled input': 'errorProgramDisabledInput',
  'Program variable is unavailable': 'errorProgramVariable',
  'Wait must be between 0 and 3600 seconds': 'errorProgramWait',
  'Invalid repeat count': 'errorProgramRepeat',
  'Invalid program color': 'errorProgramColor',
  'Keyboard events are unavailable': 'errorProgramKeyboard',
  'Cannot read the help preference. Help is shown for this session.':
    'helpReadError',
  'Cannot save the help preference. Dismiss still works for this session.':
    'helpSaveError',
  'Choose a supported color stability': 'errorInvalidStability',
  'Choose Progressive or Linear distance scale': 'errorInvalidScale',
  'Choose an X, Y, or Z tilt axis': 'errorInvalidAxis',
  'Choose a single key (Tab, Escape, Space, and Enter are reserved)':
    'errorInvalidShortcut',
  'Motor mode is not supported': 'errorInvalidMotorMode',
  'Invalid tilt reversal': 'errorInvalidSetting',
  'Invalid stop-on-release setting': 'errorInvalidSetting',
  'Invalid reset-on-release setting': 'errorInvalidSetting',
  'Invalid reverse rotation setting': 'errorInvalidSetting',
  'Invalid auto return to center setting': 'errorInvalidSetting',
  'Invalid control settings': 'errorInvalidSetting',
  'Servo connection lost': 'errorServoLost',
  'Position reference or connection lost': 'errorPositionLost',
  'Invalid position target': 'errorInvalidTarget',
  'Unsupported step angle': 'errorUnsupportedStep',
  'Select Servo again to reset virtual zero': 'errorServoZero',
  'Servo operation is in progress': 'errorServoBusy',
  'Choose a supported light color': 'errorLightColor',
  'Choose a supported light brightness': 'errorLightBrightness',
  'Project files must be no larger than 5 MB.': 'errorProjectTooLarge',
  'Another board change is in progress': 'errorBoardChange',
};

const logged = new Set<unknown>();

// Keep the original formatter for non-UI consumers.
export default function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

export function useErrorMessage(): (cause: unknown) => string {
  const { locale, t } = useI18n();
  return useCallback(
    (cause: unknown) => {
      if (
        cause &&
        typeof cause === 'object' &&
        'kind' in cause &&
        cause.kind === 'localizable-error'
      ) {
        const descriptor = cause as LocalizableError;
        return t(descriptor.key, descriptor.values);
      }
      const message = errorMessage(cause);
      if (locale === 'en') return message;
      const key = Object.hasOwn(knownErrors, message)
        ? knownErrors[message]
        : undefined;
      if (key) return t(key);
      const block = /^(Unsupported (?:value|program) block): (\w+)$/.exec(
        message
      );
      if (block)
        return t(
          block[1] === 'Unsupported value block'
            ? 'errorUnsupportedValueBlock'
            : 'errorUnsupportedProgramBlock',
          { type: block[2] }
        );
      if (!logged.has(cause)) {
        logged.add(cause);
        logger.error('Unrecognized error', cause);
      }
      return t('unknownExternalError');
    },
    [locale, t]
  );
}
