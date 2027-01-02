import * as Blockly from 'blockly';

export function removeUnusedProgramVariable(
  workspace: Blockly.Workspace,
  id: string
): 'deleted' | 'used' | 'missing' | 'readonly' {
  if (workspace.isReadOnly()) return 'readonly';
  const variable = workspace.getVariableMap().getVariableById(id);
  if (!variable) return 'missing';
  if (Blockly.Variables.getVariableUsesById(workspace, id).length)
    return 'used';
  workspace.getVariableMap().deleteVariable(variable);
  return 'deleted';
}

export function registerProgramVariableField(
  getLabels: () => Record<string, string>
): void {
  class ProgramVariableField extends Blockly.FieldVariable {
    protected onItemSelected_(
      menu: Blockly.Menu,
      menuItem: Blockly.MenuItem
    ): void {
      if (menuItem.getValue() !== Blockly.DELETE_VARIABLE_ID) {
        super.onItemSelected_(menu, menuItem);
        return;
      }
      const variable = this.getVariable();
      const result = variable
        ? removeUnusedProgramVariable(variable.getWorkspace(), variable.getId())
        : 'missing';
      if (result !== 'deleted') {
        let key = 'variableMissing';
        if (result === 'used') key = 'variableInUse';
        if (result === 'readonly') key = 'variableReadOnly';
        Blockly.dialog.alert(getLabels()[key]);
      }
    }
  }

  Blockly.registry.register(
    Blockly.registry.Type.FIELD,
    'field_variable',
    ProgramVariableField,
    true
  );
}
