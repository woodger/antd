<script lang="ts" generics="
  OptionType extends CascaderOptionData = CascaderOption,
  Multiple extends boolean = false,
  ValueField extends string = string
">
  import type {
    CascaderOption, CascaderOptionData, CascaderPanelProps
  } from './cascader.types';
  import CascaderCore from './CascaderCore.svelte';

  let { nativeElement = $bindable(), ...props }: CascaderPanelProps<OptionType, Multiple, ValueField> = $props();
</script>

<CascaderCore {...props} panel bind:nativeElement />
