import TagRoot from './Tag.svelte';
import CheckableTag from './CheckableTag.svelte';
import CheckableTagGroup from './CheckableTagGroup.svelte';

const Tag: typeof TagRoot & {
  CheckableTag: typeof CheckableTag;
  CheckableTagGroup: typeof CheckableTagGroup;
} = Object.assign(TagRoot, { CheckableTag, CheckableTagGroup });
type Tag = TagRoot;

export type TagType = typeof Tag;
export default Tag;
