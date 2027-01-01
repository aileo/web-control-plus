/* eslint-disable no-await-in-loop, no-restricted-syntax, no-continue */
type Block = {
  type: string;
  enabled?: boolean;
  disabled?: boolean;
  disabledReasons?: string[];
  fields?: Record<string, unknown>;
  inputs?: Record<string, { block?: Block; shadow?: Block }>;
  next?: { block?: Block };
};
const disabled = (block: Block) =>
  block.enabled === false ||
  block.disabled === true ||
  Boolean(block.disabledReasons?.length);

export type ProgramTarget = { uuid: string; port: string };
export type ProgramTelemetry = {
  color?: number[];
  distance?: number[];
  tilt?: number[];
  rotation?: number[];
  battery?: number[];
  current?: number[];
  voltage?: number[];
  rssi?: number[];
  attach?: number[];
  detach?: number[];
  keyboard?: number[];
};
export type ProgramHost = {
  motor: (
    target: ProgramTarget,
    speed: number,
    signal?: AbortSignal
  ) => Promise<void>;
  led: (
    target: ProgramTarget,
    color: string,
    signal?: AbortSignal
  ) => Promise<void>;
  sensor: (
    target: ProgramTarget,
    kind: 'distance' | 'tilt',
    axis: number,
    signal?: AbortSignal
  ) => Promise<number>;
  watch?: (
    target: ProgramTarget,
    listener: (event: ProgramTelemetry) => void
  ) => () => void;
  watchKey?: (
    key: string,
    listener: () => void,
    eventType: 'keydown' | 'keyup'
  ) => () => void;
};

function target(value: unknown): ProgramTarget {
  if (typeof value !== 'string')
    throw new Error('Program has no device selected');
  let pair: unknown;
  try {
    pair = JSON.parse(value);
  } catch {
    throw new Error('Program has an invalid device reference');
  }
  if (
    !Array.isArray(pair) ||
    pair.length !== 2 ||
    !pair.every((item) => typeof item === 'string' && item.length)
  ) {
    throw new Error('Program has an invalid device reference');
  }
  return { uuid: pair[0], port: pair[1] };
}

function roots(workspace: Record<string, unknown>): Block[] {
  const { blocks: state } = workspace;
  if (state === undefined) return [];
  if (!state || typeof state !== 'object' || Array.isArray(state))
    throw new Error('Invalid program workspace');
  const { blocks } = state as { blocks?: unknown };
  if (blocks === undefined) return [];
  if (!Array.isArray(blocks)) throw new Error('Invalid program workspace');
  return blocks as Block[];
}

function input(block: Block, name: string): Block | undefined {
  return block.inputs?.[name]?.block ?? block.inputs?.[name]?.shadow;
}

export function programReferences(
  workspace: Record<string, unknown>
): Array<ProgramTarget & { kind: string }> {
  const found = new Map<string, ProgramTarget & { kind: string }>();
  const visit = (block: Block | undefined, seen: Set<Block>) => {
    if (!block) return;
    if (
      typeof block !== 'object' ||
      seen.has(block) ||
      typeof block.type !== 'string'
    )
      throw new Error('Invalid program block');
    seen.add(block);
    if (disabled(block)) {
      visit(block.next?.block, seen);
      return;
    }
    if (
      [
        'wcp_motor',
        'wcp_stop',
        'wcp_led',
        'wcp_distance',
        'wcp_tilt',
        'wcp_when_color',
        'wcp_when_distance',
        'wcp_when_tilt',
        'wcp_when_rotation',
        'wcp_when_battery',
        'wcp_when_current',
        'wcp_when_voltage',
        'wcp_when_rssi',
        'wcp_when_attach',
        'wcp_when_detach',
      ].includes(block.type)
    ) {
      const item = target(block.fields?.TARGET);
      found.set(JSON.stringify([item.uuid, item.port, block.type]), {
        ...item,
        kind: block.type,
      });
    }
    Object.values(block.inputs ?? {}).forEach((value) => {
      visit(value.block, seen);
      visit(value.shadow, seen);
    });
    visit(block.next?.block, seen);
  };
  const seen = new Set<Block>();
  roots(workspace).forEach((block) => visit(block, seen));
  return [...found.values()];
}

function check(signal: AbortSignal): void {
  if (signal.aborted) throw new Error('Program stopped');
}

function delay(milliseconds: number, signal: AbortSignal): Promise<void> {
  check(signal);
  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout>;
    const abort = () => {
      clearTimeout(timer);
      reject(new Error('Program stopped'));
    };
    timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, milliseconds);
    signal.addEventListener('abort', abort, { once: true });
  });
}

export async function runProgram(
  workspace: Record<string, unknown>,
  host: ProgramHost,
  signal: AbortSignal
): Promise<void> {
  check(signal);
  programReferences(workspace);
  const variables = new Map<string, number | boolean>();
  if (workspace.variables !== undefined) {
    if (!Array.isArray(workspace.variables))
      throw new Error('Invalid program variables');
    workspace.variables.forEach((variable: unknown) => {
      if (
        !variable ||
        typeof variable !== 'object' ||
        !('id' in variable) ||
        typeof variable.id !== 'string'
      )
        throw new Error('Invalid program variable');
      variables.set(variable.id, 0);
    });
  }
  const variableId = (block: Block): string => {
    const field = block.fields?.VAR;
    if (
      !field ||
      typeof field !== 'object' ||
      !('id' in field) ||
      typeof field.id !== 'string' ||
      !variables.has(field.id)
    )
      throw new Error('Program variable is unavailable');
    return field.id;
  };
  const numeric = (value: unknown): number => {
    if (typeof value !== 'number' || !Number.isFinite(value))
      throw new Error('Program requires a number');
    return value;
  };
  const value = async (
    block: Block | undefined,
    current: AbortSignal
  ): Promise<number | boolean> => {
    check(current);
    if (!block) throw new Error('Program has a missing input');
    if (disabled(block)) throw new Error('Program has a disabled input');
    switch (block.type) {
      case 'math_number':
        if (
          typeof block.fields?.NUM !== 'number' &&
          (typeof block.fields?.NUM !== 'string' || !block.fields.NUM.trim())
        )
          throw new Error('Program requires a number');
        return numeric(Number(block.fields.NUM));
      case 'logic_boolean':
        if (block.fields?.BOOL !== 'TRUE' && block.fields?.BOOL !== 'FALSE')
          throw new Error('Program requires a boolean');
        return block.fields?.BOOL === 'TRUE';
      case 'variables_get':
        return variables.get(variableId(block))!;
      case 'math_arithmetic': {
        const left = numeric(await value(input(block, 'A'), current));
        const right = numeric(await value(input(block, 'B'), current));
        switch (block.fields?.OP) {
          case 'ADD':
            return numeric(left + right);
          case 'MINUS':
            return numeric(left - right);
          case 'MULTIPLY':
            return numeric(left * right);
          case 'DIVIDE':
            return numeric(left / right);
          case 'POWER':
            return numeric(left ** right);
          default:
            throw new Error('Unsupported arithmetic');
        }
      }
      case 'logic_compare': {
        const left = await value(input(block, 'A'), current);
        const right = await value(input(block, 'B'), current);
        switch (block.fields?.OP) {
          case 'EQ':
            return left === right;
          case 'NEQ':
            return left !== right;
          case 'LT':
            return numeric(left) < numeric(right);
          case 'LTE':
            return numeric(left) <= numeric(right);
          case 'GT':
            return numeric(left) > numeric(right);
          case 'GTE':
            return numeric(left) >= numeric(right);
          default:
            throw new Error('Unsupported comparison');
        }
      }
      case 'wcp_distance':
      case 'wcp_tilt':
        return host.sensor(
          target(block.fields?.TARGET),
          block.type === 'wcp_distance' ? 'distance' : 'tilt',
          Number(block.fields?.AXIS ?? 0),
          current
        );
      default:
        throw new Error(`Unsupported value block: ${block.type}`);
    }
  };
  const execute = async (
    first: Block | undefined,
    current: AbortSignal
  ): Promise<void> => {
    let block = first;
    while (block) {
      check(current);
      if (disabled(block)) {
        block = block.next?.block;
        continue;
      }
      switch (block.type) {
        case 'variables_set': {
          const next = await value(input(block, 'VALUE'), current);
          check(current);
          variables.set(variableId(block), next);
          break;
        }
        case 'math_change':
        case 'wcp_decrement': {
          const id = variableId(block);
          const delta = numeric(await value(input(block, 'DELTA'), current));
          check(current);
          variables.set(
            id,
            numeric(
              numeric(variables.get(id)) +
                (block.type === 'wcp_decrement' ? -delta : delta)
            )
          );
          break;
        }
        case 'wcp_motor':
          await host.motor(
            target(block.fields?.TARGET),
            numeric(await value(input(block, 'SPEED'), current)),
            current
          );
          break;
        case 'wcp_stop':
          await host.motor(target(block.fields?.TARGET), 0, current);
          break;
        case 'wcp_led': {
          const color = block.fields?.COLOR;
          if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color))
            throw new Error('Invalid program color');
          await host.led(target(block.fields?.TARGET), color, current);
          break;
        }
        case 'wcp_wait': {
          const seconds = numeric(
            await value(input(block, 'SECONDS'), current)
          );
          if (seconds < 0 || seconds > 3600)
            throw new Error('Wait must be between 0 and 3600 seconds');
          await delay(seconds * 1000, current);
          break;
        }
        case 'controls_repeat_ext': {
          const count = numeric(await value(input(block, 'TIMES'), current));
          if (!Number.isInteger(count) || count < 0 || count > 10000)
            throw new Error('Invalid repeat count');
          for (let i = 0; i < count; i += 1) {
            await execute(input(block, 'DO'), current);
            await delay(0, current);
          }
          break;
        }
        case 'wcp_forever':
          while (!current.aborted) {
            await execute(input(block, 'DO'), current);
            await delay(0, current);
          }
          check(current);
          break;
        case 'controls_if': {
          if (!input(block, 'IF0'))
            throw new Error('Program has a missing condition');
          let selected = false;
          for (let i = 0; input(block, `IF${i}`); i += 1) {
            if (await value(input(block, `IF${i}`), current)) {
              await execute(input(block, `DO${i}`), current);
              selected = true;
              break;
            }
          }
          if (!selected) await execute(input(block, 'ELSE'), current);
          break;
        }
        default:
          throw new Error(`Unsupported program block: ${block.type}`);
      }
      block = block.next?.block;
    }
  };
  const allRoots = roots(workspace);
  const eventRoots = allRoots.filter(
    (root) =>
      !disabled(root) &&
      [
        'wcp_when_color',
        'wcp_when_distance',
        'wcp_when_tilt',
        'wcp_when_rotation',
        'wcp_when_battery',
        'wcp_when_current',
        'wcp_when_voltage',
        'wcp_when_rssi',
        'wcp_when_attach',
        'wcp_when_detach',
        'wcp_when_keyboard',
        'wcp_when_keyboard_released',
      ].includes(root.type)
  );
  if (!eventRoots.length) {
    for (const root of allRoots) await execute(root, signal);
    return;
  }
  const lifetime = new AbortController();
  const combined = AbortSignal.any([signal, lifetime.signal]);
  const cleanups: Array<() => void> = [];
  let rejectEvents!: (reason: unknown) => void;
  const eventsDone = new Promise<void>((_resolve, reject) => {
    rejectEvents = reject;
  });
  void eventsDone.catch(() => {});
  const abortEvents = () => rejectEvents(new Error('Program stopped'));
  const fail = (error: unknown) => {
    if (!combined.aborted) {
      rejectEvents(error);
      lifetime.abort();
    }
  };
  combined.addEventListener('abort', abortEvents, { once: true });
  try {
    for (const eventRoot of eventRoots) {
      const kind = (
        eventRoot.type === 'wcp_when_keyboard_released'
          ? 'keyboard'
          : eventRoot.type.replace('wcp_when_', '')
      ) as
        | 'color'
        | 'distance'
        | 'tilt'
        | 'rotation'
        | 'battery'
        | 'current'
        | 'voltage'
        | 'rssi'
        | 'attach'
        | 'detach'
        | 'keyboard';
      const policy = eventRoot.fields?.POLICY ?? 'IGNORE';
      if (!['IGNORE', 'QUEUE', 'PARALLEL', 'RESTART'].includes(String(policy)))
        throw new Error('Invalid event repeat policy');
      const axis = Number(eventRoot.fields?.AXIS ?? 0);
      const threshold = ['rotation', 'attach', 'detach', 'keyboard'].includes(
        kind
      )
        ? 0
        : Number(eventRoot.fields?.VALUE);
      const rawThreshold = eventRoot.fields?.VALUE;
      const operator = eventRoot.fields?.OP ?? 'EQ';
      if (
        !Number.isFinite(threshold) ||
        (!['rotation', 'attach', 'detach', 'keyboard'].includes(kind) &&
          typeof rawThreshold !== 'number' &&
          (typeof rawThreshold !== 'string' || !rawThreshold.trim())) ||
        (kind === 'color' &&
          (!Number.isInteger(threshold) ||
            ![0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 255].includes(threshold))) ||
        !Number.isInteger(axis) ||
        axis < 0 ||
        axis > 2 ||
        !['EQ', 'LT', 'LTE', 'GT', 'GTE'].includes(String(operator))
      )
        throw new Error('Invalid event condition');
      let matched = false;
      let previousRotation: number | undefined;
      let queued = 0;
      const running = new Set<AbortController>();
      const launch = () => {
        const controller = new AbortController();
        running.add(controller);
        const handlerSignal = AbortSignal.any([combined, controller.signal]);
        void execute(input(eventRoot, 'DO'), handlerSignal)
          .catch((error: unknown) => {
            if (!handlerSignal.aborted) fail(error);
          })
          .finally(() => {
            running.delete(controller);
            if (!combined.aborted && queued > 0) {
              queued -= 1;
              launch();
            }
          });
      };
      const listener = (reading: ProgramTelemetry) => {
        if (combined.aborted) return;
        const sample = reading[kind]?.[kind === 'tilt' ? axis : 0];
        if (typeof sample !== 'number' || !Number.isFinite(sample)) return;
        let triggered: boolean;
        if (kind === 'attach' || kind === 'detach' || kind === 'keyboard') {
          triggered = sample === 1;
        } else if (kind === 'rotation') {
          triggered =
            previousRotation !== undefined && sample !== previousRotation;
          previousRotation = sample;
        } else {
          let now: boolean;
          switch (operator) {
            case 'EQ':
              now = sample === threshold;
              break;
            case 'LT':
              now = sample < threshold;
              break;
            case 'LTE':
              now = sample <= threshold;
              break;
            case 'GT':
              now = sample > threshold;
              break;
            default:
              now = sample >= threshold;
          }
          triggered = now && !matched;
          matched = now;
        }
        if (!triggered) return;
        if (running.size) {
          if (policy === 'IGNORE') return;
          if (policy === 'QUEUE') {
            if (queued >= 32) fail(new Error('Event queue is full'));
            else queued += 1;
            return;
          }
          if (policy === 'PARALLEL' && running.size >= 4) {
            fail(new Error('Too many concurrent event handlers'));
            return;
          }
          if (policy === 'RESTART') {
            if (running.size >= 32) {
              fail(new Error('Too many cancelled event handlers are pending'));
              return;
            }
            running.forEach((controller) => controller.abort());
          }
        }
        launch();
      };
      let unwatch: () => void;
      if (kind === 'keyboard') {
        const key = eventRoot.fields?.KEY;
        if (
          typeof key !== 'string' ||
          !/^(?:[a-z0-9]|Arrow(?:Up|Down|Left|Right))$/.test(key)
        )
          throw new Error('Invalid program keyboard key');
        if (!host.watchKey) throw new Error('Keyboard events are unavailable');
        unwatch = host.watchKey(
          key,
          () => listener({ keyboard: [1] }),
          eventRoot.type === 'wcp_when_keyboard_released' ? 'keyup' : 'keydown'
        );
      } else {
        if (!host.watch) throw new Error('Program events are unavailable');
        unwatch = host.watch(target(eventRoot.fields?.TARGET), listener);
      }
      cleanups.push(() => {
        unwatch();
        running.forEach((controller) => controller.abort());
      });
    }
    const startup = (async () => {
      for (const root of allRoots) {
        if (!eventRoots.includes(root)) await execute(root, combined);
      }
    })();
    await Promise.all([startup, eventsDone]);
  } finally {
    lifetime.abort();
    cleanups.forEach((cleanup) => cleanup());
    combined.removeEventListener('abort', abortEvents);
  }
}
