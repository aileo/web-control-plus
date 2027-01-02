import { test } from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import {
  mount,
  fakeHub,
  project,
  create,
  lego,
  loadSource,
  click,
  button,
  input,
  key,
  pointer,
} from './helpers/controls.ts';
import {
  programReferences,
  runProgram,
  type ProgramHost,
  type ProgramTrace,
} from '../src/core/program-runtime.ts';

const target = (uuid: string, port: string) => JSON.stringify([uuid, port]);
const number = (value: number) => ({
  shadow: { type: 'math_number', fields: { NUM: value } },
});
const motor = (uuid: string, speed: number, next?: object) => ({
  type: 'wcp_motor',
  fields: { TARGET: target(uuid, 'A') },
  inputs: { SPEED: number(speed) },
  ...(next ? { next: { block: next } } : {}),
});
const wait = (seconds: number, next?: object) => ({
  type: 'wcp_wait',
  inputs: { SECONDS: number(seconds) },
  ...(next ? { next: { block: next } } : {}),
});
const workspace = (block: object) => ({
  blocks: { languageVersion: 0, blocks: [block] },
});
const pause = (milliseconds: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds);
  });
const clickToolbox = async (element: Element) => {
  await act(() => {
    ['pointerdown', 'pointerup'].forEach((type) =>
      element.dispatchEvent(
        new window.PointerEvent(type, {
          bubbles: true,
          pointerId: 1,
          pointerType: 'mouse',
        })
      )
    );
  });
};

test('program layout accepts both sizes, validates occupancy and persists without editing', async (t) => {
  const view = await mount(t, { instructions: true });
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  assert.deepEqual([tile.w, tile.h], [2, 2]);
  const tileId = tile.id;
  const code = workspace(motor('hub-one', 40));
  await act(() => view.api.updateProgram(tile.id, 'Train', code));
  await act(() =>
    view.api.markProjectSaved(view.api.snapshotProject('Layout'))
  );
  await act(() =>
    view.api.updateProgramLayout(tile.id, { x: 9, y: 5, w: 1, h: 1 })
  );
  assert.equal(view.api.programs[0].workspace, code);
  assert.equal(view.api.programs[0].title, 'Train');
  assert.equal(view.api.projectDirty, true);
  const saved = view.api.snapshotProject('Layout');
  const parsed = project.parseProject(project.serializeProject(saved));
  assert.deepEqual(
    [
      parsed.programs?.[0].x,
      parsed.programs?.[0].y,
      parsed.programs?.[0].w,
      parsed.programs?.[0].h,
    ],
    [9, 5, 1, 1]
  );
  const hasKey = (cause: unknown, expectedKey: string) =>
    Boolean(
      cause &&
      typeof cause === 'object' &&
      'key' in cause &&
      cause.key === expectedKey
    );
  const previous = view.api.programs[0];
  await act(() => {
    view.api.updateProgramLayout(tileId, { x: 9, y: 4, w: 1, h: 1 });
    assert.throws(
      () =>
        view.api.updateProgramLayout(
          tileId,
          { x: 8, y: 4, w: 1, h: 1 },
          previous
        ),
      (cause) => hasKey(cause, 'programChanged')
    );
    view.api.updateProgramLayout(tileId, { x: 9, y: 5, w: 1, h: 1 });
  });
  for (const rect of [
    { x: 9, y: 5, w: 2, h: 2 },
    { x: 0, y: 0, w: 1, h: 1 },
    { x: -1, y: 5, w: 1, h: 1 },
    { x: 4.5, y: 4, w: 1, h: 1 },
  ]) {
    assert.throws(
      () => view.api.updateProgramLayout(tileId, rect),
      (cause) => hasKey(cause, 'errorPosition')
    );
  }
  for (const size of [
    { w: 1, h: 2 },
    { w: 2, h: 1 },
    { w: 3, h: 3 },
  ]) {
    assert.throws(
      () => view.api.updateProgramLayout(tileId, { x: 4, y: 3, ...size }),
      (cause) => hasKey(cause, 'errorProgramSize')
    );
    assert.throws(
      () =>
        project.validateProject({
          ...saved,
          programs: [{ ...saved.programs![0], ...size }],
        }),
      /invalid program/
    );
  }
  await act(() => view.api.restoreProject(parsed));
  assert.deepEqual([view.api.programs[0].w, view.api.programs[0].h], [1, 1]);
  assert.equal(view.api.projectDirty, false);
  let other!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    other = view.api.addProgram();
  });
  assert.throws(
    () =>
      view.api.updateProgramLayout(tile.id, {
        x: other.x,
        y: other.y,
        w: 1,
        h: 1,
      }),
    (cause) => hasKey(cause, 'errorPosition')
  );
  fakeHub();
  await act(() => view.api.addHub());
  const control = await create(view, 'stop', 'A', { w: 1, h: 1 });
  assert.throws(
    () =>
      view.api.updateProgramLayout(tile.id, {
        x: control.x,
        y: control.y,
        w: 1,
        h: 1,
      }),
    (cause) => hasKey(cause, 'errorPosition')
  );
  await act(() => view.api.addBoard());
  assert.throws(
    () => view.api.updateProgramLayout(tile.id, { x: 4, y: 3, w: 2, h: 2 }),
    (cause) => hasKey(cause, 'programChanged')
  );
});

test('program handles move and resize at different scales without interrupting a run', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const view = await mount(t, { render: () => React.createElement(Main) });
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  const code = workspace(motor(hub.uuid, 30, wait(60)));
  await act(() => view.api.updateProgram(tile.id, 'Train', code));
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  const state = view.api.programStates.get(tile.id);
  const tileId = tile.id;
  const board = document.querySelector<HTMLElement>('[data-control-board]');
  assert.ok(board);
  for (const width of [360, 180, 1440]) {
    const step = width / 10;
    board.getBoundingClientRect = () =>
      new window.DOMRect(100, 50, width, width * 0.6);
    await act(() =>
      view.api.updateProgramLayout(tileId, { x: 4, y: 3, w: 2, h: 2 })
    );
    await pointer(button('Move Train'), 'pointerdown', {
      clientX: 100,
      clientY: 50,
    });
    await pointer(board, 'pointermove', {
      clientX: 100 + step,
      clientY: 50 + step,
    });
    assert.ok(document.querySelector('[data-layout-preview="valid"]'));
    await pointer(board, 'pointerup', {
      clientX: 100 + step,
      clientY: 50 + step,
    });
    assert.deepEqual([view.api.programs[0].x, view.api.programs[0].y], [5, 4]);
    await pointer(button('Resize Train'), 'pointerdown', {
      clientX: 100,
      clientY: 50,
    });
    await pointer(board, 'pointerup', {
      clientX: 100 - step,
      clientY: 50 - step,
    });
    assert.deepEqual([view.api.programs[0].w, view.api.programs[0].h], [1, 1]);
    assert.equal(window.getComputedStyle(button('Stop')).width, '48px');
    await pointer(button('Resize Train'), 'pointerdown', {
      clientX: 100,
      clientY: 50,
    });
    await pointer(board, 'pointerup', {
      clientX: 100 + step,
      clientY: 50 + step,
    });
    assert.deepEqual([view.api.programs[0].w, view.api.programs[0].h], [2, 2]);
    assert.equal(window.getComputedStyle(button('Stop')).width, '80px');
    assert.equal(view.api.programStates.get(tile.id), state);
    assert.equal(view.api.programs[0].workspace, code);
    assert.deepEqual(
      hub.devices.A.speeds.map(([speed]) => speed),
      [30]
    );
  }
  await act(() => view.api.stopProgram(tile.id));
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [30, 0]
  );
});

test('program gestures reject collisions and cancel stale or cross-board changes', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const view = await mount(t, {
    instructions: true,
    render: () => React.createElement(Main),
  });
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram('Train');
  });
  const board = document.querySelector<HTMLElement>('[data-control-board]');
  assert.ok(board);
  board.getBoundingClientRect = () => new window.DOMRect(0, 0, 100, 60);
  await pointer(button('Move Train'), 'pointerdown');
  await pointer(board, 'pointermove', { clientX: -tile.x * 10 });
  assert.ok(document.querySelector('[data-layout-preview="invalid"]'));
  await pointer(board, 'pointerup', { clientX: -tile.x * 10 });
  assert.equal(view.api.programs[0].x, tile.x);
  await pointer(button('Move Train'), 'pointerdown');
  await pointer(board, 'pointermove', { clientX: 10 });
  await pointer(board, 'pointercancel', { pointerId: 2 });
  assert.ok(document.querySelector('[data-layout-preview]'));
  await pointer(board, 'pointercancel');
  assert.equal(document.querySelector('[data-layout-preview]'), null);
  await pointer(button('Move Train'), 'pointerdown');
  await act(() =>
    view.api.updateProgramLayout(tile.id, { x: 7, y: 3, w: 2, h: 2 })
  );
  await pointer(board, 'pointerup', { clientX: 10 });
  assert.deepEqual([view.api.programs[0].x, view.api.programs[0].y], [7, 3]);
  await pointer(button('Move Train'), 'pointerdown');
  await act(() => view.api.addBoard());
  assert.equal(document.querySelector('[data-layout-preview]'), null);
  await pointer(board, 'pointerup', { clientX: 10 });
  assert.deepEqual([view.api.programs[0].x, view.api.programs[0].y], [7, 3]);
});

test('mixed tiles share shadows and spatial order; compact status stays accessible in French', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const view = await mount(t, { render: () => React.createElement(Main) });
  const hub = fakeHub();
  hub.name = 'Train hub';
  await act(() => view.api.addHub());
  const control = await create(view, 'stop', 'A', { w: 1, h: 1 });
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram('Train');
  });
  await act(() =>
    view.api.updateProgram(tile.id, 'Train', workspace(motor('missing', 30)))
  );
  await act(() =>
    view.api.updateProgramLayout(tile.id, { x: 9, y: 5, w: 1, h: 1 })
  );
  const tileElement = document.querySelector<HTMLElement>(
    `[data-program-id="${tile.id}"]`
  );
  const controlElement = document.querySelector<HTMLElement>(
    `[data-control-id="${control.id}"] section`
  );
  assert.ok(tileElement && controlElement);
  assert.equal(
    window.getComputedStyle(tileElement).boxShadow,
    window.getComputedStyle(controlElement).boxShadow
  );
  assert.notEqual(window.getComputedStyle(tileElement).boxShadow, '');
  const order = () =>
    [...document.querySelectorAll('[data-program-id], [data-control-id]')].map(
      (element) =>
        element.getAttribute('data-program-id') ??
        element.getAttribute('data-control-id')
    );
  assert.deepEqual(order(), [control.id, tile.id]);
  await act(() => view.api.update(control.id, { x: 8, y: 4 }));
  await act(() =>
    view.api.updateProgramLayout(tile.id, { x: 3, y: 0, w: 1, h: 1 })
  );
  assert.deepEqual(order(), [tile.id, control.id]);
  await act(() => view.api.setLocale('fr'));
  assert.ok(tileElement.querySelector('[aria-label="Déplacer Train"]'));
  assert.ok(tileElement.querySelector('[aria-label="Redimensionner Train"]'));
  const badge = tileElement.querySelector<HTMLElement>(
    '[role="img"][tabindex="0"]'
  );
  assert.ok(badge);
  assert.equal(badge.getAttribute('aria-label'), 'missing (Hors ligne)');
  await click(button('Démarrer'));
  const error = tileElement.querySelector<HTMLElement>('[role="alert"]');
  assert.ok(error);
  assert.equal(error.tabIndex, 0);
  assert.ok(error.getAttribute('aria-label'));
  assert.equal(
    tileElement,
    document.querySelector(`[data-program-id="${tile.id}"]`)
  );
});

test('flow toolbox offers if/else before if and both branches survive serialization', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const view = await mount(t, { render: () => React.createElement(Main) });
  fakeHub('one');
  await act(() => view.api.addHub());
  await act(() => {
    view.api.addProgram();
  });
  await click(button('Settings for Program'));
  const { Blockly } = loadSource('core/program-blocks');
  const editor = Blockly.getMainWorkspace();
  assert.ok(editor instanceof Blockly.WorkspaceSvg);
  const flow = [...document.querySelectorAll('.blocklyToolboxCategory')].find(
    (category) => category.textContent === 'Flow'
  );
  assert.ok(flow);
  await clickToolbox(flow);
  const flyout = editor.getToolbox()?.getFlyout();
  assert.ok(flyout);
  const conditions = flyout
    .getWorkspace()
    .getTopBlocks(false)
    .filter((block) => block.type === 'controls_if');
  assert.equal(conditions.length, 2);
  assert.ok(conditions[0].getInput('ELSE'));
  assert.equal(conditions[1].getInput('ELSE'), null);
  const code = workspace({
    type: 'controls_if',
    extraState: { hasElse: true },
    inputs: {
      IF0: { block: { type: 'logic_boolean', fields: { BOOL: 'TRUE' } } },
      DO0: { block: motor('one', 20) },
      ELSE: { block: motor('one', 30) },
    },
  });
  await act(() => Blockly.serialization.workspaces.load(code, editor));
  const saved = Blockly.serialization.workspaces.save(editor);
  assert.ok(editor.getTopBlocks(false)[0].getInput('ELSE'));
  const speeds: number[] = [];
  const operations: ProgramHost = {
    motor: async (_target, speed) => {
      speeds.push(speed);
    },
    led: async () => {},
    sensor: async () => 0,
  };
  await runProgram(saved, operations, new AbortController().signal);
  const condition = editor.getTopBlocks(false)[0].getInputTargetBlock('IF0');
  assert.ok(condition);
  await act(() => condition.setFieldValue('FALSE', 'BOOL'));
  await runProgram(
    Blockly.serialization.workspaces.save(editor),
    operations,
    new AbortController().signal
  );
  assert.deepEqual(speeds, [20, 30]);
});

test('variable removal protects every reference and supports undo', async () => {
  const { Blockly, configureProgramBlocks, removeUnusedProgramVariable } =
    loadSource('core/program-blocks');
  configureProgramBlocks(new Map(), new Map(), {
    decrement: 'decrease %1 by %2',
    decrementHint: '',
    variableInUse: 'Variable is in use',
    variableReadOnly: 'Workspace is read only',
    variableMissing: 'Variable is missing',
  });
  const editor = new Blockly.Workspace();
  try {
    const variable = editor.getVariableMap().createVariable('Score');
    const id = variable.getId();
    for (const type of [
      'variables_get',
      'variables_set',
      'math_change',
      'wcp_decrement',
    ]) {
      const block = editor.newBlock(type);
      block.setFieldValue(id, 'VAR');
      block.setDisabledReason(true, 'test');
      assert.equal(removeUnusedProgramVariable(editor, id), 'used', type);
      assert.equal(editor.getBlockById(block.id), block);
      block.dispose();
    }
    const parent = editor.newBlock('variables_set');
    const child = editor.newBlock('variables_get');
    child.setFieldValue(id, 'VAR');
    const connection = parent.getInput('VALUE')?.connection;
    assert.ok(connection && child.outputConnection);
    connection.connect(child.outputConnection);
    assert.equal(removeUnusedProgramVariable(editor, id), 'used');
    parent.dispose();
    await pause(0);
    editor.clearUndo();
    assert.equal(removeUnusedProgramVariable(editor, id), 'deleted');
    await pause(0);
    assert.equal(editor.getVariableMap().getVariableById(id), null);
    editor.undo(false);
    assert.ok(editor.getVariableMap().getVariableById(id));
    editor.undo(true);
    assert.equal(editor.getVariableMap().getVariableById(id), null);
    assert.equal(removeUnusedProgramVariable(editor, id), 'missing');
  } finally {
    editor.dispose();
  }
});

test('variable dropdown and removal dialog preserve used blocks', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const view = await mount(t, { render: () => React.createElement(Main) });
  await act(() => {
    view.api.addProgram();
  });
  await click(button('Settings for Program'));
  const { Blockly } = loadSource('core/program-blocks');
  const editor = Blockly.getMainWorkspace();
  assert.ok(editor instanceof Blockly.WorkspaceSvg);
  const used = editor.getVariableMap().createVariable('Used');
  const unused = editor.getVariableMap().createVariable('Unused');
  const block = editor.newBlock('variables_get');
  block.setFieldValue(used.getId(), 'VAR');
  const alert = t.mock.method(Blockly.dialog, 'alert', () => {});
  const field = block.getField('VAR');
  assert.ok(field);
  const select = Reflect.get(field, 'onItemSelected_').bind(field);
  select(null, { getValue: () => Blockly.DELETE_VARIABLE_ID });
  assert.equal(
    alert.mock.calls[0].arguments[0],
    'Remove all blocks using this variable first.'
  );
  assert.ok(editor.getBlockById(block.id));
  const callback = editor.getButtonCallback('WCP_REMOVE_VARIABLE');
  assert.ok(callback);
  const category = [
    ...document.querySelectorAll('.blocklyToolboxCategory'),
  ].find((item) => item.textContent === 'Variables');
  assert.ok(category);
  await clickToolbox(category);
  const flyoutWorkspace = editor.getToolbox()?.getFlyout()?.getWorkspace();
  assert.ok(flyoutWorkspace);
  const flyoutField = flyoutWorkspace
    .getAllBlocks(false)
    .map((item) => item.getField('VAR'))
    .find(
      (item) =>
        item instanceof Blockly.FieldVariable &&
        item.getVariable()?.getId() === used.getId()
    );
  assert.ok(flyoutField);
  Reflect.get(flyoutField, 'onItemSelected_').call(flyoutField, null, {
    getValue: () => Blockly.DELETE_VARIABLE_ID,
  });
  assert.equal(
    alert.mock.calls[1].arguments[0],
    'Remove all blocks using this variable first.'
  );
  assert.ok(editor.getBlockById(block.id));
  const removeFlyoutButton = [
    ...document.querySelectorAll('.blocklyFlyoutButton'),
  ].find((item) => item.textContent?.includes('Remove variable'));
  assert.ok(removeFlyoutButton);
  await clickToolbox(removeFlyoutButton);
  const usedButton = button('Remove variable Used');
  assert.ok(usedButton instanceof window.HTMLButtonElement);
  assert.equal(usedButton.disabled, true);
  await click(button('Remove variable Unused'));
  assert.equal(editor.getVariableMap().getVariableById(unused.getId()), null);
  assert.ok(editor.getBlockById(block.id));
  await act(() => view.api.setLocale('fr'));
  const frenchButton = button('Supprimer la variable Used');
  assert.ok(frenchButton instanceof window.HTMLButtonElement);
  assert.equal(frenchButton.disabled, true);
  await click(button('Fermer'));
  await act(() => editor.setIsReadOnly(true));
  select(null, { getValue: () => Blockly.DELETE_VARIABLE_ID });
  assert.equal(
    alert.mock.calls[2].arguments[0],
    'Arrêtez l’essai avant de supprimer une variable.'
  );
  assert.ok(editor.getBlockById(block.id));
});

test('explicit variable decrement subtracts, survives Blockly serialization, and preserves increment', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const view = await mount(t, { render: () => React.createElement(Main) });
  fakeHub('one');
  await act(() => view.api.addHub());
  await act(() => {
    view.api.addProgram();
  });
  await click(button('Settings for Program'));
  const { Blockly } = loadSource('core/program-blocks');
  const editor = Blockly.getMainWorkspace();
  assert.ok(editor instanceof Blockly.WorkspaceSvg);
  const variable = editor.getVariableMap().createVariable('Score');
  assert.ok(variable);
  const contents = editor.getToolboxCategoryCallback('VARIABLE')!(editor);
  assert.ok(Array.isArray(contents));
  const define = contents.find(
    (item) =>
      'kind' in item &&
      item.kind === 'block' &&
      'type' in item &&
      item.type === 'variables_set'
  );
  assert.ok(define && 'kind' in define && define.kind === 'block');
  await act(() => {
    const defined = Blockly.serialization.blocks.append(
      { ...define, type: 'variables_set' },
      editor
    );
    const value = defined.getInputTargetBlock('VALUE');
    assert.ok(value);
    assert.equal(value.isShadow(), true);
    assert.equal(value.getFieldValue('NUM'), 0);
    value.setFieldValue(4, 'NUM');
    const saved = Blockly.serialization.workspaces.save(editor);
    Blockly.serialization.workspaces.load(saved, editor);
    assert.equal(
      editor
        .getBlockById(defined.id)
        ?.getInputTargetBlock('VALUE')
        ?.getFieldValue('NUM'),
      4
    );
  });
  const increment = contents.find(
    (item) =>
      'kind' in item &&
      item.kind === 'block' &&
      'type' in item &&
      item.type === 'math_change'
  );
  const decrement = contents.find(
    (item) =>
      'kind' in item &&
      item.kind === 'block' &&
      'type' in item &&
      item.type === 'wcp_decrement'
  );
  assert.ok(increment && decrement);
  assert.ok('inputs' in decrement);
  assert.equal(
    JSON.stringify(decrement.inputs),
    JSON.stringify('inputs' in increment ? increment.inputs : undefined)
  );
  assert.match(JSON.stringify(decrement.inputs), /"NUM":1/);
  const code = {
    variables: [{ id: variable.getId(), name: 'Score' }],
    ...workspace({
      type: 'variables_set',
      fields: { VAR: { id: variable.getId() } },
      inputs: { VALUE: number(10) },
      next: {
        block: {
          type: 'wcp_decrement',
          fields: { VAR: { id: variable.getId() } },
          inputs: { DELTA: number(3) },
          next: {
            block: {
              type: 'math_change',
              fields: { VAR: { id: variable.getId() } },
              inputs: { DELTA: number(2) },
              next: {
                block: {
                  type: 'wcp_motor',
                  fields: { TARGET: target('one', 'A') },
                  inputs: {
                    SPEED: {
                      block: {
                        type: 'variables_get',
                        fields: { VAR: { id: variable.getId() } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }),
  };
  await act(() => Blockly.serialization.workspaces.load(code, editor));
  const block = editor
    .getAllBlocks(false)
    .find((item) => item.type === 'wcp_decrement');
  assert.ok(block);
  assert.match(block.toString(), /decrease Score by 3/);
  await act(() => view.api.setLocale('fr'));
  const frenchBlock = editor
    .getAllBlocks(false)
    .find((item) => item.type === 'wcp_decrement');
  assert.ok(frenchBlock);
  assert.match(frenchBlock.toString(), /diminuer Score de 3/);
  const serialized = Blockly.serialization.workspaces.save(editor);
  await click(button('Enregistrer'));
  const saved = project.parseProject(
    project.serializeProject(view.api.snapshotProject('Variables'))
  );
  assert.match(JSON.stringify(saved.programs?.[0].workspace), /wcp_decrement/);
  const speeds: number[] = [];
  await runProgram(
    serialized,
    {
      motor: async (_target, speed) => {
        speeds.push(speed);
      },
      led: async () => {},
      sensor: async () => 0,
    },
    new AbortController().signal
  );
  assert.deepEqual(speeds, [9]);
  const invalid = {
    variables: code.variables,
    ...workspace({
      type: 'wcp_decrement',
      fields: { VAR: { id: variable.getId() } },
    }),
  };
  await assert.rejects(
    runProgram(
      invalid,
      { motor: async () => {}, led: async () => {}, sensor: async () => 0 },
      new AbortController().signal
    ),
    /missing input/
  );
});

test('Blockly workspace serialization executes in the program interpreter', async () => {
  const { Blockly, configureProgramBlocks } = loadSource('core/program-blocks');
  configureProgramBlocks(new Map(), new Map(), { wait: 'Wait' });
  const editor = new Blockly.Workspace();
  try {
    const block = editor.newBlock('wcp_wait');
    assert.ok(
      block.inputList.some((row) =>
        row.fieldRow.some((field) => field instanceof Blockly.FieldImage)
      )
    );
    const value = editor.newBlock('math_number');
    value.setFieldValue('0', 'NUM');
    block.getInput('SECONDS')!.connection!.connect(value.outputConnection!);
    const saved = Blockly.serialization.workspaces.save(editor);
    await runProgram(
      saved,
      {
        motor: async () => {
          throw new Error('Unexpected motor');
        },
        led: async () => {
          throw new Error('Unexpected LED');
        },
        sensor: async () => {
          throw new Error('Unexpected sensor');
        },
      },
      new AbortController().signal
    );
  } finally {
    editor.dispose();
  }
});

test('the LED dropdown offers every named color and preserves RGB values through serialization', async () => {
  const { Blockly, configureProgramBlocks } = loadSource('core/program-blocks');
  const colors = [
    ['Rouge', '#ff0000'],
    ['Vert', '#00ff00'],
    ['Bleu', '#0000ff'],
    ['Jaune', '#ffff00'],
    ['Blanc', '#ffffff'],
    ['Rose', '#f48fb1'],
    ['Violet', '#8e44ad'],
    ['Bleu clair', '#81d4fa'],
    ['Cyan', '#00bcd4'],
    ['Orange', '#fb8c00'],
    ['Noir', '#000000'],
  ];
  configureProgramBlocks(
    new Map(),
    new Map(),
    {
      led: 'Voyant',
      unavailable: 'Indisponible',
      red: 'Rouge',
      green: 'Vert',
      blue: 'Bleu',
      yellow: 'Jaune',
      white: 'Blanc',
      pink: 'Rose',
      purple: 'Violet',
      lightBlue: 'Bleu clair',
      cyan: 'Cyan',
      orange: 'Orange',
      black: 'Noir',
    },
    [{ uuid: 'hub-one', port: 'LED', kind: 'wcp_led' }]
  );
  const editor = new Blockly.Workspace();
  const restored = new Blockly.Workspace();
  try {
    const block = editor.newBlock('wcp_led');
    const field = block.getField('COLOR');
    assert.ok(field instanceof Blockly.FieldDropdown);
    assert.deepEqual(
      Array.from(field.getOptions(false), (option) => Array.from(option)),
      colors
    );
    assert.equal(block.getFieldValue('COLOR'), '#ff0000');
    const commands: string[] = [];
    for (const [, color] of colors) {
      block.setFieldValue(color, 'COLOR');
      const saved = Blockly.serialization.workspaces.save(editor);
      Blockly.serialization.workspaces.load(saved, restored);
      assert.equal(
        restored.getAllBlocks(false)[0].getFieldValue('COLOR'),
        color
      );
      // eslint-disable-next-line no-await-in-loop
      await runProgram(
        saved,
        {
          motor: async () => assert.fail('Unexpected motor'),
          sensor: async () => assert.fail('Unexpected sensor'),
          led: async (device, rgb) => {
            assert.deepEqual(device, { uuid: 'hub-one', port: 'LED' });
            commands.push(rgb);
          },
        },
        new AbortController().signal
      );
    }
    assert.deepEqual(
      commands,
      colors.map(([, color]) => color)
    );
  } finally {
    editor.dispose();
    restored.dispose();
  }
});

test('color blocks localize choices while preserving codes and offline targets', () => {
  const { Blockly, configureProgramBlocks } = loadSource('core/program-blocks');
  const unavailable = configureProgramBlocks(
    new Map(),
    new Map(),
    {
      color: 'Couleur détectée',
      colorValue: 'Couleur',
      unavailable: 'Indisponible',
      noColor: 'Aucune couleur',
      black: 'Noir',
      pink: 'Rose',
      purple: 'Violet',
      blue: 'Bleu',
      lightBlue: 'Bleu clair',
      cyan: 'Cyan',
      green: 'Vert',
      yellow: 'Jaune',
      orange: 'Orange',
      red: 'Rouge',
      white: 'Blanc',
      when: 'Quand',
      minimumDuration: 'Pendant au moins (ms)',
      repeatPolicy: 'Répétition',
      ignore: 'Ignorer',
      queue: 'Attendre',
      parallel: 'Parallèle',
      restart: 'Redémarrer',
    },
    [{ uuid: 'hub-one', port: 'B', kind: 'wcp_color' }]
  );
  assert.ok(unavailable.has('wcp_color'));
  const editor = new Blockly.Workspace();
  const restored = new Blockly.Workspace();
  try {
    const sensor = editor.newBlock('wcp_color');
    const color = editor.newBlock('wcp_color_value');
    assert.equal(sensor.getFieldValue('TARGET'), target('hub-one', 'B'));
    const field = color.getField('VALUE');
    assert.ok(field instanceof Blockly.FieldDropdown);
    assert.deepEqual(
      Array.from(field.getOptions(false), (option) => Array.from(option)),
      [
        ['Aucune couleur', '255'],
        ['Noir', '0'],
        ['Rose', '1'],
        ['Violet', '2'],
        ['Bleu', '3'],
        ['Bleu clair', '4'],
        ['Cyan', '5'],
        ['Vert', '6'],
        ['Jaune', '7'],
        ['Orange', '8'],
        ['Rouge', '9'],
        ['Blanc', '10'],
      ]
    );
    color.setFieldValue('9', 'VALUE');
    const event = editor.newBlock('wcp_when_color');
    assert.equal(event.getFieldValue('DURATION'), 0);
    event.setFieldValue('125', 'DURATION');
    const saved = Blockly.serialization.workspaces.save(editor);
    Blockly.serialization.workspaces.load(saved, restored);
    assert.equal(
      restored
        .getAllBlocks(false)
        .find((block) => block.type === 'wcp_color_value')
        ?.getFieldValue('VALUE'),
      '9'
    );
    assert.equal(
      restored
        .getAllBlocks(false)
        .find((block) => block.type === 'wcp_when_color')
        ?.getFieldValue('DURATION'),
      125
    );
    assert.deepEqual(
      programReferences(saved).sort((a, b) => a.kind.localeCompare(b.kind)),
      [
        { uuid: 'hub-one', port: 'B', kind: 'wcp_color' },
        { uuid: 'hub-one', port: 'B', kind: 'wcp_when_color' },
      ]
    );
  } finally {
    editor.dispose();
    restored.dispose();
  }
});

test('creating a program opens its editor and the tile can be edited again', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch');
  const Main = loadSource('components/pages/Main').default;
  const Header = loadSource('components/Header').default;
  const view = await mount(t, {
    render: () =>
      React.createElement(
        React.Fragment,
        null,
        React.createElement(Header),
        React.createElement(Main)
      ),
  });
  fakeHub();
  await act(() => view.api.addHub());
  const addProgram = button('Add program');
  assert.equal(addProgram.textContent, '');
  assert.ok(addProgram.querySelector('svg'));
  assert.ok(
    addProgram.closest('header')?.textContent?.includes('WEB Control Plus')
  );
  await click(addProgram);
  const toolbox = document.querySelector('.blocklyToolbox');
  assert.ok(toolbox);
  for (const name of [
    'Events',
    'Keyboard',
    'Motors',
    'Lights',
    'Flow',
    'Time',
  ]) {
    assert.ok(toolbox.textContent?.includes(name), name);
  }
  const headings = [...toolbox.querySelectorAll('[role="heading"]')];
  assert.deepEqual(
    headings.map((heading) => heading.textContent),
    ['Events', 'Actions', 'Sensors', 'Control']
  );
  assert.equal(toolbox.querySelector('[aria-expanded]'), null);
  assert.ok(
    [...toolbox.querySelectorAll('.blocklyToolboxCategory')].every((category) =>
      category.querySelector('.programToolboxIcon')
    )
  );
  const motors = [...toolbox.querySelectorAll('.blocklyToolboxCategory')].find(
    (category) => category.textContent === 'Motors'
  );
  assert.ok(motors);
  await clickToolbox(motors);
  assert.ok(
    document.querySelector('.blocklyFlyout')?.textContent?.includes('Motor')
  );
  await clickToolbox(headings[1]);
  assert.ok(motors.closest('[aria-selected="true"]'));
  assert.equal(toolbox.querySelector('[aria-expanded]'), null);
  assert.ok(button('Save'));
  assert.equal(view.api.programs.length, 1);
  await click(button('Cancel'));
  assert.equal(document.querySelector('.blocklyToolbox'), null);
  assert.equal(view.api.programs.length, 1);
  const settings = document.querySelector(
    '[data-program-id] button[aria-label^="Settings"]'
  );
  assert.ok(settings instanceof HTMLElement);
  await click(settings);
  assert.ok(document.querySelector('.blocklyToolbox'));
  const title = document.querySelector('[role="dialog"] input');
  assert.ok(title);
  await input(title, 'My program');
  await click(button('Save'));
  assert.equal(view.api.programs[0].title, 'My program');
  assert.equal(document.querySelector('.blocklyToolbox'), null);
  await click(button('Add program'));
  assert.ok(document.querySelector('.blocklyToolbox'));
  assert.equal(view.api.programs.length, 2);
  await click(button('Remove program'));
  assert.ok(document.getElementById('remove-program-title'));
  await click(button('Remove'));
  assert.equal(view.api.programs.length, 1);
  assert.equal(view.api.programs[0].title, 'My program');
  await act(() => view.api.addBoard());
  await click(button('Add program'));
  assert.equal(view.api.programs[1].boardId, view.api.selectedBoardId);
  assert.ok(document.querySelector('.blocklyToolbox'));
  assert.equal(fetch.mock.calls.length, 0);
});

test('editor toolbox follows connected hardware without losing saved or draft blocks', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const { Blockly } = loadSource('core/program-blocks');
  const view = await mount(t, { render: () => React.createElement(Main) });
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(tile.id, 'Hardware', workspace(motor('hub-one', 25)))
  );
  await click(button('Settings for Hardware'));
  const editor = Blockly.getMainWorkspace();
  assert.ok(editor instanceof Blockly.WorkspaceSvg);
  const categories = () =>
    [...document.querySelectorAll('.blocklyToolboxCategory')].map(
      (item) => item.textContent
    );
  assert.deepEqual(categories(), [
    'Keyboard',
    'Color',
    'Flow',
    'Time',
    'Logic and math',
    'Variables',
  ]);
  assert.deepEqual(
    [...document.querySelectorAll('.programToolboxHeading')].map(
      (item) => item.textContent
    ),
    ['Events', 'Sensors', 'Control']
  );
  const selectedMotor = editor
    .getAllBlocks(false)
    .find((block) => block.type === 'wcp_motor');
  assert.ok(selectedMotor);
  assert.equal(selectedMotor.getFieldValue('TARGET'), target('hub-one', 'A'));
  await act(() => {
    const draft = editor.newBlock('math_number');
    draft.setFieldValue('73', 'NUM');
    draft.initSvg();
    draft.render();
  });
  const hub = fakeHub();
  await act(() => view.api.addHub());
  assert.equal(Blockly.getMainWorkspace(), editor);
  for (const name of ['Motors', 'Lights', 'Hub', 'Distance', 'Tilt angle']) {
    assert.ok(categories().includes(name), name);
  }
  const flyoutTypes = async (name: string) => {
    const category = [
      ...document.querySelectorAll('.blocklyToolboxCategory'),
    ].find((item) => item.textContent === name);
    assert.ok(category);
    await clickToolbox(category);
    return editor
      .getToolbox()!
      .getFlyout()!
      .getWorkspace()
      .getTopBlocks(false)
      .map((block) => block.type);
  };
  assert.deepEqual(await flyoutTypes('Sensors'), [
    'wcp_when_color',
    'wcp_when_distance',
    'wcp_when_tilt',
  ]);
  assert.deepEqual(await flyoutTypes('Keyboard'), [
    'wcp_when_keyboard',
    'wcp_when_keyboard_released',
  ]);
  assert.deepEqual(await flyoutTypes('Color'), [
    'wcp_color',
    'wcp_color_value',
  ]);
  await act(() => hub.emit('detach', hub.devices.B));
  assert.equal(categories().includes('Distance'), false);
  assert.deepEqual(await flyoutTypes('Color'), ['wcp_color_value']);
  assert.deepEqual(await flyoutTypes('Sensors'), ['wcp_when_tilt']);
  await act(() => hub.emit('attach', hub.devices.B));
  assert.ok(categories().includes('Distance'));
  await act(() => hub.disconnect());
  assert.equal(categories().includes('Motors'), false);
  assert.equal(categories().includes('Lights'), false);
  assert.equal(categories().includes('Hub'), false);
  assert.equal(categories().includes('Sensors'), false);
  assert.deepEqual(await flyoutTypes('Color'), ['wcp_color_value']);
  assert.equal(Blockly.getMainWorkspace(), editor);
  fakeHub('light-only', undefined, { LED: hub.devices.LED });
  await act(() => view.api.addHub());
  assert.ok(categories().includes('Lights'));
  assert.ok(categories().includes('Hub'));
  assert.equal(categories().includes('Motors'), false);
  assert.equal(categories().includes('Sensors'), false);
  assert.deepEqual(await flyoutTypes('Lights'), ['wcp_led']);
  await click(button('Save'));
  const saved = view.api.programs[0].workspace;
  assert.deepEqual(programReferences(saved), [
    { uuid: 'hub-one', port: 'A', kind: 'wcp_motor' },
  ]);
  assert.match(JSON.stringify(saved), /"NUM":73/);
});

test('removing a running program from its editor stops its motor', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const view = await mount(t, { render: () => React.createElement(Main) });
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(tile.id, 'Train', workspace(motor(hub.uuid, 20)))
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  await click(button('Settings for Train'));
  assert.equal((button('Save') as HTMLButtonElement).disabled, true);
  await click(button('Remove program'));
  await click(button('Remove'));
  assert.equal(view.api.programs.length, 0);
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [20, 0]
  );
});

test('an editor test runs the unsaved draft, locks editing, and saves only after Stop', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const { Blockly } = loadSource('core/program-blocks');
  const view = await mount(t, { render: () => React.createElement(Main) });
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
    view.api.updateProgram(tile.id, 'Saved', workspace(motor(hub.uuid, 20)));
    view.api.markProjectSaved(view.api.snapshotProject('Draft tests'));
  });
  const saved = view.api.programs[0].workspace;
  const baseline = project.projectContentKey(
    view.api.snapshotProject('Draft tests')
  );
  assert.equal(view.api.projectDirty, false);
  await click(button('Settings for Saved'));
  const editor = Blockly.getMainWorkspace();
  assert.ok(editor instanceof Blockly.WorkspaceSvg);
  const title = document.querySelector('[role="dialog"] input');
  assert.ok(title instanceof HTMLInputElement);
  await input(title, 'Draft');
  await act(() =>
    Blockly.serialization.workspaces.load(
      workspace(motor(hub.uuid, 65, wait(60, motor(hub.uuid, 90)))),
      editor
    )
  );
  await click(button('Run test'));
  await act(() => pause(20));
  assert.equal(editor.isReadOnly(), true);
  assert.equal(editor.getAllBlocks(false)[0].isEditable(), false);
  assert.equal(title.disabled, true);
  assert.equal((button('Save') as HTMLButtonElement).disabled, true);
  assert.equal((button('Remove program') as HTMLButtonElement).disabled, true);
  assert.equal(view.api.programs[0].title, 'Saved');
  assert.equal(view.api.programs[0].workspace, saved);
  assert.equal(view.api.projectDirty, false);
  assert.equal(
    project.projectContentKey(view.api.snapshotProject('Draft tests')),
    baseline
  );
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [65]
  );
  await click(button('Stop test'));
  assert.equal(editor.isReadOnly(), false);
  assert.equal(title.disabled, false);
  assert.equal((button('Save') as HTMLButtonElement).disabled, false);
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [65, 0]
  );
  await click(button('Save'));
  assert.equal(view.api.programs[0].title, 'Draft');
  assert.match(JSON.stringify(view.api.programs[0].workspace), /"NUM":65/);
  assert.equal(view.api.projectDirty, true);
  assert.equal(document.querySelector('.blocklyToolbox'), null);
});

test('draft snapshots are immutable, exclusively owned, validated and independent of saved runs', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
    view.api.updateProgram(tile.id, 'Saved', workspace(motor(hub.uuid, 20)));
  });
  const controller = new AbortController();
  const owner = {};
  const action = motor(hub.uuid, 70);
  const draft = workspace(wait(0.05, action));
  await act(async () => {
    await view.api.startProgram(tile.id, {
      workspace: draft,
      owner,
      signal: controller.signal,
    });
    action.inputs.SPEED.shadow.fields.NUM = 99;
    await assert.rejects(view.api.startProgram(tile.id), /already running/);
    await assert.rejects(
      view.api.startProgram(tile.id, {
        workspace: draft,
        owner: {},
        signal: new AbortController().signal,
      }),
      /already running/
    );
    await view.api.stopProgram(tile.id, { owner: {} });
    await pause(80);
  });
  assert.equal(view.api.programStates.get(tile.id)?.running, true);
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [70]
  );
  assert.equal(view.api.programs[0].title, 'Saved');
  assert.match(JSON.stringify(view.api.programs[0].workspace), /"NUM":20/);
  await act(async () => {
    controller.abort();
    await view.api.stopProgram(tile.id, { owner });
  });
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [70, 0]
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
    await view.api.stopProgram(tile.id);
  });
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [70, 0, 20, 0]
  );
  await act(async () => {
    await assert.rejects(
      view.api.startProgram(tile.id, {
        workspace: workspace(motor('missing', 80)),
        owner: {},
        signal: new AbortController().signal,
      }),
      /unavailable/
    );
    const cancelled = new AbortController();
    cancelled.abort();
    await assert.rejects(
      view.api.startProgram(tile.id, {
        workspace: draft,
        owner: {},
        signal: cancelled.signal,
      }),
      { name: 'AbortError' }
    );
  });
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [70, 0, 20, 0]
  );
});

test('draft keyboard events are restricted to their focused editor test area', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const { Blockly } = loadSource('core/program-blocks');
  const { canHandleKeyboardShortcut } = loadSource('hooks/useControlKeyboard');
  const view = await mount(t, { render: () => React.createElement(Main) });
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram('Keys');
  });
  await click(button('Settings for Keys'));
  const editor = Blockly.getMainWorkspace();
  await act(() =>
    Blockly.serialization.workspaces.load(
      workspace({
        type: 'wcp_when_keyboard',
        fields: { KEY: 'a', POLICY: 'IGNORE' },
        inputs: { DO: { block: motor(hub.uuid, 55) } },
      }),
      editor
    )
  );
  await click(button('Run test'));
  await act(() => pause(20));
  assert.equal(view.api.programStates.get(tile.id)?.running, true);
  const area = document.querySelector(
    '[aria-describedby="program-test-keyboard-hint"]'
  );
  assert.ok(area instanceof HTMLElement);
  await key(window, 'keydown', 'a');
  await key(window, 'keyup', 'a');
  await act(() => area.focus());
  assert.equal(
    canHandleKeyboardShortcut(
      new window.KeyboardEvent('keydown', { key: 'a' })
    ),
    false
  );
  await key(area, 'keydown', 'a', { ctrlKey: true });
  await key(area, 'keydown', 'a', { repeat: true });
  const menu = document.createElement('div');
  menu.setAttribute('role', 'menu');
  document.body.append(menu);
  await key(area, 'keydown', 'a');
  menu.remove();
  const other = document.createElement('div');
  other.setAttribute('role', 'dialog');
  document.body.append(other);
  await key(area, 'keydown', 'a');
  other.remove();
  assert.equal(hub.devices.A.speeds.length, 0);
  await key(area, 'keydown', 'a');
  await key(area, 'keyup', 'a');
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [55]
  );
  await click(button('Stop test'));
  await key(area, 'keydown', 'a');
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [55, 0]
  );
});

test('draft sensor subscriptions and light commands use the existing runtime and Stop all', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram('Sensors');
  });
  await act(async () => {
    await view.api.startProgram(tile.id, {
      owner: {},
      signal: new AbortController().signal,
      workspace: workspace({
        type: 'wcp_when_color',
        fields: { TARGET: target(hub.uuid, 'B'), VALUE: '3', POLICY: 'IGNORE' },
        inputs: {
          DO: {
            block: {
              type: 'wcp_led',
              fields: { TARGET: target(hub.uuid, 'LED'), COLOR: '#f48fb1' },
              next: { block: motor(hub.uuid, 35) },
            },
          },
        },
      }),
    });
    await pause(20);
    hub.devices.B.emit('color', { color: 3 });
    await pause(20);
  });
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [35]
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(view.api.programs[0].workspace)),
    {}
  );
  assert.equal(
    view.api.devices.get(hub.uuid)?.get('LED')?.commands.light?.color,
    '#f48fb1'
  );
  await act(() => view.api.stopAll());
  assert.equal(view.api.programStates.get(tile.id)?.running, false);
  assert.ok(
    hub.unsubscriptions.some(([port]) => port === hub.devices.B.portId)
  );
  await act(() => hub.devices.B.emit('color', { color: 9 }));
  await act(() => hub.devices.B.emit('color', { color: 3 }));
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [35, 0]
  );
});

test('closing or unmounting an editor cancels only its owned draft test', async (t) => {
  for (const cancel of ['close', 'unmount', 'disconnect']) {
    // eslint-disable-next-line no-await-in-loop
    await t.test(cancel, async (subtest) => {
      const Main = loadSource('components/pages/Main').default;
      const { Blockly } = loadSource('core/program-blocks');
      const view = await mount(subtest, {
        render: () => React.createElement(Main),
      });
      const hub = fakeHub();
      await act(() => view.api.addHub());
      let tile!: ReturnType<typeof view.api.addProgram>;
      await act(() => {
        tile = view.api.addProgram('Cancel');
      });
      await click(button('Settings for Cancel'));
      await act(() =>
        Blockly.serialization.workspaces.load(
          workspace(motor(hub.uuid, 40, wait(60, motor(hub.uuid, 80)))),
          Blockly.getMainWorkspace()
        )
      );
      await click(button('Run test'));
      await act(() => pause(20));
      assert.deepEqual(
        hub.devices.A.speeds.map(([speed]) => speed),
        [40]
      );
      if (cancel === 'close') await click(button('Cancel'));
      else if (cancel === 'unmount') await view.hideControls();
      else await act(() => hub.disconnect());
      await act(() => pause(20));
      assert.equal(
        hub.devices.A.speeds.some(([speed]) => speed === 80),
        false
      );
      if (cancel !== 'disconnect')
        assert.equal(hub.devices.A.speeds.at(-1)?.[0], 0);
      if (cancel === 'close') {
        assert.equal(view.api.programStates.get(tile.id)?.running, false);
        assert.deepEqual(
          JSON.parse(JSON.stringify(view.api.programs[0].workspace)),
          {}
        );
        assert.equal(document.querySelector('.blocklyToolbox'), null);
      }
    });
  }
  await t.test('saved run is not owned by its editor', async (subtest) => {
    const Main = loadSource('components/pages/Main').default;
    const view = await mount(subtest, {
      render: () => React.createElement(Main),
    });
    const hub = fakeHub();
    await act(() => view.api.addHub());
    let tile!: ReturnType<typeof view.api.addProgram>;
    await act(() => {
      tile = view.api.addProgram('Saved');
      view.api.updateProgram(tile.id, 'Saved', workspace(motor(hub.uuid, 20)));
    });
    await act(async () => {
      await view.api.startProgram(tile.id);
      await pause(20);
    });
    await click(button('Settings for Saved'));
    assert.equal((button('Run test') as HTMLButtonElement).disabled, true);
    await click(button('Cancel'));
    assert.equal(view.api.programStates.get(tile.id)?.running, true);
    assert.deepEqual(
      hub.devices.A.speeds.map(([speed]) => speed),
      [20]
    );
    await act(() => view.api.stopProgram(tile.id));
  });
});

test('a failed draft start preserves its blocks and unlocks editing', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const { Blockly } = loadSource('core/program-blocks');
  const view = await mount(t, { render: () => React.createElement(Main) });
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram('Offline');
    view.api.updateProgram(tile.id, 'Offline', workspace(motor('missing', 50)));
  });
  await click(button('Settings for Offline'));
  const editor = Blockly.getMainWorkspace();
  await click(button('Run test'));
  assert.equal(editor.isReadOnly(), false);
  assert.equal((button('Save') as HTMLButtonElement).disabled, false);
  assert.equal((button('Remove program') as HTMLButtonElement).disabled, false);
  assert.equal(
    editor.getAllBlocks(false).some((block) => block.type === 'wcp_motor'),
    true
  );
  assert.ok(document.querySelector('[role="alert"]'));
  assert.equal(view.api.programStates.get(tile.id)?.running, undefined);
});

test('live language changes preserve draft colors, undo history and owned tests while localizing new names', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const { Blockly } = loadSource('core/program-blocks');
  const view = await mount(t, { render: () => React.createElement(Main) });
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram('My name');
    view.api.updateProgram(
      tile.id,
      'My name',
      workspace({
        type: 'wcp_led',
        fields: { TARGET: target(hub.uuid, 'LED'), COLOR: '#ff0000' },
      })
    );
  });
  await click(button('Settings for My name'));
  const editor = Blockly.getMainWorkspace();
  const title = document.querySelector('[role="dialog"] input');
  assert.ok(title instanceof HTMLInputElement);
  await input(title, 'My draft');
  await act(async () => {
    editor.getAllBlocks(false)[0].setFieldValue('#f48fb1', 'COLOR');
    await pause(20);
  });
  const undo = editor.getUndoStack().length;
  assert.ok(undo > 0);
  await act(() => view.api.setLocale('fr'));
  assert.equal(Blockly.getMainWorkspace(), editor);
  assert.equal(editor.getUndoStack().length, undo);
  assert.equal(title.value, 'My draft');
  const color = () => editor.getAllBlocks(false)[0].getField('COLOR');
  assert.equal(color()?.getValue(), '#f48fb1');
  assert.equal(color()?.getText(), 'Rose');
  assert.equal(view.api.boards[0].name, 'Board 1');
  assert.equal(view.api.programs[0].title, 'My name');
  await click(button('Tester'));
  await act(() => view.api.setLocale('en'));
  assert.equal(editor.isReadOnly(), true);
  assert.equal(color()?.getValue(), '#f48fb1');
  assert.equal(color()?.getText(), 'Pink');
  await click(button('Stop test'));
  await click(button('Save'));
  await act(() => {
    view.api.setLocale('fr');
  });
  await act(() => view.api.addBoard());
  assert.equal(view.api.boards[1].name, 'Tableau 2');
  await act(() => {
    view.api.addProgram();
  });
  assert.equal(view.api.programs[1].title, 'Programme');
  const control = await create(view);
  assert.equal(control.title, 'Curseur moteur');
  assert.equal(view.api.programs[0].title, 'My draft');
});

test('named color values retain their codes when the editor language changes', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const { Blockly } = loadSource('core/program-blocks');
  const view = await mount(t, { render: () => React.createElement(Main) });
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram('Color');
    view.api.updateProgram(
      tile.id,
      'Color',
      workspace({
        type: 'controls_if',
        inputs: {
          IF0: {
            block: {
              type: 'logic_compare',
              fields: { OP: 'EQ' },
              inputs: {
                A: {
                  block: { type: 'wcp_color_value', fields: { VALUE: '9' } },
                },
                B: number(9),
              },
            },
          },
        },
      })
    );
  });
  await click(button('Settings for Color'));
  const editor = Blockly.getMainWorkspace();
  const color = () =>
    editor
      .getAllBlocks(false)
      .find((block) => block.type === 'wcp_color_value')
      ?.getField('VALUE');
  assert.equal(color()?.getText(), 'Red');
  await act(() => view.api.setLocale('fr'));
  assert.equal(color()?.getValue(), '9');
  assert.equal(color()?.getText(), 'Rouge');
  await act(() => view.api.setLocale('en'));
  assert.equal(color()?.getValue(), '9');
  assert.equal(color()?.getText(), 'Red');
});

test('program hub badges retain disconnected hubs and reflect reconnection', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const view = await mount(t, { render: () => React.createElement(Main) });
  const first = fakeHub('first');
  first.name = 'Train hub';
  await act(() => view.api.addHub());
  const second = fakeHub('second');
  second.name = 'Light hub';
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Both hubs',
      workspace(motor('first', 25, wait(60, motor('second', 40))))
    )
  );
  const tileElement = document.querySelector(`[data-program-id="${tile.id}"]`);
  assert.ok(tileElement);
  const badges = () =>
    [...tileElement.querySelectorAll('.MuiChip-root')].map(
      (chip) => chip.textContent
    );
  assert.deepEqual(badges(), ['Train hub', 'Light hub']);
  assert.equal(tileElement.textContent?.includes('Stopped'), false);
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  assert.ok(button('Stop').classList.contains('MuiIconButton-colorError'));
  assert.equal(tileElement.textContent?.includes('Running'), false);
  await act(async () => {
    await second.disconnect();
    await pause(20);
  });
  assert.deepEqual(badges(), ['Train hub', 'Light hub (Offline)']);
  assert.ok(
    tileElement.querySelector('.MuiChip-colorError [data-testid="LinkOffIcon"]')
  );
  assert.ok(button('Run').classList.contains('MuiIconButton-colorSuccess'));
  const reconnected = fakeHub('second');
  reconnected.name = 'Light hub';
  await act(() => view.api.addHub());
  assert.deepEqual(badges(), ['Train hub', 'Light hub']);
  assert.equal(tileElement.querySelector('[data-testid="LinkOffIcon"]'), null);
});

test('variables and arithmetic are evaluated per run', async () => {
  const field = { VAR: { id: 'score' } };
  const get = { type: 'variables_get', fields: field };
  const code = {
    ...workspace({
      type: 'variables_set',
      fields: field,
      inputs: { VALUE: number(10) },
      next: {
        block: {
          type: 'math_change',
          fields: field,
          inputs: { DELTA: number(5) },
          next: {
            block: {
              type: 'wcp_motor',
              fields: { TARGET: target('one', 'A') },
              inputs: {
                SPEED: {
                  block: {
                    type: 'math_arithmetic',
                    fields: { OP: 'MULTIPLY' },
                    inputs: { A: { block: get }, B: number(2) },
                  },
                },
              },
            },
          },
        },
      },
    }),
    variables: [{ id: 'score', name: 'score' }],
  };
  const calls: number[] = [];
  const host = {
    motor: async (_target: unknown, speed: number) => {
      calls.push(speed);
    },
    led: async () => {},
    sensor: async () => 0,
  };
  await runProgram(code, host, new AbortController().signal);
  await runProgram(code, host, new AbortController().signal);
  assert.deepEqual(calls, [30, 30]);
});

test('completed startup remains running until explicitly stopped', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(tile.id, 'Train', workspace(motor(hub.uuid, 20)))
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(40);
  });
  assert.equal(view.api.programStates.get(tile.id)?.running, true);
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [20]
  );
  await act(() => view.api.stopProgram(tile.id));
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [20, 0]
  );
});

test('color events require continuous detection and cancel timers on stop', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let emit!: (reading: { color?: number[] }) => void;
  let unsubscribed = false;
  const calls: number[] = [];
  const trace: ProgramTrace[] = [];
  const controller = new AbortController();
  const run = runProgram(
    workspace({
      type: 'wcp_when_color',
      fields: {
        TARGET: target('one', 'B'),
        VALUE: '3',
        DURATION: 100,
        POLICY: 'PARALLEL',
      },
      inputs: { DO: { block: motor('one', 42) } },
    }),
    {
      trace: (entry) => trace.push(entry),
      watch: (_target, listener) => {
        emit = listener;
        listener({ color: [3] });
        return () => {
          unsubscribed = true;
        };
      },
      motor: async (_, speed) => {
        calls.push(speed);
      },
      led: async () => {},
      sensor: async () => 0,
    },
    controller.signal
  );
  t.mock.timers.tick(99);
  emit({ color: [3] });
  assert.deepEqual(calls, []);
  t.mock.timers.tick(1);
  await Promise.resolve();
  assert.deepEqual(calls, [42]);
  await Promise.resolve();
  await Promise.resolve();
  emit({ color: [9] });
  emit({ color: [3] });
  t.mock.timers.tick(40);
  emit({ color: [9] });
  t.mock.timers.tick(100);
  assert.deepEqual(calls, [42]);
  emit({ color: [3] });
  t.mock.timers.tick(100);
  await Promise.resolve();
  assert.deepEqual(calls, [42, 42]);
  emit({ color: [9] });
  emit({ color: [3] });
  controller.abort();
  await assert.rejects(run, /stopped/);
  t.mock.timers.tick(100);
  assert.deepEqual(calls, [42, 42]);
  assert.equal(unsubscribed, true);
  assert.ok(trace.some((entry) => entry.data.status === 'waiting'));
  assert.ok(trace.some((entry) => entry.data.status === 'cancelled'));
  assert.ok(trace.some((entry) => entry.data.status === 'triggered'));
  assert.equal(
    trace.filter(
      (entry) => entry.data.status === 'reading' && entry.data.value === 3
    ).length,
    4
  );
});

test('color event durations reject invalid values and clean up failed subscriptions', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const duration of [-1, 0.5, 2147483648, '', 'bad', null]) {
    // eslint-disable-next-line no-await-in-loop
    await assert.rejects(
      runProgram(
        workspace({
          type: 'wcp_when_color',
          fields: {
            TARGET: target('one', 'B'),
            VALUE: '3',
            DURATION: duration,
          },
        }),
        { motor: async () => {}, led: async () => {}, sensor: async () => 0 },
        new AbortController().signal
      ),
      /Invalid event condition/
    );
  }
  let calls = 0;
  await assert.rejects(
    runProgram(
      workspace({
        type: 'wcp_when_color',
        fields: { TARGET: target('one', 'B'), VALUE: '3', DURATION: 100 },
        inputs: { DO: { block: motor('one', 42) } },
      }),
      {
        watch: (_target, listener) => {
          listener({ color: [3] });
          throw new Error('Subscription failed');
        },
        motor: async () => {
          calls += 1;
        },
        led: async () => {},
        sensor: async () => 0,
      },
      new AbortController().signal
    ),
    /Subscription failed/
  );
  t.mock.timers.tick(100);
  assert.equal(calls, 0);
});

test('stable color events apply queue policy when the duration expires', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let emit!: (reading: { color?: number[] }) => void;
  let release!: () => void;
  let calls = 0;
  const controller = new AbortController();
  const run = runProgram(
    workspace({
      type: 'wcp_when_color',
      fields: {
        TARGET: target('one', 'B'),
        VALUE: '3',
        DURATION: 10,
        POLICY: 'QUEUE',
      },
      inputs: { DO: { block: motor('one', 42) } },
    }),
    {
      watch: (_target, listener) => {
        emit = listener;
        return () => {};
      },
      motor: async () => {
        calls += 1;
        if (calls === 1)
          await new Promise<void>((resolve) => {
            release = resolve;
          });
      },
      led: async () => {},
      sensor: async () => 0,
    },
    controller.signal
  );
  emit({ color: [3] });
  t.mock.timers.tick(10);
  await Promise.resolve();
  assert.equal(calls, 1);
  emit({ color: [9] });
  emit({ color: [3] });
  t.mock.timers.tick(10);
  await Promise.resolve();
  assert.equal(calls, 1);
  release();
  for (let i = 0; i < 10; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await Promise.resolve();
  }
  assert.equal(calls, 2);
  controller.abort();
  await assert.rejects(run, /stopped/);
});

test('event listeners support all repeat policies and stop cleanly', async (t) => {
  for (const [policy, expected] of [
    ['IGNORE', 1],
    ['QUEUE', 3],
    ['PARALLEL', 3],
    ['RESTART', 1],
  ] as const) {
    await t.test(policy, async () => {
      let emit!: (reading: { color?: number[] }) => void;
      let unsubscribed = false;
      const calls: number[] = [];
      const controller = new AbortController();
      const code = workspace({
        type: 'wcp_when_color',
        fields: { TARGET: target('one', 'B'), VALUE: '3', POLICY: policy },
        inputs: { DO: { block: wait(0.03, motor('one', 42)) } },
      });
      const run = runProgram(
        code,
        {
          watch: (_target, listener) => {
            emit = listener;
            listener({ color: [3] });
            return () => {
              unsubscribed = true;
            };
          },
          motor: async (_, speed) => {
            calls.push(speed);
          },
          led: async () => {},
          sensor: async () => 0,
        },
        controller.signal
      );
      emit({ color: [3] });
      emit({ color: [9] });
      emit({ color: [3] });
      emit({ color: [9] });
      emit({ color: [3] });
      await pause(180);
      assert.equal(calls.length, expected);
      controller.abort();
      await assert.rejects(run, /stopped/);
      assert.equal(unsubscribed, true);
    });
  }
});

test('keyboard events ignore typing, dialogs, modifiers and repeats, and stop cleanly', async (t) => {
  for (const type of ['wcp_when_keyboard', 'wcp_when_keyboard_released']) {
    await t.test(type, async (subtest) => {
      const view = await mount(subtest);
      const hub = fakeHub();
      await act(() => view.api.addHub());
      let tile!: ReturnType<typeof view.api.addProgram>;
      await act(() => {
        tile = view.api.addProgram();
      });
      await act(() =>
        view.api.updateProgram(
          tile.id,
          'Keyboard',
          workspace({
            type,
            fields: { KEY: 'a', POLICY: 'IGNORE' },
            inputs: { DO: { block: motor(hub.uuid, 55) } },
          })
        )
      );
      await act(async () => {
        await view.api.startProgram(tile.id);
        await pause(20);
      });
      const field = document.createElement('input');
      document.body.append(field);
      await key(field, 'keydown', 'a');
      await key(field, 'keyup', 'a');
      await key(window, 'keydown', 'a', { repeat: true });
      await key(window, 'keydown', 'a', { ctrlKey: true });
      await key(window, 'keyup', 'a');
      const dialog = document.createElement('div');
      dialog.setAttribute('role', 'dialog');
      document.body.append(dialog);
      await key(window, 'keydown', 'a');
      await key(window, 'keyup', 'a');
      dialog.remove();
      assert.equal(hub.devices.A.speeds.length, 0);
      await key(window, 'keydown', 'A');
      await key(window, 'keyup', 'A');
      await act(async () => {
        await pause(20);
      });
      assert.deepEqual(
        hub.devices.A.speeds.map(([speed]) => speed),
        [55]
      );
      await act(() => view.api.stopProgram(tile.id));
      await key(window, 'keydown', 'a');
      await key(window, 'keyup', 'a');
      assert.deepEqual(
        hub.devices.A.speeds.map(([speed]) => speed),
        [55, 0]
      );
      field.remove();
    });
  }
});

test('key press and key release trigger separately and focus loss cancels releases', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(tile.id, 'Keys', {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'wcp_when_keyboard',
            fields: { KEY: 'a' },
            inputs: { DO: { block: motor(hub.uuid, 55) } },
          },
          {
            type: 'wcp_when_keyboard_released',
            fields: { KEY: 'a' },
            inputs: { DO: { block: motor(hub.uuid, 0) } },
          },
        ],
      },
    })
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  const speeds = () => hub.devices.A.speeds.map(([speed]) => speed);
  await key(window, 'keyup', 'a');
  assert.deepEqual(speeds(), []);
  await key(window, 'keydown', 'a');
  assert.deepEqual(speeds(), [55]);
  await key(window, 'keydown', 'a', { repeat: true });
  assert.deepEqual(speeds(), [55]);
  await key(window, 'keyup', 'a');
  assert.deepEqual(speeds(), [55, 0]);
  await key(window, 'keyup', 'a');
  assert.deepEqual(speeds(), [55, 0]);
  await key(window, 'keydown', 'a');
  await act(() => window.dispatchEvent(new window.Event('blur')));
  await key(window, 'keyup', 'a');
  assert.deepEqual(speeds(), [55, 0, 55]);
  await act(() => view.api.stopProgram(tile.id));
  await key(window, 'keydown', 'a');
  await key(window, 'keyup', 'a');
  assert.deepEqual(speeds(), [55, 0, 55, 0]);
});

test('events subscribe to sensors and react to color transitions', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Color',
      workspace({
        type: 'wcp_when_color',
        fields: { TARGET: target(hub.uuid, 'B'), VALUE: '3', POLICY: 'IGNORE' },
        inputs: { DO: { block: motor(hub.uuid, 35) } },
      })
    )
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(30);
  });
  assert.equal(view.api.programStates.get(tile.id)?.error, undefined);
  assert.equal(view.api.programStates.get(tile.id)?.running, true);
  await act(async () => {
    hub.devices.B.emit('color', { color: 3 });
    await pause(20);
  });
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [35]
  );
  await act(async () => {
    hub.devices.B.emit('color', { color: 3 });
    await pause(20);
  });
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [35]
  );
  await act(() => view.api.stopProgram(tile.id));
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [35, 0]
  );
  assert.ok(
    hub.unsubscriptions.some(([port]) => port === hub.devices.B.portId)
  );
});

test('rearming a sensor listener does not use a reading from an ended subscription', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Color',
      workspace({
        type: 'wcp_when_color',
        fields: { TARGET: target(hub.uuid, 'B'), VALUE: '3', POLICY: 'IGNORE' },
        inputs: { DO: { block: motor(hub.uuid, 35) } },
      })
    )
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  await act(async () => {
    hub.devices.B.emit('color', { color: 3 });
    await pause(20);
  });
  await act(async () => {
    await view.api.stopProgram(tile.id);
    await pause(30);
  });
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(30);
  });
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [35, 0]
  );
  await act(async () => {
    hub.devices.B.emit('color', { color: 3 });
    await pause(20);
  });
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [35, 0, 35]
  );
  await act(() => view.api.stopProgram(tile.id));
});

test('restarting an event handler discards its queued motor command', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  const control = await create(view);
  const sent: number[] = [];
  let release!: () => void;
  hub.devices.A.setSpeed = async (speed) => {
    sent.push(speed);
    if (speed === 20)
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    return lego.CONSTS.CommandFeedback.EXECUTION_COMPLETED;
  };
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Restart',
      workspace({
        type: 'wcp_when_color',
        fields: {
          TARGET: target(hub.uuid, 'B'),
          VALUE: '3',
          POLICY: 'RESTART',
        },
        inputs: { DO: { block: motor(hub.uuid, 60) } },
      })
    )
  );
  let manual!: Promise<void | undefined>;
  await act(async () => {
    manual = view.api.speed(control.id, 20);
    await pause(10);
  });
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  await act(async () => {
    hub.devices.B.emit('color', { color: 3 });
    await pause(10);
  });
  await act(async () => {
    hub.devices.B.emit('color', { color: 9 });
    hub.devices.B.emit('color', { color: 3 });
    await pause(10);
  });
  await act(async () => {
    release();
    await manual;
    await pause(20);
  });
  assert.deepEqual(sent, [20, 60]);
  await act(() => view.api.stopProgram(tile.id));
});

test('event queue overflow fails the program instead of dropping triggers', async () => {
  let emit!: (reading: { color?: number[] }) => void;
  let cleaned = false;
  const controller = new AbortController();
  const run = runProgram(
    workspace({
      type: 'wcp_when_color',
      fields: { TARGET: target('one', 'B'), VALUE: '3', POLICY: 'QUEUE' },
      inputs: { DO: { block: wait(60) } },
    }),
    {
      watch: (_, listener) => {
        emit = listener;
        return () => {
          cleaned = true;
        };
      },
      motor: async () => {},
      led: async () => {},
      sensor: async () => 0,
    },
    controller.signal
  );
  for (let i = 0; i < 34; i += 1) {
    emit({ color: [3] });
    emit({ color: [9] });
  }
  await assert.rejects(run, /queue is full/);
  assert.equal(cleaned, true);
});

test('parallel handler overflow stops the program', async () => {
  let emit!: (reading: { color?: number[] }) => void;
  const controller = new AbortController();
  const run = runProgram(
    workspace({
      type: 'wcp_when_color',
      fields: { TARGET: target('one', 'B'), VALUE: '3', POLICY: 'PARALLEL' },
      inputs: { DO: { block: wait(60) } },
    }),
    {
      watch: (_, listener) => {
        emit = listener;
        return () => {};
      },
      motor: async () => {},
      led: async () => {},
      sensor: async () => 0,
    },
    controller.signal
  );
  for (let i = 0; i < 5; i += 1) {
    emit({ color: [3] });
    emit({ color: [9] });
  }
  await assert.rejects(run, /concurrent event handlers/);
});

test('motor events use actual rotation feedback rather than requested speed', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  Object.assign(hub.devices.A, {
    gotoAngle: async () => lego.CONSTS.CommandFeedback.EXECUTION_COMPLETED,
    requestUpdate: () => {},
  });
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Motion',
      workspace({
        type: 'wcp_when_rotation',
        fields: { TARGET: target(hub.uuid, 'A'), POLICY: 'IGNORE' },
        inputs: {
          DO: {
            block: {
              type: 'wcp_led',
              fields: { TARGET: target(hub.uuid, 'LED'), COLOR: '#ff0000' },
            },
          },
        },
      })
    )
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(30);
  });
  assert.equal(view.api.programStates.get(tile.id)?.error, undefined);
  assert.ok(
    hub.subscriptions.some(
      ([port, , mode]) => port === hub.devices.A.portId && mode === 2
    )
  );
  const initial = hub.devices.LED.rgb.length;
  await act(async () => {
    hub.devices.A.emit('rotate', { degrees: 10 });
    await pause(10);
  });
  assert.equal(hub.devices.LED.rgb.length, initial);
  await act(async () => {
    hub.devices.A.emit('rotate', { degrees: 11 });
    await pause(20);
  });
  assert.equal(hub.devices.LED.rgb.length, initial + 1);
  await act(() => view.api.stopProgram(tile.id));
});

test('stopping a rotation listener preserves an active servo subscription', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  Object.assign(hub.devices.A, {
    gotoAngle: async () => lego.CONSTS.CommandFeedback.EXECUTION_COMPLETED,
    requestUpdate: () => hub.devices.A.emit('rotate', { degrees: 25 }),
  });
  await act(() => view.api.addHub());
  const servo = await create(view, 'slider', 'A', {
    options: { mode: 'servo', servoMin: -20, servoMax: 40 },
  });
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Motion',
      workspace({
        type: 'wcp_when_rotation',
        fields: { TARGET: target(hub.uuid, 'A'), POLICY: 'IGNORE' },
      })
    )
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  await act(() => view.api.activateServo(servo.id));
  await act(() => view.api.stopProgram(tile.id));
  assert.equal(
    hub.unsubscriptions.filter(
      ([port, mode]) => port === hub.devices.A.portId && mode === 2
    ).length,
    0
  );
});

test('hub events trigger on current values and disconnect stops their motors', async (t) => {
  const view = await mount(t);
  const first = fakeHub('first');
  await act(() => view.api.addHub());
  const second = fakeHub('second');
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Battery',
      workspace({
        type: 'wcp_when_battery',
        fields: {
          TARGET: target(first.uuid, '$hub'),
          VALUE: 70,
          OP: 'GTE',
          POLICY: 'IGNORE',
        },
        inputs: { DO: { block: motor(second.uuid, 35) } },
      })
    )
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(40);
  });
  assert.deepEqual(
    second.devices.A.speeds.map(([speed]) => speed),
    [35]
  );
  await act(async () => {
    await first.disconnect();
    await pause(30);
  });
  assert.deepEqual(
    second.devices.A.speeds.map(([speed]) => speed),
    [35, 0]
  );
  assert.match(
    String(view.api.programStates.get(tile.id)?.error ?? ''),
    /unavailable/i
  );
});

test('hub attachment events are not replayed and fire on each new attachment', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Attach',
      workspace({
        type: 'wcp_when_attach',
        fields: { TARGET: target(hub.uuid, '$hub'), POLICY: 'IGNORE' },
        inputs: { DO: { block: motor(hub.uuid, 35) } },
      })
    )
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  assert.equal(hub.devices.A.speeds.length, 0);
  await act(async () => {
    hub.emit('attach', hub.devices.B);
    await pause(20);
  });
  await act(async () => {
    hub.emit('attach', hub.devices.C);
    await pause(20);
  });
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [35, 35]
  );
  await act(() => view.api.stopProgram(tile.id));
});

test('distance event shares a subscription with an existing control', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  const control = await create(view, 'distance', 'B');
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Near',
      workspace({
        type: 'wcp_when_distance',
        fields: {
          TARGET: target(hub.uuid, 'B'),
          VALUE: 10,
          OP: 'LT',
          POLICY: 'IGNORE',
        },
        inputs: { DO: { block: motor(hub.uuid, 25) } },
      })
    )
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  await act(async () => {
    hub.devices.B.emit('distance', { distance: 5 });
    await pause(20);
  });
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [25]
  );
  await act(() => view.api.stopProgram(tile.id));
  assert.equal(
    hub.unsubscriptions.filter(([port]) => port === hub.devices.B.portId)
      .length,
    0
  );
  await act(() => view.api.remove(control.id));
  assert.equal(
    hub.unsubscriptions.filter(([port]) => port === hub.devices.B.portId)
      .length,
    1
  );
});

test('removing a board stops its event programs and detaches listeners', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  const board = view.api.selectedBoardId;
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Color',
      workspace({
        type: 'wcp_when_color',
        fields: { TARGET: target(hub.uuid, 'B'), VALUE: '3', POLICY: 'IGNORE' },
        inputs: { DO: { block: motor(hub.uuid, 35) } },
      })
    )
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  await act(async () => {
    hub.devices.B.emit('color', { color: 3 });
    await pause(20);
  });
  await act(() => view.api.addBoard());
  await act(() => view.api.removeBoard(board));
  await act(async () => {
    hub.devices.B.emit('color', { color: 9 });
    hub.devices.B.emit('color', { color: 3 });
    await pause(20);
  });
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [35, 0]
  );
  assert.equal(
    view.api.programs.some((program) => program.id === tile.id),
    false
  );
});

test('stopping an event program removes listeners even when startup is blocked', async () => {
  const controller = new AbortController();
  let cleaned = false;
  const code = {
    blocks: {
      blocks: [
        motor('one', 20),
        {
          type: 'wcp_when_color',
          fields: { TARGET: target('one', 'B'), VALUE: '3' },
        },
      ],
    },
  };
  const run = runProgram(
    code,
    {
      motor: async () => new Promise<void>(() => {}),
      led: async () => {},
      sensor: async () => 0,
      watch: () => () => {
        cleaned = true;
      },
    },
    controller.signal
  );
  controller.abort();
  await assert.rejects(run, /stopped/);
  assert.equal(cleaned, true);
});

test('program workspace persists through projects and rejects overlapping tiles', async (t) => {
  const view = await mount(t);
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  const code = workspace(motor('hub-one', 40));
  await act(() => view.api.updateProgram(tile.id, 'Train', code));
  const saved = view.api.snapshotProject('Programs');
  const parsed = project.parseProject(project.serializeProject(saved));
  assert.deepEqual(
    JSON.parse(JSON.stringify(parsed.programs?.[0].workspace)),
    code
  );
  assert.equal(parsed.programs?.[0].title, 'Train');
  await act(() => view.api.restoreProject(parsed));
  assert.equal(view.api.programs[0].title, 'Train');
  assert.equal(view.api.projectDirty, false);
  assert.equal(
    project.parseProject(JSON.stringify({ ...saved, programs: undefined }))
      .programs?.length,
    0
  );
  assert.throws(
    () =>
      project.validateProject({
        ...saved,
        programs: [...saved.programs!, { ...saved.programs![0], id: 'other' }],
      }),
    /layout/
  );
});

test('event blocks and variables survive project export and import', async (t) => {
  const view = await mount(t);
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  const code = {
    ...workspace({
      type: 'wcp_when_battery',
      fields: {
        TARGET: target('one', '$hub'),
        VALUE: 30,
        OP: 'LT',
        POLICY: 'QUEUE',
      },
      inputs: {
        DO: {
          block: {
            type: 'math_change',
            fields: { VAR: { id: 'n' } },
            inputs: { DELTA: number(1) },
          },
        },
      },
    }),
    variables: [{ id: 'n', name: 'counter' }],
  };
  await act(() => view.api.updateProgram(tile.id, 'Count', code));
  const saved = view.api.snapshotProject('Events');
  const parsed = project.parseProject(project.serializeProject(saved));
  assert.deepEqual(
    JSON.parse(JSON.stringify(parsed.programs?.[0].workspace)),
    code
  );
  await act(() => view.api.restoreProject(parsed));
  assert.deepEqual(
    JSON.parse(JSON.stringify(view.api.programs[0].workspace)),
    code
  );
});

test('interpreter handles multi-hub sensors, branches, and cancellable waits', async () => {
  const sensor = {
    type: 'wcp_distance',
    fields: { TARGET: target('one', 'B') },
  };
  const code = workspace({
    type: 'controls_if',
    inputs: {
      IF0: {
        block: {
          type: 'logic_compare',
          fields: { OP: 'LT' },
          inputs: { A: { block: sensor }, B: number(10) },
        },
      },
      DO0: { block: motor('two', 60) },
    },
    next: { block: wait(60, motor('two', 90)) },
  });
  assert.deepEqual(
    programReferences(code)
      .map(({ uuid }) => uuid)
      .sort(),
    ['one', 'two']
  );
  const controller = new AbortController();
  const calls: number[] = [];
  const run = runProgram(
    code,
    {
      sensor: async () => 5,
      led: async () => {},
      motor: async (_, speed) => {
        calls.push(speed);
        controller.abort();
      },
    },
    controller.signal
  );
  await assert.rejects(run, /stopped/);
  assert.deepEqual(calls, [60]);
});

test('execution traces capture conditions, variables, sensor reads and actions', async () => {
  const entries: ProgramTrace[] = [];
  let reads = 0;
  const code = {
    variables: [{ id: 'n', name: 'counter' }],
    ...workspace({
      type: 'controls_if',
      inputs: {
        IF0: {
          block: {
            type: 'logic_compare',
            fields: { OP: 'GT' },
            inputs: {
              A: {
                block: {
                  type: 'wcp_color',
                  fields: { TARGET: target('one', 'B') },
                },
              },
              B: number(2),
            },
          },
        },
        DO0: {
          block: {
            type: 'variables_set',
            fields: { VAR: { id: 'n' } },
            inputs: { VALUE: number(7) },
            next: { block: motor('one', 42) },
          },
        },
      },
    }),
  };
  await runProgram(
    code,
    {
      trace: (entry) => entries.push(entry),
      sensor: async () => {
        reads += 1;
        return 3;
      },
      motor: async () => {},
      led: async () => {},
    },
    new AbortController().signal
  );
  assert.equal(reads, 1);
  assert.deepEqual(
    entries
      .filter((entry) => entry.kind === 'variable')
      .map((entry) => entry.data),
    [
      { name: 'counter', value: 0, initial: true },
      { name: 'counter', value: 7 },
    ]
  );
  assert.ok(
    entries.some((entry) => entry.kind === 'sensor' && entry.data.value === 3)
  );
  assert.ok(
    entries.some(
      (entry) => entry.kind === 'condition' && entry.data.result === true
    )
  );
  assert.deepEqual(
    entries
      .filter((entry) => entry.kind === 'action')
      .map((entry) => entry.data.status),
    ['requested', 'completed']
  );
});

test('the log story words traces simply and groups noise', () => {
  const { programLogStory } = loadSource('core/program-log-story');
  const { LOCALE_REGISTRY } = loadSource('i18n');
  const { messages } = LOCALE_REGISTRY.en;
  let id = 0;
  const entry = (
    kind: 'event' | 'sensor' | 'condition' | 'action',
    data: Record<string, string | number | boolean>
  ) => {
    id += 1;
    return { id, runId: 1, test: false, timestamp: 0, kind, data };
  };
  const source = target('hub-id', 'B');
  const reading = (value: number) =>
    entry('event', { event: 'color', source, status: 'reading', value });
  const compare = () => [
    entry('sensor', { uuid: 'hub-id', port: 'B', sensor: 'color', value: 3 }),
    entry('condition', {
      operator: 'EQ',
      left: 3,
      right: 9,
      result: false,
      leftType: 'color',
      rightType: 'color',
    }),
    entry('condition', { branch: 0, result: false }),
    entry('action', { action: 'wait', value: 1, status: 'requested' }),
    entry('action', { action: 'wait', value: 1, status: 'completed' }),
  ];
  const lines = programLogStory(
    [
      reading(0),
      reading(3),
      reading(0),
      reading(3),
      ...compare(),
      ...compare(),
    ],
    {
      t: (
        messageKey: keyof typeof messages,
        values: Record<string, string | number> = {}
      ) =>
        Object.entries(values).reduce(
          (text, [name, value]) => text.replace(`{${name}}`, String(value)),
          messages[messageKey]
        ),
      locale: 'en',
      hubs: new Map([['hub-id', { name: 'Train' }]]),
      describeError: String,
    }
  );
  assert.deepEqual(
    Array.from(lines, (line) => [
      line.text.replace(/\[\[#[0-9a-f]{6}\|([^\]]*)\]\]/gi, '$1'),
      line.count,
    ]),
    [
      ['Port B · Color switches between Black and Blue (4 times)', 1],
      ['Is Blue = Red? ❌ No', 2],
      ['I wait 1 s', 2],
    ]
  );
});

test('program logs retain runs, failed starts and test runs, and can be cleared', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const view = await mount(t, { render: () => React.createElement(Main) });
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram('Journal');
    view.api.updateProgram(tile.id, 'Journal', workspace(wait(0)));
  });
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
    await view.api.stopProgram(tile.id);
    await view.api.startProgram(tile.id, {
      workspace: workspace(wait(0)),
      owner: {},
      signal: new AbortController().signal,
    });
    await pause(20);
    await view.api.stopProgram(tile.id);
    await pause(70);
  });
  const log = view.api.programLogs.get(tile.id);
  assert.ok(log);
  assert.ok(log.entries.some((entry) => entry.test));
  assert.ok(log.entries.some((entry) => !entry.test));
  assert.ok(
    log.entries.some(
      (entry) => entry.kind === 'lifecycle' && entry.data.status === 'stopped'
    )
  );
  await click(button('Execution log for Journal'));
  assert.ok(document.body.textContent?.includes('Test run'));
  assert.ok(document.body.textContent?.includes('The program starts'));
  assert.ok(!document.body.textContent?.includes('Start requested'));
  await click(
    document.querySelector<HTMLInputElement>('input[type="checkbox"]')!
  );
  assert.ok(document.body.textContent?.includes('Start requested'));
  await click(button('Clear log'));
  assert.ok(document.body.textContent?.includes('No execution history yet.'));
  await click(button('Close'));
  await act(() =>
    view.api.updateProgram(tile.id, 'Journal', workspace(motor('missing', 10)))
  );
  await act(async () => {
    await assert.rejects(view.api.startProgram(tile.id), /unavailable/);
    await pause(70);
  });
  assert.ok(
    view.api.programLogs
      .get(tile.id)
      ?.entries.some((entry) => entry.kind === 'error')
  );
  const snapshot = view.api.snapshotProject('Replacement');
  await act(() => view.api.restoreProject(snapshot));
  assert.equal(view.api.programLogs.size, 0);
});

test('program logs bound event history and stop recording after removal', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
    view.api.updateProgram(
      tile.id,
      'Events',
      workspace({
        type: 'wcp_when_color',
        fields: { TARGET: target(hub.uuid, 'B'), VALUE: '3' },
      })
    );
  });
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(30);
    for (let i = 0; i < 300; i += 1)
      hub.devices.B.emit('color', { color: i % 2 ? 3 : 9 });
    await pause(80);
  });
  const log = view.api.programLogs.get(tile.id);
  assert.equal(log?.entries.length, 500);
  assert.ok(log.dropped > 0);
  await act(async () => {
    view.api.clearProgramLog(tile.id);
    hub.devices.B.emit('color', { color: 9 });
    await pause(80);
  });
  const afterClear = view.api.programLogs.get(tile.id);
  assert.ok(afterClear);
  assert.equal(afterClear.dropped, 0);
  assert.ok(afterClear.entries.some((entry) => entry.data.value === 9));
  await act(async () => {
    await view.api.removeProgram(tile.id);
    await pause(80);
  });
  assert.equal(view.api.programLogs.has(tile.id), false);
});

test('editor exposes live test-run logs in the selected language', async (t) => {
  const Main = loadSource('components/pages/Main').default;
  const view = await mount(t, { render: () => React.createElement(Main) });
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram('Inspect');
    view.api.updateProgram(tile.id, 'Inspect', workspace(wait(0)));
  });
  await click(button('Settings for Inspect'));
  await click(button('Run test'));
  await act(() => pause(100));
  await click(button('Execution log'));
  assert.ok(document.body.textContent?.includes('Test run'));
  await act(() => view.api.setLocale('fr'));
  assert.ok(
    document.body.textContent?.includes('Journal d’exécution') ||
      document.body.textContent?.includes("Journal d'exécution")
  );
  assert.ok(document.body.textContent?.includes('Le programme démarre'));
  await click(button('Fermer'));
  await click(button('Arrêter l’essai'));
});

test('color sensor and named color values work with standard comparisons', async () => {
  const calls: number[] = [];
  const sensor = { type: 'wcp_color', fields: { TARGET: target('one', 'B') } };
  const color = { type: 'wcp_color_value', fields: { VALUE: '9' } };
  const code = workspace({
    type: 'controls_if',
    inputs: {
      IF0: {
        block: {
          type: 'logic_compare',
          fields: { OP: 'EQ' },
          inputs: { A: { block: sensor }, B: { block: color } },
        },
      },
      DO0: { block: motor('two', 60) },
    },
  });
  assert.deepEqual(programReferences(code), [
    { uuid: 'one', port: 'B', kind: 'wcp_color' },
    { uuid: 'two', port: 'A', kind: 'wcp_motor' },
  ]);
  for (const reading of [9, 255]) {
    // eslint-disable-next-line no-await-in-loop
    await runProgram(
      code,
      {
        sensor: async (item, kind, axis) => {
          assert.deepEqual(item, { uuid: 'one', port: 'B' });
          assert.equal(kind, 'color');
          assert.equal(axis, 0);
          return reading;
        },
        led: async () => {},
        motor: async (_, speed) => {
          calls.push(speed);
        },
      },
      new AbortController().signal
    );
  }
  assert.deepEqual(calls, [60]);
  color.fields.VALUE = 'bogus';
  await assert.rejects(
    runProgram(
      code,
      { sensor: async () => 9, led: async () => {}, motor: async () => {} },
      new AbortController().signal
    ),
    /Invalid program color/
  );
});

test('program color sensor reporter subscribes to hardware and reads its color', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Color sensor',
      workspace({
        type: 'controls_if',
        inputs: {
          IF0: {
            block: {
              type: 'logic_compare',
              fields: { OP: 'EQ' },
              inputs: {
                A: {
                  block: {
                    type: 'wcp_color',
                    fields: { TARGET: target(hub.uuid, 'B') },
                  },
                },
                B: {
                  block: { type: 'wcp_color_value', fields: { VALUE: '9' } },
                },
              },
            },
          },
          DO0: { block: motor(hub.uuid, 42, wait(60)) },
        },
      })
    )
  );
  await act(() => view.api.startProgram(tile.id));
  await act(() => hub.devices.B.emit('color', { color: 9 }));
  await act(() => pause(100));
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [42]
  );
  assert.ok(hub.subscriptions.some(([port]) => port === hub.devices.B.portId));
  await act(() => view.api.stopProgram(tile.id));
  assert.ok(
    hub.unsubscriptions.some(([port]) => port === hub.devices.B.portId)
  );
});

test('disabled blocks never command their selected devices', async () => {
  const code = workspace({
    ...motor('one', 50, motor('two', 30)),
    disabledReasons: ['MANUALLY_DISABLED'],
  });
  assert.deepEqual(
    programReferences(code).map(({ uuid }) => uuid),
    ['two']
  );
  const calls: string[] = [];
  await runProgram(
    code,
    {
      sensor: async () => 0,
      led: async () => {},
      motor: async (item) => {
        calls.push(item.uuid);
      },
    },
    new AbortController().signal
  );
  assert.deepEqual(calls, ['two']);
});

test('a program reads a shared sensor and controls a motor on another hub', async (t) => {
  const view = await mount(t);
  const first = fakeHub('hub-one');
  await act(() => view.api.addHub());
  const sensorControl = await create(view, 'distance', 'B');
  const second = fakeHub('second');
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  const sensor = {
    type: 'wcp_distance',
    fields: { TARGET: target('hub-one', 'B') },
  };
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Sensor',
      workspace({
        type: 'controls_if',
        inputs: {
          IF0: {
            block: {
              type: 'logic_compare',
              fields: { OP: 'LT' },
              inputs: { A: { block: sensor }, B: number(10) },
            },
          },
          DO0: { block: motor('second', 42, wait(60)) },
        },
      })
    )
  );
  await act(() => view.api.startProgram(tile.id));
  await act(() => {
    first.devices.B.emit('distance', { distance: 5 });
  });
  await act(() => pause(100));
  assert.deepEqual(
    second.devices.A.speeds.map(([speed]) => speed),
    [42]
  );
  assert.equal(
    first.subscriptions.filter(([port]) => port === first.devices.B.portId)
      .length,
    1
  );
  await act(() => view.api.stopProgram(tile.id));
  assert.equal(
    first.unsubscriptions.filter(([port]) => port === first.devices.B.portId)
      .length,
    0
  );
  await act(() => view.api.remove(sensorControl.id));
  assert.equal(
    first.unsubscriptions.filter(([port]) => port === first.devices.B.portId)
      .length,
    1
  );
});

test('stopping a program prevents later motor commands and stops its commanded motor', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Train',
      workspace(motor(hub.uuid, 50, wait(1, motor(hub.uuid, 80))))
    )
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [50]
  );
  await act(() => view.api.stopProgram(tile.id));
  await act(() => pause(100));
  assert.deepEqual(
    hub.devices.A.speeds.map(([speed]) => speed),
    [50, 0]
  );
  assert.equal(view.api.programStates.get(tile.id)?.running, false);
});

test('program stop failures are reported without restarting the program', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Train',
      workspace(motor(hub.uuid, 20, wait(60)))
    )
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  hub.devices.A.setSpeed = async () => {
    throw new Error('Motor stop failed');
  };
  await act(async () => {
    await assert.rejects(view.api.stopProgram(tile.id), /Motor stop failed/);
  });
  assert.equal(view.api.programStates.get(tile.id)?.running, false);
  assert.match(
    String(view.api.programStates.get(tile.id)?.error ?? ''),
    /Motor stop failed/
  );
  await act(() => pause(70));
  assert.ok(
    view.api.programLogs
      .get(tile.id)
      ?.entries.some(
        (entry) =>
          entry.kind === 'error' &&
          String(entry.error).includes('Motor stop failed')
      )
  );
});

test('disconnecting a referenced hub stops a multi-hub program and its reachable motor', async (t) => {
  const view = await mount(t);
  const first = fakeHub('first');
  await act(() => view.api.addHub());
  const second = fakeHub('second');
  await act(() => view.api.addHub());
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });

  await act(() =>
    view.api.updateProgram(
      tile.id,
      'Both',
      workspace(motor('first', 35, wait(60, motor('second', 40))))
    )
  );
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(20);
  });
  await act(async () => {
    await second.disconnect();
    await pause(20);
  });
  assert.deepEqual(
    first.devices.A.speeds.map(([speed]) => speed),
    [35, 0]
  );
  assert.equal(second.devices.A.speeds.length, 0);
  assert.match(
    String(view.api.programStates.get(tile.id)?.error ?? ''),
    /unavailable/i
  );
});

test('Stop All cancels a program command queued behind manual motor work', async (t) => {
  const view = await mount(t);
  const hub = fakeHub();
  await act(() => view.api.addHub());
  const control = await create(view);
  const sent: number[] = [];
  let release!: () => void;
  hub.devices.A.setSpeed = async (speed) => {
    sent.push(speed);
    if (speed === 20)
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    return lego.CONSTS.CommandFeedback.EXECUTION_COMPLETED;
  };
  let tile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    tile = view.api.addProgram();
  });
  await act(() =>
    view.api.updateProgram(tile.id, 'Queued', workspace(motor(hub.uuid, 60)))
  );
  let manual!: Promise<void | undefined>;
  await act(async () => {
    manual = view.api.speed(control.id, 20);
    await pause(10);
  });
  await act(async () => {
    await view.api.startProgram(tile.id);
    await pause(10);
  });
  let stopped!: Promise<void>;
  await act(async () => {
    stopped = view.api.stopAll();
    await pause(10);
  });
  await act(async () => {
    release();
    await Promise.all([manual, stopped]);
  });
  assert.deepEqual(sent, [20, 0]);
  assert.equal(view.api.programStates.get(tile.id)?.running, false);
});

test('tiles run independently and stopping one can override a newer manual command', async (t) => {
  const view = await mount(t);
  const first = fakeHub('hub-one');
  await act(() => view.api.addHub());
  const manual = await create(view);
  const second = fakeHub('second');
  await act(() => view.api.addHub());
  let firstTile!: ReturnType<typeof view.api.addProgram>;
  let secondTile!: ReturnType<typeof view.api.addProgram>;
  await act(() => {
    firstTile = view.api.addProgram();
    secondTile = view.api.addProgram();
  });
  await act(() => {
    view.api.updateProgram(
      firstTile.id,
      'First',
      workspace(motor('hub-one', 25, wait(60)))
    );
    view.api.updateProgram(
      secondTile.id,
      'Second',
      workspace(motor('second', 35, wait(60)))
    );
  });
  await act(async () => {
    await Promise.all([
      view.api.startProgram(firstTile.id),
      view.api.startProgram(secondTile.id),
    ]);
    await pause(30);
  });
  await act(() => view.api.speed(manual.id, 70));
  await act(() => view.api.stopProgram(firstTile.id));
  assert.deepEqual(
    first.devices.A.speeds.map(([speed]) => speed),
    [25, 70, 0]
  );
  assert.deepEqual(
    second.devices.A.speeds.map(([speed]) => speed),
    [35]
  );
  assert.equal(view.api.programStates.get(secondTile.id)?.running, true);
  await act(() => view.api.stopProgram(secondTile.id));
});
