import CheckboxRoot from './Checkbox.svelte';
import Group from './CheckboxGroup.svelte';

const Checkbox: typeof CheckboxRoot & {
  Group: typeof Group;
} = Object.assign(CheckboxRoot, { Group });
type Checkbox = CheckboxRoot;

export default Checkbox;
