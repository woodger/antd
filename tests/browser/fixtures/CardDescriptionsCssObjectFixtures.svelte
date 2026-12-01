<script lang="ts">
  import { Card, CardGrid, CardMeta, ConfigProvider, Descriptions } from '@woodger/antd';
  import { untrack } from 'svelte';
  import cardCase from './ant-design-card-css-object-reference.json';
  import descriptionsCase from './ant-design-descriptions-css-object-reference.json';

  let { kind, layout = 'horizontal', bordered, initialPhase = 0 }: {
    kind: 'card' | 'descriptions';
    layout?: 'horizontal' | 'vertical';
    bordered?: boolean;
    initialPhase?: number;
  } = $props();

  const { card, meta, grid } = cardCase.settings;
  const { description, itemPhases } = descriptionsCase.settings;
  let phase = $state(untrack(() => initialPhase));
  const cardStyles = $derived(card.phases[phase]);
  const metaStyles = $derived(meta.phases[phase]);
  const descriptionsStyles = $derived(description.phases[phase]);
</script>

{#snippet editor()}
  <input id="probe-editor" aria-label="Draft" value="Seed" />
{/snippet}

<button type="button" id="probe-update" disabled={phase >= 2} onclick={() => phase += 1}>
  Update styles
</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider card={card.provider} cardMeta={meta.provider} descriptions={description.provider}
  theme={{ token: { motion: false } }}>
  {#if kind === 'card'}
    <Card title="Title" extra="Extra" cover="Cover" actions={['Action']}
      classNames={card.classes} styles={() => cardStyles.styles} style={cardStyles.style}>
      {@render editor()}
      <CardMeta avatar="Avatar" title="Meta" description="Description"
        classNames={meta.classes} styles={() => metaStyles.styles} style={metaStyles.style} />
      <CardGrid id="probe-grid" style={grid[phase]}>Grid</CardGrid>
    </Card>
  {:else}
    <Descriptions column={1} title="Title" extra="Extra" {layout} {bordered}
      classNames={description.classes}
      styles={() => descriptionsStyles.styles}
      style={descriptionsStyles.style}
      items={[{
        ...itemPhases[phase], key: 'one', label: 'Label', children: editor, class: 'probe-desc-cell'
      }]}
    />
  {/if}
</ConfigProvider>
