import AvatarRoot from './Avatar.svelte';
import Group from './AvatarGroup.svelte';

const Avatar: typeof AvatarRoot & { Group: typeof Group; } = Object.assign(AvatarRoot, { Group });
type Avatar = AvatarRoot;

export default Avatar;
