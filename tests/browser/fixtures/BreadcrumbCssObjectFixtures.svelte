<script lang="ts">
  import { Breadcrumb, ConfigProvider, type BreadcrumbItem } from '@woodger/antd';
  import source from './ant-design-breadcrumb-css-object-reference.json' with { type: 'json' };

  const { settings } = source;
  const classNames = {
    root: 'crumb-style-root', item: 'crumb-style-item', separator: 'crumb-style-separator'
  };
  const items: BreadcrumbItem[] = [
    { key: 'first', title: 'First', href: '#css-object-first', style: settings.ignoredItem },
    { key: 'last', title: 'Last' }
  ];
  let index = $state(0);
  const phase = $derived(settings.phases[index]);

  /** Returns the styles for the current render using the public callback. */
  function styles() {
    return phase.styles;
  }
</script>

<section id="breadcrumb-css-object-fixture">
  <select aria-label="Breadcrumb style phase" bind:value={index}>
    {#each settings.phases as phase, phaseIndex (phaseIndex)}
      <option value={phaseIndex}>{phaseIndex}</option>
    {/each}
  </select>
  <ConfigProvider breadcrumb={settings.provider}>
    <Breadcrumb {items} {classNames} {styles} style={phase.style} />
  </ConfigProvider>
</section>
