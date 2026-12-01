<script lang="ts">
  import { ConfigProvider, Steps, type StepsDataItem, type StepsIconInfo } from '@woodger/antd';
  import { untrack, type Snippet } from 'svelte';
  import source from './ant-design-steps-css-object-reference.json' with { type: 'json' };

  let { initialPhase = 0 }: { initialPhase?: number; } = $props();
  const { settings } = source;
  const theme = { token: { motion: false } };
  let index = $state(untrack(() => initialPhase));
  let current = $state(0);
  const phase = $derived(settings.phases[index]);
  const items = $derived<StepsDataItem[]>([
    {
      key: 'one', title: 'First', subTitle: 'Subtitle', content: 'Content',
      class: 'steps-style-item', ...phase.item
    },
    { key: 'two', title: 'Second' }
  ]);

  /** Reads the active slot styles while the steps retain their keys and focus. */
  function styles() {
    return phase.styles;
  }
</script>

{#snippet iconRender(original: Snippet, info: StepsIconInfo)}
  {#if info.index === 0}
    <info.components.Icon style={phase.iconStyle}>1</info.components.Icon>
  {:else}
    {@render original()}
  {/if}
{/snippet}

<section id="steps-css-object-fixture">
  <select aria-label="Steps style phase" bind:value={index}>
    {#each settings.phases as _, phaseIndex (phaseIndex)}
      <option value={phaseIndex}>{phaseIndex}</option>
    {/each}
  </select>
  <ConfigProvider {theme} steps={settings.provider}>
    <Steps class="steps-style-root" {current} responsive={false} {items} style={phase.style}
      {styles} {iconRender} onChange={next => { current = next; }} />
  </ConfigProvider>
</section>
