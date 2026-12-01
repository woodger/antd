<script lang="ts">
  import { untrack } from 'svelte';
  import { Input, type TextAreaChangeEvent, type TextAreaProps } from '@woodger/antd';

  let { initial, bound, counted, nativeReset }: {
    initial: string;
    bound: boolean;
    counted?: boolean;
    nativeReset?: TextAreaProps['defaultvalue'];
  } = $props();

  let value = $state(untrack(() => initial));
  let events = $state<Array<[string, string]>>([]);

  /** Records the public change event in the same shape as the React capture. */
  function onChange(event: TextAreaChangeEvent) {
    events.push([event.type, event.target.value]);
  }

  const editorProps = $derived({
    name: 'note',
    'aria-label': 'Hydrating TextArea',
    defaultvalue: nativeReset,
    count: counted ? { show: true, max: 30 } : undefined,
    onChange
  });
</script>

<form>
  {#if bound}
    <Input.TextArea {...editorProps} bind:value />
    <output id="hydration-model">{value}</output>
  {:else}
    <Input.TextArea {...editorProps} defaultValue={initial} />
  {/if}
  <output id="hydration-events">{JSON.stringify(events)}</output>
</form>
