import RadioRoot from './Radio.svelte';
import Button from './RadioButton.svelte';
import Group from './RadioGroup.svelte';

const Radio: typeof RadioRoot & {
  Button: typeof Button;
  Group: typeof Group;
} = Object.assign(RadioRoot, { Button, Group });
type Radio = RadioRoot;

export default Radio;
