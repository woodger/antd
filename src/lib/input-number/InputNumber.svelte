<script module lang="ts">
  export type { InputNumberProps } from './input-number.types';

  // Private owner information passed without enumerating it in the input props.
  export const inputNumberValueSetter = Symbol('InputNumber.valueSetter');
</script>

<script lang="ts" generics="Value extends InputNumberValue = number">
  import '../vendor/input-number.css';
  import '../vendor/input-number-features.css';
  import '../vendor/input-number-compact.css';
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
  const hasValueSetter = untrack<unknown>(() => Reflect.get(props, inputNumberValueSetter)) === true;
  let ownerSuppliesValue = untrack(() => suppliedValue !== undefined);
  // A new props spread can discard a local write to the bindable prop.
  let localValue = $state.raw<Value | null>();
  const currentValue = $derived.by(() => {
    const boundValue = value;
    return boundValue === undefined && suppliedValue === undefined ? localValue : boundValue;
  });
  let control = $state.raw<ReturnType<typeof InputNumberControl>>();

  $effect.pre(() => {
    ownerSuppliesValue = suppliedValue !== undefined;
    if (ownerSuppliesValue) {
      localValue = undefined;
    }
  });

  onDestroy(() => {
    alive = false;
  });

  function retainLocalValue() {
    if (!alive || hasValueSetter || suppliedValue !== undefined) {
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
      // Blur can run during keyed removal, when reading the owner's spread is unsafe.
      // Keep an accepted local write before onChange can replace that spread.
      if (alive && !hasValueSetter && !ownerSuppliesValue) {
        localValue = next;
      }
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
