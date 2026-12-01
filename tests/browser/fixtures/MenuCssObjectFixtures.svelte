<script lang="ts">
  import { ConfigProvider, Menu, type MenuItemType } from '@woodger/antd';
  import source from './ant-design-menu-css-object-reference.json' with { type: 'json' };

  const { settings } = source;
  const theme = { token: { motion: false } };
  const openKeys = ['branch'];
  const selectedKeys = ['child'];
  let index = $state(0);
  const phase = $derived(settings.phases[index]);
  const items = $derived<MenuItemType[]>([
    {
      key: 'leaf', label: 'Leaf', class: 'menu-style-leaf',
      icon: leafIcon, style: phase.leaf
    },
    {
      key: 'group', type: 'group', label: 'Group', class: 'menu-style-group',
      style: settings.direct.group, children: [{ key: 'other', label: 'Other' }]
    },
    {
      key: 'divider', type: 'divider', class: 'menu-style-divider',
      style: settings.direct.divider
    },
    {
      key: 'branch', label: 'Branch', class: 'menu-style-branch',
      popupClassName: 'menu-style-popup', style: settings.direct.branch,
      popupStyle: settings.direct.popup,
      children: [{ key: 'child', label: 'Child', class: 'menu-style-child', icon: childIcon }]
    }
  ]);

  /** Reads the active style frame without recreating the Menu. */
  function styles() {
    return phase.styles;
  }
</script>

{#snippet leafIcon()}L{/snippet}
{#snippet childIcon()}C{/snippet}

<section id="menu-css-object-fixture">
  <select aria-label="Menu style phase" bind:value={index}>
    {#each settings.phases as phase, phaseIndex (phaseIndex)}
      <option value={phaseIndex}>{phaseIndex}</option>
    {/each}
  </select>
  <ConfigProvider {theme} menu={settings.provider}>
    <Menu class="menu-style-root" mode="vertical" {openKeys} {selectedKeys} {items}
      style={phase.style} {styles} forceSubMenuRender triggerSubMenuAction="click" />
  </ConfigProvider>
</section>
