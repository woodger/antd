<script lang="ts">
  import { ConfigProvider, Tree, DirectoryTree, type TreeConfig } from '@woodger/antd';
  import source from './ant-design-tree-css-object-reference.json';

  const { data, phases, profiles, provider } = source.settings;
  const theme = { token: { motion: false } };
  const tree: TreeConfig = {
    style: provider.direct,
    styles: ({ props }) => props.showIcon ? provider.slots : undefined
  };
  const classNames = {
    item: 'probe-tree-row',
    itemIcon: 'probe-tree-icon',
    itemTitle: 'probe-tree-title',
    itemSwitcher: 'probe-tree-switcher'
  };
  let phase = $state(0);
  let current = $derived(phases[phase]);
  let events = $state<string[]>([]);
</script>

{#snippet icon()}<span aria-hidden="true">+</span>{/snippet}

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider direction="rtl" {theme} {tree}>
  {#each profiles as profile (profile)}
    {@const TreeView = profile === 'tree' ? Tree : DirectoryTree}
    <TreeView treeData={data} classNames={{ ...classNames, root: 'probe-' + profile }}
      defaultExpandedKeys={['parent']} {icon} showIcon height={140}
      styles={({ props }) => props.style === current.direct ? current.slots : undefined}
      style={current.direct}
      onSelect={keys => { events.push(profile + ':' + keys.join(',')); }} />
  {/each}
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
