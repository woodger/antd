<script lang="ts">
  import type { ComponentsConfig } from '@woodger/antd';
  import reference from './ant-design-rate-theme-reference.json';
  import RateThemeCase from './RateThemeCase.svelte';
  import type { RateThemeSample } from './rate-theme-presets';

  const fallback = {
    starHoverScale: {
      _multi_value_: true,
      value: [['scale(1.2)', 'scale(1.5)'], undefined, 'unsupported(2)']
    }
  } satisfies ComponentsConfig['Rate'];
  const alternatives: RateThemeSample[] = [
    { name: 'unsupported-last', config: { components: { Rate: fallback } } },
    { name: 'empty-list', config: { components: { Rate: { starHoverScale: [] } } } }
  ];
  const presets = [...reference.cases, ...alternatives];
  let selected = $state('component-tokens');
  let sample = $derived(presets.find(item => item.name === selected)!);
  let enabled = $state(true);
  let mounted = $state(true);
  let inherit = $state(true);
  let starSize = $state<number>();
</script>

<section id="rate-theme-fixture">
  <h2>Source Rate tokens</h2>
  <select aria-label="Rate token preset" bind:value={selected}>
    {#each presets as item}<option value={item.name}>{item.name}</option>{/each}
  </select>
  <label><input type="checkbox" bind:checked={enabled} /> Apply source Rate tokens</label>
  <label><input type="checkbox" bind:checked={inherit} /> Inherit child Rate tokens</label>
  <label><input type="checkbox" bind:checked={mounted} /> Mount themed Rate controls</label>
  <button type="button" onclick={() => starSize = 28}>Update Rate star size</button>
  <RateThemeCase {sample} {enabled} {mounted} {inherit} {starSize} />
</section>
