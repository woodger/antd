import SpaceRoot from './Space.svelte';
import Compact from './SpaceCompact.svelte';
import Addon from './SpaceAddon.svelte';

const Space: typeof SpaceRoot & {
  Compact: typeof Compact;
  Addon: typeof Addon;
} = Object.assign(SpaceRoot, { Compact, Addon });
type Space = SpaceRoot;

export default Space;
