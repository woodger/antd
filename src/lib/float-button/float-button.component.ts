import FloatButtonRoot from './FloatButton.svelte';
import BackTop from './FloatButtonBackTop.svelte';
import Group from './FloatButtonGroup.svelte';

const FloatButton: typeof FloatButtonRoot & {
  BackTop: typeof BackTop;
  Group: typeof Group;
} = Object.assign(FloatButtonRoot, { BackTop, Group });
type FloatButton = FloatButtonRoot;

export default FloatButton;
