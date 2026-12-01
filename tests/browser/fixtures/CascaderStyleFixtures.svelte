<script lang="ts">
  import { Cascader, ConfigProvider } from '@woodger/antd';
  import reference from './ant-design-cascader-style-reference.json' with { type: 'json' };

  const { settings } = reference;
  const options = [
    { value: 'region', label: 'Region', children: [{ value: 'zone', label: 'Zone' }] },
    { value: 'spare', label: 'Spare' }
  ];
  const classNames = {
    root: 'probe-root', input: 'probe-input', prefix: 'probe-prefix',
    item: 'probe-item', itemRemove: 'probe-itemRemove',
    popup: { root: 'probe-popup', list: 'probe-list', listItem: 'probe-listItem' }
  };
  const theme = { token: { motion: false } };
  let phase = $state(0);
  const authored = $derived(settings.phases[phase]);

  /** Supplies the current style layer through the public semantic callback. */
  function styles() {
    return authored.styles;
  }
</script>

<section id="cascader-style-fixture">
  <select aria-label="Cascader style phase" bind:value={phase}>
    {#each settings.phases as stage, index (stage)}
      <option value={index}>{index}</option>
    {/each}
  </select>
  <ConfigProvider {theme} cascader={settings.config}>
    <Cascader {options} multiple defaultValue={[['region', 'zone']]} open
      prefix="Area" showSearch {classNames} style={authored.style} {styles} />
  </ConfigProvider>
</section>
