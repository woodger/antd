<script module lang="ts">
  export type { InputNumberProps } from './input-number.types';
</script>

<script lang="ts" generics="Value extends InputNumberValue = number">
  import { onDestroy, untrack } from 'svelte';
  import type {
    InputNumberFocusOptions,
    InputNumberProps,
    InputNumberValue
  } from './input-number.types';
  import InputNumberControl from './InputNumberControl.svelte';

  let {
    value: suppliedValue,
    value = $bindable(),
    inputElement = $bindable(),
    nativeElement = $bindable(),
    ref = $bindable(),
    ...props
  }: InputNumberProps<Value> = $props();

  let alive = true;
  // A new props spread can discard a local write to the bindable prop.
  let localValue = $state.raw<Value | null>();
  const currentValue = $derived.by(() => {
    const boundValue = value;
    return boundValue === undefined && suppliedValue === undefined ? localValue : boundValue;
  });
  let control = $state.raw<ReturnType<typeof InputNumberControl>>();

  $effect.pre(() => {
    if (suppliedValue !== undefined) {
      localValue = undefined;
    }
  });

  onDestroy(() => {
    alive = false;
  });

  function retainLocalValue() {
    if (!alive || suppliedValue !== undefined) {
      return;
    }

    const accepted = value;
    if (accepted !== undefined) {
      localValue = accepted;
    }
  }

  function writeValue(next: Value | null, fromBlur = false) {
    if (fromBlur) {
      value = next;
      if (localValue !== undefined) {
        localValue = next;
        return;
      }
      // A keyed field can publish on blur while its owner's spread is being destroyed.
      // Sample the binding once removal has finished and only while the field still exists.
      queueMicrotask(retainLocalValue);
      return;
    }

    untrack(() => value);
    value = next;
    retainLocalValue();
  }

  export function focus(options?: InputNumberFocusOptions) {
    control?.focus(options);
  }

  export function blur() {
    control?.blur();
  }
</script>

<InputNumberControl {...props} rootClassName={props.rootClassName} value={currentValue} {writeValue}
  bind:this={control}
  bind:inputElement bind:nativeElement bind:ref />
