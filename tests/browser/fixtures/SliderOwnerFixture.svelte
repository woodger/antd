<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Slider } from '@woodger/antd';
  import source from '../../reference/ant-design-slider-owner-reference.json' with { type: 'json' };

  type Value = number | number[];
  type Entry = ['change' | 'value' | 'complete', number, Value];

  const query = new URLSearchParams(globalThis.location?.search);
  const { scenario } = source.profiles[Number(query.get('profile'))] ?? source.profiles[0];
  const theme = { token: { motion: false } };
  const marks = { 45: 'Middle' };
  const style = 'width:400px;margin:35px';
  const replacement = scenario.range ? [24, 82] : 24;
  let owner = $state.raw({ version: 0, value: scenario.range ? [20, 75] : 20, mounted: true });
  let events = $state<Entry[]>([]);
  let revised = false;

  const callbacks = $derived.by(() => {
    const version = owner.version;
    return {
      onChange(next: Value) {
        events.push(['change', version, Array.isArray(next) ? [...next] : next]);
        if (scenario.mutate && Array.isArray(next)) next[0] = 28;
        if (scenario.update === 'accept') {
          owner = { ...owner, value: next };
        }
        else if (!revised) {
          revised = true;
          const changes = scenario.update === 'unmount' ? { mounted: false } : { value: replacement };
          flushSync(() => { owner = { ...owner, ...changes, version: version + 1 }; });
        }
      },
      onValueChange(next: Value) {
        events.push(['value', version, Array.isArray(next) ? [...next] : next]);
      },
      onChangeComplete(next: Value) {
        events.push(['complete', version, Array.isArray(next) ? [...next] : next]);
      }
    };
  });
</script>

<ConfigProvider {theme}>
  <section id="slider-owner-fixture">
    {#if owner.mounted}
      {#if scenario.range && Array.isArray(owner.value)}
        <Slider range value={owner.value} tooltip={false} {style} {marks} {...callbacks} />
      {:else if typeof owner.value === 'number'}
        <Slider value={owner.value} tooltip={false} {style} {marks} {...callbacks} />
      {/if}
    {/if}
    <button type="button">After Slider</button>
    <output data-owner>{JSON.stringify(owner)}</output>
    <output data-events>{JSON.stringify(events)}</output>
  </section>
</ConfigProvider>
