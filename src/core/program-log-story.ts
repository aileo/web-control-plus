import { colorLabelKeys, type MessageKey } from '../i18n';
import legoColors from './lego-colors';
import { programLedColors } from './program-blocks';
import type { ProgramLogEntry } from './hooks/useControls';

// Turns raw program traces into short sentences a child can read.

export type StoryContext = {
  t: (key: MessageKey, values?: Record<string, string | number>) => string;
  locale: string;
  hubs: ReadonlyMap<string, { name: string }>;
  describeError: (error: unknown) => string;
};

type Reading = {
  subject: string;
  value: number;
  text: string;
  shown: string;
};

export type StoryLine = {
  id: number;
  runId: number;
  test: boolean;
  timestamp: number;
  icon: string;
  text: string;
  error: boolean;
  count: number;
  reading?: Reading;
};

type Data = ProgramLogEntry['data'];

const operators: Record<string, string> = {
  EQ: '=',
  NEQ: '≠',
  LT: '<',
  LTE: '≤',
  GT: '>',
  GTE: '≥',
};

const sensorKeys: Record<string, [MessageKey, string]> = {
  color: ['color', '🎨'],
  distance: ['programDistance', '📏'],
  tilt: ['programTilt', '📐'],
  rotation: ['programMotorMoves', '🔄'],
  battery: ['programBattery', '🔋'],
  current: ['programCurrent', '⚡'],
  voltage: ['programVoltage', '⚡'],
  rssi: ['programSignal', '📶'],
  attach: ['programAttach', '🔌'],
  detach: ['programDetach', '🔌'],
  keyboard: ['programKeyboard', '⌨️'],
};

const units: Record<string, string> = {
  tilt: '°',
  rotation: '°',
  battery: ' %',
};

/** Color dots are embedded as `[[#rrggbb|name]]` and drawn by the dialog. */
export const colorToken = /\[\[(#[0-9a-f]{6})\|([^\]]*)\]\]/gi;

function formatter({ t, locale, hubs }: StoryContext) {
  const number = (value: number) =>
    value.toLocaleString(locale, { maximumFractionDigits: 2 });
  const color = (code: number) => {
    const key = colorLabelKeys[code];
    if (!key) return t('programNoColor');
    const hex = code === 0 ? '#000000' : legoColors[code].hex;
    return `[[${hex}|${t(key)}]]`;
  };
  const light = (hex: string) => {
    const found = programLedColors.find(
      (item) => item.hex.toLowerCase() === hex.toLowerCase()
    );
    const label = found?.label ?? '';
    const key = `program${label.charAt(0).toUpperCase()}${label.slice(1)}`;
    const name = found ? t(key as MessageKey) : hex;
    return `[[${hex}|${name}]]`;
  };
  const value = (raw: unknown, type?: unknown): string => {
    if (typeof raw === 'boolean')
      return t(raw ? 'programLogTrue' : 'programLogFalse');
    if (typeof raw !== 'number') return String(raw);
    if (type === 'color') return color(raw);
    return `${number(raw)}${units[String(type)] ?? ''}`;
  };
  const place = (uuid: string, port: string) => {
    const hub = hubs.get(uuid)?.name ?? t('programHub');
    if (port === '$hub') return hub;
    const name = t('programStoryPort', { port });
    return hubs.size > 1 ? `${hub}, ${name}` : name;
  };
  const source = (data: Data) => {
    if (data.event === 'keyboard')
      return t('programStoryKey', { key: String(data.source).toUpperCase() });
    try {
      const [uuid, port] = JSON.parse(String(data.source));
      return place(String(uuid), String(port));
    } catch {
      return String(data.source);
    }
  };
  return { t, number, color, light, value, place, source };
}

type Sentence = Pick<StoryLine, 'icon' | 'text'> & {
  reading?: Reading;
  error?: boolean;
};

function sentence(
  entry: ProgramLogEntry,
  compared: boolean,
  previous: ProgramLogEntry | undefined,
  context: StoryContext
): Sentence | null {
  const format = formatter(context);
  const { t } = format;
  const { data, kind } = entry;
  const reading = (
    sensor: string,
    where: string,
    axis: unknown,
    raw: number
  ): Sentence => {
    const [key, icon] = sensorKeys[sensor] ?? ['programLogSensor', '👀'];
    const suffix =
      sensor === 'tilt' ? ` ${['X', 'Y', 'Z'][Number(axis)] ?? ''}` : '';
    const subject = `${where} · ${t(key)}${suffix}`;
    const shown = format.value(raw, sensor);
    const text = t('programStoryReading', { subject, value: shown });
    return {
      icon,
      text,
      reading: { subject, value: raw, text, shown },
    };
  };
  if (kind === 'error')
    return {
      icon: '⚠️',
      text: t('programStoryError', {
        message: context.describeError(entry.error),
      }),
      error: true,
    };
  if (kind === 'lifecycle') {
    if (data.status === 'started')
      return { icon: '▶️', text: t('programStoryStart') };
    if (data.status === 'stopped')
      return { icon: '⏹️', text: t('programStoryStop') };
    return null;
  }
  if (kind === 'variable') {
    const name = String(data.name);
    const shown = format.value(data.value, data.type);
    return {
      icon: '📦',
      text: t(data.initial ? 'programStoryInitial' : 'programStoryVariable', {
        name,
        value: shown,
      }),
    };
  }
  if (kind === 'sensor') {
    // A comparison that follows already shows the measured value.
    if (compared) return null;
    return reading(
      String(data.sensor),
      format.place(String(data.uuid), String(data.port)),
      data.axis,
      Number(data.value)
    );
  }
  if (kind === 'condition') {
    if (data.else) return { icon: '↪️', text: t('programStoryElse') };
    if (data.count !== undefined)
      return {
        icon: '🔁',
        text: t('programStoryRepeat', { count: String(data.count) }),
      };
    const answer = t(data.result ? 'programStoryYes' : 'programStoryNo');
    if (data.operator === undefined) {
      // The comparison line already answered this "if".
      if (
        previous?.data.operator !== undefined &&
        previous.data.result === data.result
      )
        return null;
      return { icon: '❓', text: t('programStoryCondition', { answer }) };
    }
    const colors = data.leftType === 'color' || data.rightType === 'color';
    const operand = (side: 'left' | 'right') => {
      const type = colors ? 'color' : data[`${side}Type`];
      const shown = format.value(data[side], type);
      const name = data[`${side}Name`];
      if (name !== undefined) return `${name} (${shown})`;
      const sensor = data[`${side}Type`];
      if (sensor === 'distance' || sensor === 'tilt')
        return `${t(sensorKeys[sensor][0])} (${shown})`;
      return shown;
    };
    return {
      icon: '❓',
      text: t('programStoryCompare', {
        left: operand('left'),
        operator: operators[String(data.operator)] ?? String(data.operator),
        right: operand('right'),
        answer,
      }),
    };
  }
  if (kind === 'action') {
    if (data.status !== 'requested') return null;
    if (data.action === 'wait')
      return {
        icon: '⏱️',
        text: t('programStoryWait', {
          seconds: format.number(Number(data.value)),
        }),
      };
    const where = format.place(String(data.uuid), String(data.port));
    if (data.action === 'light')
      return {
        icon: '💡',
        text: t('programStoryLight', {
          place: where,
          color: format.light(String(data.value)),
        }),
      };
    if (data.action === 'stop' || data.value === 0)
      return {
        icon: '🛑',
        text: t('programStoryMotorStop', { place: where }),
      };
    return {
      icon: '⚙️',
      text: t('programStoryMotor', {
        place: where,
        speed: format.number(Number(data.value)),
      }),
    };
  }
  const event = String(data.event);
  const [key] = sensorKeys[event] ?? ['programLogEvent'];
  const name = `${t(key)} (${format.source(data)})`;
  switch (data.status) {
    case 'reading':
      if (['attach', 'detach', 'keyboard'].includes(event)) return null;
      return reading(event, format.source(data), data.axis, Number(data.value));
    case 'waiting':
      return {
        icon: '👀',
        text: t('programStoryWaiting', {
          seconds: format.number(Number(data.duration) / 1000),
        }),
      };
    case 'cancelled':
      return { icon: '💨', text: t('programStoryCancelled') };
    case 'triggered':
      return { icon: '✨', text: t('programStoryTriggered', { name }) };
    case 'ignored':
      return { icon: '⏭️', text: t('programStoryIgnored') };
    case 'queued':
      return { icon: '⏳', text: t('programStoryQueued') };
    case 'restarted':
      return { icon: '🔄', text: t('programStoryRestarted') };
    default:
      return null;
  }
}

// Several events on one sensor report each change once per event.
function dropEchoes(lines: StoryLine[]) {
  const latest = new Map<string, number>();
  return lines.filter((line) => {
    if (!line.reading) return true;
    const key = `${line.runId} ${line.reading.subject}`;
    if (latest.get(key) === line.reading.value) return false;
    latest.set(key, line.reading.value);
    return true;
  });
}

// A flickering or moving sensor becomes a single summary line.
function groupReadings(lines: StoryLine[], context: StoryContext) {
  const result: StoryLine[] = [];
  let start = 0;
  while (start < lines.length) {
    const first = lines[start];
    let end = start + 1;
    while (
      first.reading &&
      lines[end]?.reading?.subject === first.reading.subject &&
      lines[end].runId === first.runId
    )
      end += 1;
    const group = lines.slice(start, end);
    start = end;
    const { reading } = first;
    const values = new Set(group.map((line) => line.reading?.value));
    const isColor = first.icon === '🎨';
    if (!reading || group.length < 3 || (isColor && values.size > 2)) {
      result.push(...group);
    } else {
      const last = group[group.length - 1];
      const text =
        values.size === 2
          ? context.t('programStoryAlternates', {
              subject: reading.subject,
              first: reading.shown,
              second: group[1].reading!.shown,
              count: group.length,
            })
          : context.t('programStoryMoved', {
              subject: reading.subject,
              first: reading.shown,
              last: last.reading!.shown,
              count: group.length,
            });
      result.push({ ...last, text, reading: undefined });
    }
  }
  return result;
}

// How many times the `length` lines at `start` repeat back to back.
function repetitions(lines: StoryLine[], start: number, length: number) {
  const repeated = (index: number) => {
    const line = lines[start + index];
    if (!line) return false;
    const copy = lines[start + (index % length)];
    return line.runId === copy.runId && line.text === copy.text;
  };
  let matching = 0;
  while (repeated(matching)) matching += 1;
  return Math.floor(matching / length);
}

// Collapse loops: a repeated run of up to four lines is shown once with "×N".
function collapseRepeats(lines: StoryLine[]) {
  const result: StoryLine[] = [];
  let start = 0;
  while (start < lines.length) {
    let size = 1;
    let times = 1;
    for (let length = 1; length <= 4; length += 1) {
      const repeats = repetitions(lines, start, length);
      if (repeats > 1 && repeats * length > size * times) {
        size = length;
        times = repeats;
      }
    }
    lines
      .slice(start, start + size)
      .forEach((line) => result.push({ ...line, count: times }));
    start += size * times;
  }
  return result;
}

export function programLogStory(
  entries: ProgramLogEntry[],
  context: StoryContext
): StoryLine[] {
  const visible = entries.filter(
    (entry) =>
      entry.data.status !== 'completed' &&
      entry.data.status !== 'matched' &&
      entry.data.status !== 'unmatched'
  );
  const lines = visible.flatMap((entry, index): StoryLine[] => {
    let after = index + 1;
    while (visible[after]?.kind === 'sensor') after += 1;
    const found = sentence(
      entry,
      visible[after]?.data.operator !== undefined,
      visible[index - 1],
      context
    );
    if (!found) return [];
    const { id, runId, test, timestamp } = entry;
    return [{ id, runId, test, timestamp, error: false, count: 1, ...found }];
  });
  return collapseRepeats(groupReadings(dropEchoes(lines), context));
}
