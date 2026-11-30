<script lang="ts">
  import { Collapse, ConfigProvider, type CollapseExpandIconInfo } from '@woodger/antd';
  import { untrack } from 'svelte';
  import reference from './ant-design-collapse-css-object-reference.json';

  let { initialPhase = 0 }: { initialPhase?: number; } = $props();
  let phase = $state(untrack(() => initialPhase));
  const current = $derived(reference.settings.phases[phase]);
  const { provider, classes } = reference.settings;
</script>

{#snippet editor()}
  <input id="probe-editor" aria-label="Draft" value="Seed" />
{/snippet}

{#snippet arrow(info: CollapseExpandIconInfo)}
  <span id="probe-arrow-body" style={info.styles?.body}>
    <span id="probe-arrow-item" style={info.style}>Arrow</span>
  </span>
{/snippet}

<button type="button" id="probe-update" disabled={phase >= 2} onclick={() => phase += 1}>
  Update styles
</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider collapse={provider} theme={{ token: { motion: false } }}>
  <Collapse defaultActiveKey="panel" classNames={classes} style={current.style}
    styles={() => current.styles} expandIcon={arrow}
    items={[{ ...current.item, id: 'probe-item', label: 'Panel', key: 'panel', children: editor }]} />
</ConfigProvider>
