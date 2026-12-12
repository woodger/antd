<script lang="ts">
  import {
    ConfigProvider, TreeSelect, TreeSelectTreeNode, type TreeConfig, type TreeSelectConfig,
    type TreeSelectNode
  } from '@woodger/antd';
  import source from './ant-design-tree-select-node-css-reference.json';

  const { data, phases, profiles, provider } = source.settings;
  const nodes: TreeSelectNode[] = data;
  const theme = { token: { motion: false } };
  const treeSelect: TreeSelectConfig = { styles: provider };
  const tree: TreeConfig = { styles: { item: { '--probe-ignored': 'yes', lineHeight: '60px' } } };
  let phase = $state(0);
  let styles = $derived(phases[phase]);
  let events = $state<string[]>([]);
</script>

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme} {tree} {treeSelect}>
  {#each profiles as profile (profile)}
    <section id={'probe-' + profile} style="width:260px;
      margin-block-end:180px">
      <TreeSelect open aria-label={profile + ' selector'} placeholder="Find options"
        style={{ width: 240 }} treeData={profile === 'data' ? nodes : undefined}
        showSearch={{
          treeNodeFilterProp: 'title',
          onSearch: value => { events.push('search:' + profile + ':' + value); }
        }}
        onChange={value => { events.push('change:' + profile + ':' + value); }}
        classNames={{
          popup: {
            root: 'probe-popup-' + profile,
            item: 'probe-option',
            itemTitle: 'probe-label',
            itemSwitcher: 'probe-switcher'
          }
        }}
        {styles}>
        {#if profile === 'declared'}
          {#each nodes as node (node.value)}
            <TreeSelectTreeNode value={node.value} title={node.title} style={node.style} />
          {/each}
        {/if}
      </TreeSelect>
    </section>
  {/each}
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
