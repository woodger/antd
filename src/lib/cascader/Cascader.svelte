<script lang="ts" generics="
  OptionType extends CascaderOptionData = CascaderOption,
  Multiple extends boolean = false,
  ValueField extends string = string,
  EditorElement extends HTMLElement = HTMLInputElement
">
  import type { CascaderOption, CascaderOptionData, CascaderProps } from './cascader.types';
  import CascaderCore from './CascaderCore.svelte';

  let {
    nativeElement = $bindable(),
    inputElement = $bindable(),
    ...props
  }: CascaderProps<OptionType, Multiple, ValueField, EditorElement> = $props();
  let core = $state<InstanceType<typeof CascaderCore>>();

  export function focus(options?: FocusOptions) {
    core?.focus(options);
  }
  export function blur() {
    core?.blur();
  }
</script>

<CascaderCore {...props} semanticProps={props}
  bind:this={core} bind:nativeElement bind:inputElement />
