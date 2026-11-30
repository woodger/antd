<script lang="ts">
  import { ConfigProvider, TreeSelect } from '@woodger/antd';
  import reference from './ant-design-tree-select-style-reference.json' with { type: 'json' };

  const { config, phases } = reference.settings;
  const treeData = [
    { value: 'region', title: 'Region', children: [{ value: 'zone', title: 'Zone' }] },
    { value: 'spare', title: 'Spare' }
  ];
  const classNames = {
    root: 'probe-root', input: 'probe-input', prefix: 'probe-prefix',
    item: 'probe-tag', itemRemove: 'probe-remove',
    popup: {
      root: 'probe-popup', item: 'probe-item', itemTitle: 'probe-title', itemSwitcher: 'probe-switcher'
    }
  };
  const theme = { token: { motion: false } };
  let phase = $state(0);

  /** Supplies the current CSS objects to the existing native selector and portal. */
  function styles() {
    return phases[phase].styles;
  }
</script>

<section id="tree-select-style-fixture">
  <select aria-label="TreeSelect style phase" bind:value={phase}>
    {#each phases as stage, index (stage)}
      <option value={index}>{index}</option>
    {/each}
  </select>
  <ConfigProvider {theme} treeSelect={config}>
    <TreeSelect {treeData} multiple defaultValue={['zone']} open prefix="Area" showSearch
      treeDefaultExpandAll virtual={false} {classNames} style={phases[phase].style} {styles} />
  </ConfigProvider>
</section>
