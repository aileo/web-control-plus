import { EventEmitter } from 'events';
import lego, { CONSTS } from '../src/core/clients/lego';
import type { RawDevice, RawHub } from '../src/core/types';

export function captureDevice(portName: string, type: number) {
  const device = Object.assign(new EventEmitter(), {
    portName,
    portId: portName.charCodeAt(0),
    type,
    autoSubscribe: true,
    values: {},
    writes: [] as Buffer[],
    speeds: [] as number[],
    powers: [] as number[],
    rgb: { red: 0, green: 0, blue: 0 },
    async writeDirect(_mode: number, data: Buffer) {
      device.writes.push(data);
    },
    async setRGB(red: number, green: number, blue: number) {
      device.rgb = { red, green, blue };
    },
    async setSpeed(speed: number) {
      device.speeds.push(speed);
      return CONSTS.CommandFeedback.EXECUTION_COMPLETED;
    },
    async setPower(power: number) {
      device.powers.push(power);
      return CONSTS.CommandFeedback.EXECUTION_COMPLETED;
    },
  });
  return device satisfies RawDevice;
}

export function captureHub(
  uuid: string,
  name: string,
  type: number,
  devices: ReturnType<typeof captureDevice>[]
) {
  const hub = Object.assign(new EventEmitter(), {
    uuid,
    name,
    type,
    primaryMACAddress: uuid,
    connected: true,
    connecting: false,
    ports: devices.map((device) => device.portName),
    firmwareVersion: 'Simulated',
    hardwareVersion: 'Simulated',
    batteryLevel: 85,
    rssi: -45,
    getDevices: () => devices,
    getDeviceAtPort: (port: string) =>
      devices.find((device) => device.portName === port),
    subscriptions: new Set<number>(),
    async connect() {
      hub.connected = true;
    },
    async disconnect() {
      hub.connected = false;
      hub.emit('disconnect');
    },
    async subscribe(portId: number) {
      hub.subscriptions.add(portId);
    },
    async unsubscribe(portId: number) {
      hub.subscriptions.delete(portId);
    },
    async setName(next: string) {
      hub.name = next;
    },
  });
  return hub satisfies RawHub;
}

export function installCaptureHardware(scene: string, french: boolean) {
  const { DeviceType: D, HubType: H } = CONSTS;
  const light = () => captureDevice('LED', D.HUB_LED);
  const train = captureHub('capture-train', '60197', H.HUB, [
    captureDevice('A', D.TRAIN_MOTOR),
    light(),
  ]);
  const lower = captureHub(
    'capture-lower',
    french ? '42100 Châssis' : '42100 Tracks',
    H.TECHNIC_MEDIUM_HUB,
    [
      captureDevice('A', D.TECHNIC_XLARGE_LINEAR_MOTOR),
      captureDevice('B', D.TECHNIC_XLARGE_LINEAR_MOTOR),
      captureDevice('C', D.TECHNIC_LARGE_LINEAR_MOTOR),
      light(),
    ]
  );
  const upper = captureHub(
    'capture-upper',
    french ? '42100 Bras' : '42100 Arm',
    H.TECHNIC_MEDIUM_HUB,
    [
      captureDevice('A', D.TECHNIC_XLARGE_LINEAR_MOTOR),
      captureDevice('B', D.TECHNIC_LARGE_LINEAR_MOTOR),
      captureDevice('C', D.TECHNIC_LARGE_LINEAR_MOTOR),
      captureDevice('D', D.TECHNIC_LARGE_LINEAR_MOTOR),
      light(),
    ]
  );
  const sensor = captureHub(
    'capture-sensor',
    french ? 'Capteur ajouté' : 'Sensor add-on',
    H.TECHNIC_MEDIUM_HUB,
    [captureDevice('C', D.COLOR_DISTANCE_SENSOR), light()]
  );
  const vehicle = captureHub('capture-vehicle', '42140', H.TECHNIC_MEDIUM_HUB, [
    captureDevice('A', D.TECHNIC_LARGE_LINEAR_MOTOR),
    captureDevice('B', D.TECHNIC_LARGE_LINEAR_MOTOR),
    light(),
  ]);
  let hubs = [train];
  if (scene === 'multi') hubs = [lower, upper];
  if (scene === 'sensor' || scene === 'extras') hubs = [train, sensor];
  if (scene === 'board') hubs = [vehicle];
  const queue = [...hubs];
  lego.add = async () => {
    const hub = queue.shift();
    if (!hub) throw new Error('Capture hardware already connected');
    return hub;
  };
  lego.get = ({ uuid }) => hubs.find((hub) => hub.uuid === uuid) ?? null;
  return hubs;
}
