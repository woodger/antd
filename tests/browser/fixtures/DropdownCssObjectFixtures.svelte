<script lang="ts">
  import { ConfigProvider, Dropdown, type DropdownMenuProps } from '@woodger/antd';
  import source from './ant-design-dropdown-css-object-reference.json' with { type: 'json' };

  const { settings } = source;
  const theme = { token: { motion: false } };
  const menu: DropdownMenuProps = {
    items: [
      {
        key: 'leaf', label: 'Leaf', class: 'drop-style-leaf',
        style: settings.itemStyle, icon: leafIcon
      },
      {
        key: 'group', type: 'group', label: 'Group', class: 'drop-style-group',
        children: [{ key: 'other', label: 'Other' }]
      },
      {
        key: 'branch', label: 'Branch', class: 'drop-style-branch',
        popupClassName: 'drop-style-branch-popup', popupStyle: settings.branchStyle,
        children: [{ key: 'child', label: 'Child', class: 'drop-style-child' }]
      }
    ],
    openKeys: ['branch'],
    selectedKeys: ['child'],
    selectable: true,
    class: 'drop-style-list',
    style: settings.menuStyle,
    styles: settings.suppressedMenuStyles,
    triggerSubMenuAction: 'click'
  };
  let index = $state(0);

  /** Updates the surface and the delegated Menu rows through Dropdown's slots. */
  function styles() {
    return settings.phases[index];
  }
</script>

{#snippet leafIcon()}L{/snippet}

<section id="dropdown-css-object-fixture">
  <select aria-label="Dropdown style phase" bind:value={index}>
    {#each settings.phases as phase, phaseIndex (phaseIndex)}
      <option value={phaseIndex}>{phaseIndex}</option>
    {/each}
  </select>
  <ConfigProvider {theme} menu={settings.menuDefaults} dropdown={settings.dropdownDefaults}>
    <Dropdown open trigger={['click']} {menu} {styles} rootClassName="drop-style-popup">
      <button type="button">Actions</button>
    </Dropdown>
  </ConfigProvider>
</section>
