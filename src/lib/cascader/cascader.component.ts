import CascaderRoot from './Cascader.svelte';
import Panel from './CascaderPanel.svelte';
import { CASCADER_SHOW_CHILD, CASCADER_SHOW_PARENT } from './cascader.engine';
import type { CascaderOption, CascaderOptionData } from './cascader.types';

const Cascader: typeof CascaderRoot & {
  SHOW_PARENT: typeof CASCADER_SHOW_PARENT;
  SHOW_CHILD: typeof CASCADER_SHOW_CHILD;
  Panel: typeof Panel;
} = Object.assign(CascaderRoot, {
  SHOW_PARENT: CASCADER_SHOW_PARENT,
  SHOW_CHILD: CASCADER_SHOW_CHILD,
  Panel
} as const);
type Cascader<
  OptionType extends CascaderOptionData = CascaderOption,
  Multiple extends boolean = false,
  ValueField extends string = string
> = CascaderRoot<OptionType, Multiple, ValueField>;

export default Cascader;
