import * as Blockly from 'blockly';
import 'blockly/blocks';
import type { DeviceInfo, HubInfo } from './types';
import { isCompatible } from './controls';
import { CONSTS } from './clients/lego';
import type { ProgramTarget } from './program-runtime';
import palette, { boardTabColors } from '../theme/colors';
import legoColors from './lego-colors';
import { registerProgramVariableField } from './program-variables';

export { removeUnusedProgramVariable } from './program-variables';

export const programLedColors = [
  { label: 'red', hex: '#ff0000' },
  { label: 'green', hex: '#00ff00' },
  { label: 'blue', hex: '#0000ff' },
  { label: 'yellow', hex: '#ffff00' },
  { label: 'white', hex: '#ffffff' },
  { label: 'pink', hex: legoColors[1].hex },
  { label: 'purple', hex: legoColors[2].hex },
  { label: 'lightBlue', hex: legoColors[4].hex },
  { label: 'cyan', hex: legoColors[5].hex },
  { label: 'orange', hex: legoColors[8].hex },
  { label: 'black', hex: '#000000' },
] as const;

export const programTheme = Blockly.Theme.defineTheme('webControlPlus', {
  name: 'webControlPlus',
  base: Blockly.Themes.Classic,
  blockStyles: {
    logic_blocks: { colourPrimary: palette.info.main },
    loop_blocks: { colourPrimary: palette.success.main },
    math_blocks: { colourPrimary: boardTabColors.purple.main },
    variable_blocks: { colourPrimary: boardTabColors.purple.main },
    variable_dynamic_blocks: { colourPrimary: boardTabColors.purple.main },
  },
  componentStyles: {
    workspaceBackgroundColour: '#f5f6f7',
    toolboxBackgroundColour: palette.secondary.main,
    toolboxForegroundColour: '#000000',
    flyoutBackgroundColour: '#ffffff',
    flyoutForegroundColour: '#000000',
    flyoutOpacity: 1,
  },
});

type Option = [string, string];
type Options = {
  motors: Option[];
  distance: Option[];
  color: Option[];
  rotation: Option[];
  hubs: Option[];
  tilt: Option[];
  leds: Option[];
};
const targetOptions: Record<string, keyof Options> = {
  wcp_motor: 'motors',
  wcp_stop: 'motors',
  wcp_led: 'leds',
  wcp_distance: 'distance',
  wcp_tilt: 'tilt',
  wcp_color: 'color',
  wcp_when_color: 'color',
  wcp_when_distance: 'distance',
  wcp_when_tilt: 'tilt',
  wcp_when_rotation: 'rotation',
  wcp_when_battery: 'hubs',
  wcp_when_current: 'hubs',
  wcp_when_voltage: 'hubs',
  wcp_when_rssi: 'hubs',
  wcp_when_attach: 'hubs',
  wcp_when_detach: 'hubs',
};
let options: Options = {
  motors: [],
  rotation: [],
  hubs: [],
  distance: [],
  color: [],
  tilt: [],
  leds: [],
};
let labels: Record<string, string> = {};

registerProgramVariableField(() => labels);

const dropdown =
  (key: keyof Options): (() => Option[]) =>
  () =>
    options[key].length ? options[key] : [['—', '']];

const blockIconShapes = {
  motor:
    '<path d="M5 8a8 8 0 0 1 14 0M19 16a8 8 0 0 1-14 0' +
    'M5 3v5h5m9 13v-5h-5"/><circle cx="12" cy="12" r="3"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="1" fill="#fff"/>',
  light: '<path d="M9 18h6m-5 3h4M8 13a6 6 0 1 1 8 0l-1 2v1H9v-1z"/>',
  distance: '<path d="M3 5v14m18-14v14M4 12h16M8 8l-4 4 4 4m8-8 4 4-4 4"/>',
  tilt: '<path d="M3 19h18L5 5M10 19a7 7 0 0 0-3-6"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  repeat: '<path d="M4 10V7h14l-3-3m3 3-3 3M20 14v3H6l3 3m-3-3 3-3"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/>' +
    '<path d="M5 9h2m2 0h2m2 0h2m2 0h2M5 12h2m2 0h2m2 0h2m2 0h2M6 16h12"/>',
  color:
    '<circle cx="8" cy="8" r="4"/><circle cx="16" cy="8" r="4"/>' +
    '<circle cx="12" cy="15" r="4"/>',
  battery:
    '<path d="M9 4V2h6v2"/><rect x="6" y="4" width="12" height="18" rx="2"/>' +
    '<path d="M9 11h6m-3-3v6"/>',
  power: '<path d="M13 2 5 14h6l-1 8 9-13h-6z"/>',
  signal: '<path d="M4 20v-3m5 3v-7m5 7V9m5 11V4"/>',
  attach:
    '<path d="m9 15 6-6m-5-3 2-2a5 5 0 0 1 7 7l-2 2' +
    'M7 11l-2 2a5 5 0 0 0 7 7l2-2"/>',
  detach:
    '<path d="m3 3 18 18M10 6l2-2a5 5 0 0 1 7 7M7 11l-2 2a5 5 0 0 0 7 7l2-2"/>',
  hub:
    '<rect x="3" y="5" width="18" height="14" rx="3"/>' +
    '<circle cx="8" cy="12" r="1"/><circle cx="16" cy="12" r="1"/>',
  flow: '<path d="M12 2v5m0 0H5v8m7-8h7v8M2 15h6v6H2zm14 0h6v6h-6z"/>',
  math: '<path d="M3 7h8M7 3v8m7 4h7m-7 5h7M3 15l7 7m0-7-7 7"/>',
  variable: '<path d="M8 3H6v18h2M16 3h2v18h-2M9 8l6 8m0-8-6 8"/>',
};
const eventIcons = {
  color: 'color',
  distance: 'distance',
  tilt: 'tilt',
  rotation: 'motor',
  battery: 'battery',
  current: 'power',
  voltage: 'power',
  rssi: 'signal',
  attach: 'attach',
  detach: 'detach',
} as const;

function programIconUrl(kind: keyof typeof blockIconShapes): string {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ' +
    'fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" ' +
    `stroke-linejoin="round">${blockIconShapes[kind]}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const programToolboxIcons = {
  events: programIconUrl('power'),
  sensors: programIconUrl('distance'),
  hub: programIconUrl('hub'),
  keyboard: programIconUrl('keyboard'),
  actions: programIconUrl('motor'),
  motors: programIconUrl('motor'),
  lights: programIconUrl('light'),
  distance: programIconUrl('distance'),
  color: programIconUrl('color'),
  tilt: programIconUrl('tilt'),
  control: programIconUrl('repeat'),
  flow: programIconUrl('flow'),
  time: programIconUrl('time'),
  math: programIconUrl('math'),
  variables: programIconUrl('variable'),
};

class ProgramToolboxHeading extends Blockly.ToolboxSeparator {
  protected createDom_(): HTMLDivElement {
    const element = super.createDom_();
    const definition = this.toolboxItemDef_;
    if (
      !definition ||
      !('text' in definition) ||
      typeof definition.text !== 'string'
    )
      throw new Error('Invalid program toolbox heading');
    element.textContent = definition.text;
    element.setAttribute('role', 'heading');
    element.setAttribute('aria-level', '3');
    return element;
  }
}

Blockly.registry.register(
  Blockly.registry.Type.TOOLBOX_ITEM,
  'program_heading',
  ProgramToolboxHeading,
  true
);

function blockIcon(
  kind: keyof typeof blockIconShapes,
  label: string
): Blockly.FieldImage {
  return new Blockly.FieldImage(programIconUrl(kind), 22, 22, label ?? '');
}

export function configureProgramBlocks(
  hubs: Map<string, HubInfo>,
  devices: Map<string, Map<string, DeviceInfo>>,
  text: Record<string, string>,
  references: Array<ProgramTarget & { kind: string }> = []
): Set<string> {
  labels = text;
  options = {
    motors: [],
    distance: [],
    color: [],
    rotation: [],
    hubs: [],
    tilt: [],
    leds: [],
  };
  hubs.forEach((hub) => {
    if (hub.online)
      options.hubs.push([hub.name, JSON.stringify([hub.uuid, '$hub'])]);
  });
  devices.forEach((ports, uuid) => {
    const hub = hubs.get(uuid);
    if (!hub?.online) return;
    ports.forEach((device) => {
      if (!device.connected) return;
      const option: Option = [
        `${hub.name} · ${device.port}`,
        JSON.stringify([uuid, device.port]),
      ];
      if (isCompatible('stop', device)) options.motors.push(option);
      if (device.servoDriver?.kind === 'absolute')
        options.rotation.push(option);
      if (isCompatible('distance', device)) options.distance.push(option);
      if (isCompatible('color', device)) options.color.push(option);
      if (isCompatible('tilt', device)) options.tilt.push(option);
      if (device.type.num === CONSTS.DeviceType.HUB_LED)
        options.leds.push(option);
    });
  });
  // Saved offline references must not make new hardware blocks available.
  const unavailable = new Set(
    Object.entries(targetOptions)
      .filter(([, category]) => !options[category].length)
      .map(([type]) => type)
  );
  references.forEach(({ uuid, port, kind }) => {
    const category = targetOptions[kind];
    if (!category) return;
    const value = JSON.stringify([uuid, port]);
    if (!options[category].some((option) => option[1] === value)) {
      const location = `${hubs.get(uuid)?.name ?? uuid}${
        category === 'hubs' ? '' : ` · ${port}`
      }`;
      options[category].push([`${location} (${text.unavailable})`, value]);
    }
  });
  return unavailable;
}

export function connectedProgramToolbox(
  toolbox: Blockly.utils.toolbox.ToolboxInfo,
  unavailable: ReadonlySet<string>
): Blockly.utils.toolbox.ToolboxInfo {
  const contents = toolbox.contents
    .map((item) =>
      'contents' in item
        ? {
            ...item,
            contents: item.contents.filter(
              (block) =>
                !('type' in block) ||
                !block.type ||
                !unavailable.has(block.type)
            ),
          }
        : item
    )
    .filter((item) => !('contents' in item) || item.contents.length > 0);
  return {
    ...toolbox,
    contents: contents.filter(
      (item, index) =>
        item.kind !== 'program_heading' ||
        contents[index + 1]?.kind === 'category'
    ),
  };
}

export function programVariableFlyout(
  workspace: Blockly.WorkspaceSvg
): Blockly.utils.toolbox.FlyoutItemInfo[] {
  const items = Blockly.Variables.flyoutCategory(workspace).flatMap((item) => {
    if (item.kind === 'block' && 'type' in item) {
      if (item.type === 'variables_set')
        return [
          {
            ...item,
            inputs: {
              ...item.inputs,
              VALUE: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
            },
          },
        ];
      if (item.type === 'math_change')
        return [item, { ...item, type: 'wcp_decrement' }];
    }
    return [item];
  });
  items.splice(1, 0, {
    kind: 'button',
    text: labels.removeVariable,
    callbackkey: 'WCP_REMOVE_VARIABLE',
  });
  return items;
}

function defineBlocks(): void {
  const colorOptions = (): Option[] => [
    [labels.noColor, '255'],
    [labels.black, '0'],
    [labels.pink, '1'],
    [labels.purple, '2'],
    [labels.blue, '3'],
    [labels.lightBlue, '4'],
    [labels.cyan, '5'],
    [labels.green, '6'],
    [labels.yellow, '7'],
    [labels.orange, '8'],
    [labels.red, '9'],
    [labels.white, '10'],
  ];
  Blockly.Blocks.wcp_decrement = {
    init() {
      this.jsonInit({
        message0: labels.decrement,
        args0: [
          {
            type: 'field_variable',
            name: 'VAR',
            variable: Blockly.Msg.VARIABLES_DEFAULT_NAME,
          },
          { type: 'input_value', name: 'DELTA', check: 'Number' },
        ],
        previousStatement: null,
        nextStatement: null,
        style: 'variable_blocks',
        tooltip: labels.decrementHint,
      });
    },
  };
  Blockly.Blocks.wcp_motor = {
    init() {
      this.appendDummyInput()
        .appendField(blockIcon('motor', labels.motor))
        .appendField(labels.motor)
        .appendField(new Blockly.FieldDropdown(dropdown('motors')), 'TARGET');
      this.appendValueInput('SPEED')
        .setCheck('Number')
        .appendField(labels.speed);
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(palette.info.main);
    },
  };
  Blockly.Blocks.wcp_stop = {
    init() {
      this.appendDummyInput()
        .appendField(blockIcon('stop', labels.stop))
        .appendField(labels.stop)
        .appendField(new Blockly.FieldDropdown(dropdown('motors')), 'TARGET');
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(palette.info.main);
    },
  };
  Blockly.Blocks.wcp_led = {
    init() {
      this.appendDummyInput()
        .appendField(blockIcon('light', labels.led))
        .appendField(labels.led)
        .appendField(new Blockly.FieldDropdown(dropdown('leds')), 'TARGET')
        .appendField(
          new Blockly.FieldDropdown(
            programLedColors.map<Option>(({ label, hex }) => [
              labels[label],
              hex,
            ])
          ),
          'COLOR'
        );
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(palette.info.main);
    },
  };
  (['distance', 'tilt', 'color'] as const).forEach((kind) => {
    Blockly.Blocks[`wcp_${kind}`] = {
      init() {
        this.appendDummyInput()
          .appendField(blockIcon(kind, labels[kind]))
          .appendField(labels[kind])
          .appendField(new Blockly.FieldDropdown(dropdown(kind)), 'TARGET');
        if (kind === 'tilt')
          this.appendDummyInput().appendField(
            new Blockly.FieldDropdown([
              ['X', '0'],
              ['Y', '1'],
              ['Z', '2'],
            ]),
            'AXIS'
          );
        this.setOutput(true, 'Number');
        this.setColour(palette.success.main);
      },
    };
  });
  Blockly.Blocks.wcp_color_value = {
    init() {
      this.appendDummyInput()
        .appendField(blockIcon('color', labels.colorValue))
        .appendField(labels.colorValue)
        .appendField(new Blockly.FieldDropdown(colorOptions()), 'VALUE');
      this.setOutput(true, 'Number');
      this.setColour(palette.success.main);
    },
  };
  Blockly.Blocks.wcp_wait = {
    init() {
      this.appendValueInput('SECONDS')
        .setCheck('Number')
        .appendField(blockIcon('time', labels.wait))
        .appendField(labels.wait);
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(boardTabColors.purple.main);
    },
  };
  Blockly.Blocks.wcp_forever = {
    init() {
      this.appendDummyInput()
        .appendField(blockIcon('repeat', labels.whileRunning))
        .appendField(labels.whileRunning);
      this.appendStatementInput('DO');
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(palette.success.main);
    },
  };
  ['wcp_when_keyboard', 'wcp_when_keyboard_released'].forEach((type) => {
    Blockly.Blocks[type] = {
      init() {
        const label =
          type === 'wcp_when_keyboard' ? labels.keyPressed : labels.keyReleased;
        const keys: [string, string][] = [
          ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
            .split('')
            .map((key): [string, string] => [key, key.toLowerCase()]),
          ['↑', 'ArrowUp'],
          ['↓', 'ArrowDown'],
          ['←', 'ArrowLeft'],
          ['→', 'ArrowRight'],
        ];
        this.appendDummyInput()
          .appendField(blockIcon('keyboard', label))
          .appendField(labels.when)
          .appendField(label)
          .appendField(new Blockly.FieldDropdown(keys), 'KEY');
        this.appendDummyInput()
          .appendField(labels.repeatPolicy)
          .appendField(
            new Blockly.FieldDropdown([
              [labels.ignore, 'IGNORE'],
              [labels.queue, 'QUEUE'],
              [labels.parallel, 'PARALLEL'],
              [labels.restart, 'RESTART'],
            ]),
            'POLICY'
          );
        this.appendStatementInput('DO');
        this.setColour(palette.error.main);
      },
    };
  });
  (
    [
      'color',
      'distance',
      'tilt',
      'rotation',
      'battery',
      'current',
      'voltage',
      'rssi',
      'attach',
      'detach',
    ] as const
  ).forEach((kind) => {
    Blockly.Blocks[`wcp_when_${kind}`] = {
      init() {
        const source =
          kind === 'battery' ||
          kind === 'current' ||
          kind === 'voltage' ||
          kind === 'rssi' ||
          kind === 'attach' ||
          kind === 'detach'
            ? 'hubs'
            : kind;
        const row = this.appendDummyInput()
          .appendField(blockIcon(eventIcons[kind], labels[kind]))
          .appendField(labels.when)
          .appendField(labels[kind])
          .appendField(new Blockly.FieldDropdown(dropdown(source)), 'TARGET');
        if (kind === 'tilt')
          row.appendField(
            new Blockly.FieldDropdown([
              ['X', '0'],
              ['Y', '1'],
              ['Z', '2'],
            ]),
            'AXIS'
          );
        if (kind === 'color') {
          row.appendField(new Blockly.FieldDropdown(colorOptions()), 'VALUE');
          this.appendDummyInput()
            .appendField(labels.minimumDuration)
            .appendField(
              new Blockly.FieldNumber(0, 0, 2147483647, 1),
              'DURATION'
            );
        } else if (
          kind !== 'rotation' &&
          kind !== 'attach' &&
          kind !== 'detach'
        ) {
          row
            .appendField(
              new Blockly.FieldDropdown([
                ['=', 'EQ'],
                ['<', 'LT'],
                ['≤', 'LTE'],
                ['>', 'GT'],
                ['≥', 'GTE'],
              ]),
              'OP'
            )
            .appendField(new Blockly.FieldNumber(0), 'VALUE');
        }
        this.appendDummyInput()
          .appendField(labels.repeatPolicy)
          .appendField(
            new Blockly.FieldDropdown([
              [labels.ignore, 'IGNORE'],
              [labels.queue, 'QUEUE'],
              [labels.parallel, 'PARALLEL'],
              [labels.restart, 'RESTART'],
            ]),
            'POLICY'
          );
        this.appendStatementInput('DO');
        this.setColour(palette.error.main);
      },
    };
  });
}
defineBlocks();

export { Blockly };
