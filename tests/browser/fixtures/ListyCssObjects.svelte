<script lang="ts">
  import { ConfigProvider, Listy, type ListyConfig, type ListySemanticProps } from '@woodger/antd';
  import source from './ant-design-listy-css-object-reference.json' with { type: 'json' };

  let { profile }: { profile: string; } = $props();
  const { count, groupSize, height, phases } = source.settings;
  const listy: ListyConfig = source.settings.provider;
  const items = Array.from({ length: count }, (_, key) => ({ key, group: Math.floor(key / groupSize) }));
  const classNames = { root: 'probe-listy', item: 'probe-item', groupHeader: 'probe-header' };
  const theme = { token: { motion: false } };
  let phase = $state(0);
  let current = $derived(phases[phase]);

  /** Shows that semantic callbacks receive the caller's props before provider defaults. */
  function resolveStyles({ props }: { props: ListySemanticProps; }) {
    return props.height === height && props.virtual === undefined && props.style === current.style
      ? current.styles ?? {} : {};
  }
</script>

{#snippet title(key: number)}
  <span data-probe-group={key}>Group {key}</span>
{/snippet}
{#snippet itemRender(item: typeof items[number], index: number)}
  {#if item.key === 0}
    <input aria-label="Listy draft" data-probe-index={index} />
  {:else}
    <span>Row {index}</span>
  {/if}
{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {listy} {theme} virtual={profile === 'virtual'}>
  <Listy {items} rowKey="key" {itemRender} group={{ key: item => item.group, title }}
    sticky {height} style={current.style} styles={resolveStyles} {classNames} />
</ConfigProvider>
