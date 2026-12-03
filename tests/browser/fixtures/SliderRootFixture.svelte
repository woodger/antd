<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Slider, type SliderRef } from '@woodger/antd';
  import source from '../../reference/ant-design-slider-root-reference.json' with { type: 'json' };

  type Value = number | number[];
  type Entry = ['change' | 'value' | 'complete', number, Value];

  const query = new URLSearchParams(globalThis.location?.search);
  const { scenario } = source.profiles[Number(query.get('profile'))] ?? source.profiles[0];
  const theme = { token: { motion: false } };
  const marks = { 45: 'Middle' };
  const style = 'width:400px;margin:35px';
  const replacement = scenario.range ? [24, 82] : 24;
  let owner = $state.raw({ version: 0, value: scenario.range ? [20, 75] : 20, mounted: true });
  let instance = $state<SliderRef>();
  let events = $state<Entry[]>([]);

  const callbacks = $derived.by(() => {
    const version = owner.version;
    return {
      onChange(next: Value) {
        events.push(['change', version, next]);
        if (!version) replaceOwner();
      },
      onValueChange(next: Value) {
        events.push(['value', version, next]);
      },
      onChangeComplete(next: Value) {
        events.push(['complete', version, next]);
      }
    };
  });

  /** The owner chooses replacement values during the first drag request or from the button. */
  function replaceOwner() {
    flushSync(() => { owner = { ...owner, value: replacement, version: owner.version + 1 }; });
  }

  function rangeValue() {
    return Array.isArray(owner.value) ? owner.value : undefined;
  }

  /** The controlled owner applies replacements through onChange and declines binding writes. */
  function retainOwnerValue() {}
</script>

<ConfigProvider {theme}>
  <section id="slider-root-fixture">
    {#if scenario.range}
      <Slider range bind:value={rangeValue, retainOwnerValue} bind:ref={instance}
        tooltip={false} {style} {marks} {...callbacks} />
    {:else if typeof owner.value === 'number'}
      <Slider value={owner.value} bind:ref={instance} tooltip={false} {style} {marks} {...callbacks} />
    {/if}
    <button type="button" onclick={replaceOwner}>Replace Slider owner</button>
    <button type="button" onclick={() => instance?.focus()}>Focus Slider ref</button>
    <button type="button" onclick={() => instance?.blur()}>Blur Slider ref</button>
    <output aria-label="Slider native ref">{instance?.nativeElement?.isConnected ? 'connected' : 'empty'}</output>
    <output data-owner>{JSON.stringify(owner)}</output>
    <output data-events>{JSON.stringify(events)}</output>
  </section>
</ConfigProvider>
