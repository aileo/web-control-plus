import QuestionMark from '@mui/icons-material/QuestionMark';
import TouchApp from '@mui/icons-material/TouchApp';
import VolumeUp from '@mui/icons-material/VolumeUp';
import SignalCellularAlt from '@mui/icons-material/SignalCellularAlt';
import QrCodeScanner from '@mui/icons-material/QrCodeScanner';
import Checkroom from '@mui/icons-material/Checkroom';
import type { DeviceTypeInfo } from './types';

const accessoryDeviceTypes = {
  UNKNOWN: {
    label: 'Unknown device',
    labelKey: 'deviceUnknown',
    icon: QuestionMark,
  },
  PIEZO_BUZZER: { label: 'Buzzer', labelKey: 'deviceBuzzer', icon: VolumeUp },
  DUPLO_TRAIN_BASE_SPEAKER: {
    label: 'Speaker',
    labelKey: 'deviceSpeaker',
    icon: VolumeUp,
  },
  REMOTE_CONTROL_BUTTON: {
    label: 'Button',
    labelKey: 'deviceButton',
    icon: TouchApp,
  },
  REMOTE_CONTROL_RSSI: {
    label: 'Signal sensor',
    labelKey: 'deviceSignal',
    icon: SignalCellularAlt,
  },
  MARIO_BARCODE_SENSOR: {
    label: 'Mario code reader',
    labelKey: 'deviceMarioCode',
    icon: QrCodeScanner,
  },
  MARIO_PANTS_SENSOR: {
    label: 'Mario outfit sensor',
    labelKey: 'deviceMarioOutfit',
    icon: Checkroom,
  },
} satisfies Record<string, DeviceTypeInfo>;

export default accessoryDeviceTypes;
