<script lang="ts">
  import '../style/base.css';
  import './radio.css';
  import './radio-button.css';
  // Forwards the checked value and binding while providing Radio's button option type.
  import { onDestroy } from 'svelte';
  import { createBoundValue } from '../bound-value.model.svelte';
  import Radio from './Radio.svelte';
  import { provideRadioOptionType } from './radio-context';
  import type { RadioProps } from './radio.types';

  let {
    checked: providedChecked,
    checked = $bindable(),
    nativeElement = $bindable(),
    inputElement = $bindable(),
    ref = $bindable(),
    ...props
  }: RadioProps = $props();

  let control = $state.raw<ReturnType<typeof Radio>>();
  let alive = true;
  const checkedState = createBoundValue<boolean | undefined>({
    initialValue: undefined,
    readProvided: () => providedChecked ?? undefined,
    readBinding: () => checked,
    writeBinding: next => { checked = next; },
    isActive: () => alive
  });

  provideRadioOptionType('button');

  onDestroy(() => { alive = false; });

  export function focus(options?: FocusOptions) {
    control?.focus(options);
  }

  export function blur() {
    control?.blur();
  }
</script>

<Radio {...props} bind:this={control} bind:checked={() => checkedState.value, checkedState.set}
  bind:nativeElement bind:inputElement bind:ref />
