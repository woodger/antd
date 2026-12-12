<script lang="ts">
  import '../style/base.css';
  import './transfer.css';
  // Routes text changes and clear clicks to the corresponding Transfer callbacks.
  import Input from '../input/Input.svelte';
  import type { InputChangeEvent } from '../input/input.types';
  import TransferIcon from './TransferIcon.svelte';
  import type { TransferSearchProps } from './transfer.types';

  let {
    prefixCls,
    placeholder = '',
    value,
    disabled,
    onChange,
    handleClear,
    'aria-label': accessibleName
  }: TransferSearchProps = $props();
  let localValue = $state('');

  function updateLocalValue(next: string | undefined) {
    localValue = next ?? '';
  }

  function handleChange(event: InputChangeEvent) {
    if (event.type === 'click') {
      handleClear?.();
      return;
    }

    onChange?.(event);
  }
</script>

{#snippet searchIcon()}<TransferIcon name="search" />{/snippet}

<Input
  class={prefixCls}
  {placeholder}
  bind:value={() => value ?? localValue, updateLocalValue}
  {disabled}
  aria-label={accessibleName}
  allowClear
  prefix={searchIcon}
  onChange={handleChange}
/>
