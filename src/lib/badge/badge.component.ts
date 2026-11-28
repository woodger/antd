import BadgeRoot from './Badge.svelte';
import Ribbon from './BadgeRibbon.svelte';

const Badge: typeof BadgeRoot & { Ribbon: typeof Ribbon; } = Object.assign(BadgeRoot, { Ribbon });
type Badge = BadgeRoot;

export default Badge;
