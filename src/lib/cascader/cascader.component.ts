import CascaderRoot from './Cascader.svelte';
import Panel from './CascaderPanel.svelte';
import type { ComponentConstructorOptions } from 'svelte';
import { CASCADER_SHOW_CHILD, CASCADER_SHOW_PARENT } from './cascader.engine';
import type { CascaderOption, CascaderOptionData, CascaderProps } from './cascader.types';

/** Uninstantiated ComponentProps still exposes the default native input contract. */
interface NativeCascader {
  new <
    OptionType extends CascaderOptionData = CascaderOption,
    Multiple extends boolean = false,
    ValueField extends string = string
  >(options: ComponentConstructorOptions<CascaderProps<OptionType, Multiple, ValueField>>):
    CascaderRoot<OptionType, Multiple, ValueField>;
  <
    OptionType extends CascaderOptionData = CascaderOption,
    Multiple extends boolean = false,
    ValueField extends string = string
  >(anchor: unknown, props: CascaderProps<OptionType, Multiple, ValueField>):
    ReturnType<typeof CascaderRoot<OptionType, Multiple, ValueField>>;
}

const Cascader: typeof CascaderRoot & NativeCascader & {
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
  ValueField extends string = string,
  EditorElement extends HTMLElement = HTMLInputElement
> = CascaderRoot<OptionType, Multiple, ValueField, EditorElement>;

export default Cascader;
