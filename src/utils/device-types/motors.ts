import Autorenew from '@mui/icons-material/Autorenew';
import DirectionsRailway from '@mui/icons-material/DirectionsRailway';
import type { DeviceTypeInfo } from './types';

const motorDeviceTypes = {
  SIMPLE_MEDIUM_LINEAR_MOTOR: {
    label: 'Motor',
    labelKey: 'deviceMotor',
    icon: Autorenew,
  },
  TRAIN_MOTOR: {
    label: 'Train motor',
    labelKey: 'deviceTrainMotor',
    icon: DirectionsRailway,
  },
  MEDIUM_LINEAR_MOTOR: {
    label: 'Motor',
    labelKey: 'deviceMotor',
    icon: Autorenew,
  },
  MOVE_HUB_MEDIUM_LINEAR_MOTOR: {
    label: 'Motor',
    labelKey: 'deviceMotor',
    icon: Autorenew,
  },
  DUPLO_TRAIN_BASE_MOTOR: {
    label: 'Train motor',
    labelKey: 'deviceTrainMotor',
    icon: DirectionsRailway,
  },
  TECHNIC_LARGE_LINEAR_MOTOR: {
    label: 'Big motor',
    labelKey: 'deviceBigMotor',
    icon: Autorenew,
  },
  TECHNIC_XLARGE_LINEAR_MOTOR: {
    label: 'Extra-big motor',
    labelKey: 'deviceExtraBigMotor',
    icon: Autorenew,
  },
  TECHNIC_MEDIUM_ANGULAR_MOTOR: {
    label: 'Motor',
    labelKey: 'deviceMotor',
    icon: Autorenew,
  },
  TECHNIC_LARGE_ANGULAR_MOTOR: {
    label: 'Big motor',
    labelKey: 'deviceBigMotor',
    icon: Autorenew,
  },
  TECHNIC_SMALL_ANGULAR_MOTOR: {
    label: 'Small motor',
    labelKey: 'deviceSmallMotor',
    icon: Autorenew,
  },
  TECHNIC_MEDIUM_ANGULAR_MOTOR_GREY: {
    label: 'Motor',
    labelKey: 'deviceMotor',
    icon: Autorenew,
  },
  TECHNIC_LARGE_ANGULAR_MOTOR_GREY: {
    label: 'Big motor',
    labelKey: 'deviceBigMotor',
    icon: Autorenew,
  },
} satisfies Record<string, DeviceTypeInfo>;

export default motorDeviceTypes;
