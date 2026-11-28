<script lang="ts">
  // Routes text changes and clear clicks to the corresponding Transfer callbacks.
  import Input from '../input/Input.svelte';
  import type { InputChangeEvent } from '../input/input.types';
  import Icon from '../icon/Icon.svelte';
  import type { TransferSearchProps } from './transfer.types';

  let {
    prefixCls,
    placeholder,
    value,
    disabled,
    onChange,
    handleClear,
    'aria-label': accessibleName
  }: TransferSearchProps = $props();
  let localValue = $state('');
  let inputElement = $state<HTMLInputElement>();

  $effect(() => {
    // A native form reset reads the value attribute. Keep it in sync with the controlled query.
    if (inputElement && value !== undefined) {
      inputElement.defaultValue = value;
    }
  });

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

{#snippet searchIcon()}<Icon name="search" />{/snippet}

<Input
  class={prefixCls}
  {placeholder}
  bind:value={() => value ?? localValue, updateLocalValue}
  {disabled}
  aria-label={accessibleName}
  bind:inputElement
  allowClear
  prefix={searchIcon}
  onChange={handleChange}
/>
