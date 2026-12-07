<script lang="ts">
  import { untrack } from 'svelte';
  import { Card, ConfigProvider } from '@woodger/antd';
  import { cardTabSizeCases, cardTabSizeItems, type CardTabSizeCase } from './card-tab-size-cases';

  let { initial = 'default' }: { initial?: string; } = $props();
  let profile = $state(untrack(() => initial));
  const sample: CardTabSizeCase = $derived(
    cardTabSizeCases.find(entry => entry.id === profile) ?? cardTabSizeCases[0]
  );
</script>

<label>
  Card tab size
  <select aria-label="Card tab size" bind:value={profile}>
    {#each cardTabSizeCases as { id } (id)}
      <option value={id}>{id}</option>
    {/each}
  </select>
</label>

<ConfigProvider componentSize={sample.componentSize}>
  <Card {...sample.props} tabList={cardTabSizeItems} />
</ConfigProvider>
