<script lang="ts">
  import Radio from './Radio.svelte';
  import { provideRadioOptionType } from './radio-context';
  import type { RadioProps } from './radio.types';

  let {
    checked = $bindable(),
    nativeElement = $bindable(),
    inputElement = $bindable(),
    ref = $bindable(),
    ...props
  }: RadioProps = $props();

  let control = $state.raw<ReturnType<typeof Radio>>();

  provideRadioOptionType('button');

  export function focus(options?: FocusOptions) {
    control?.focus(options);
  }

  export function blur() {
    control?.blur();
  }
</script>

<Radio {...props} bind:this={control} bind:checked bind:nativeElement bind:inputElement bind:ref />
