<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, Dropdown, Menu,
    type DropdownMenuProps, type MenuExpandIconInfo, type MenuItemIconInfo, type MenuProps,
    type RenderEmptyContent
  } from '@woodger/antd';
  import {
    menuIconPhases, menuIconValues, type MenuIconPhase, type MenuIconProfile
  } from '../menu/menu-icon-render-driver';

  let { profile, initialPhase = 'composed' }: {
    profile: MenuIconProfile;
    initialPhase?: MenuIconPhase;
  } = $props();
  let index = $state(untrack(() => menuIconPhases.indexOf(initialPhase)));
  let phase = $derived(menuIconPhases[index]);
  let openKeys = $state.raw(['outer']);
  let selectedKeys = $state.raw(['leaf']);
  let events = $state<string[]>([]);
  const theme = { token: { motion: false } };

  /** Uses plain data and a nested Snippet to expose the current state of each icon. */
  function result(owner: string, key: string, active: boolean, part: RenderEmptyContent) {
    if (phase === 'composed' || phase === 'local' || phase === 'branch') {
      return [' ', [part, owner, ':', key, active ? ':active:' : ':idle:', 0]];
    }
    return menuIconValues[phase];
  }

  /** Keeps a descriptor stable while the renderer reads the owner's phase. */
  function expand(owner: string) {
    return {
      /** Uses submenu open state and its canonical key. */
      render: (info: MenuExpandIconInfo) => result(owner, info.eventKey, info.isOpen, expandPart)
    };
  }

  /** Draws the current selection state from the original item information. */
  function indicator(owner: string) {
    return {
      /** Uses item selection and its canonical key. */
      render: (info: MenuItemIconInfo) => result(owner, info.eventKey, info.isSelected, itemPart)
    };
  }

  const provider = { expandIcon: expand('provider') };
  const direct = [' Direct ', [3]];
  const local = expand('local');
  const branch = expand('branch');
  const rootItem = indicator('root');
  const branchItem = indicator('branch');
  const leaf = indicator('leaf');

  let menu = $derived({
    triggerSubMenuAction: 'click',
    expandIcon: phase === 'local' ? local : direct,
    itemIcon: rootItem,
    selectable: true,
    openKeys,
    selectedKeys,
    onOpenChange: keys => {
      openKeys = keys;
      events.push('open:' + keys.join(','));
    },
    onSelect: info => {
      selectedKeys = info.selectedKeys;
      events.push('select:' + info.key);
    },
    items: [
      { key: 'outer', label: 'Outer', class: 'icon-probe-outer',
        expandIcon: phase === 'branch' ? branch : undefined,
        itemIcon: phase === 'branch' ? branchItem : undefined,
        children: [
          { key: 'inner', label: 'Inner', class: 'icon-probe-inner', children: [
            { key: 'nested', label: 'Nested' }
          ] },
          { key: 'leaf', label: 'Leaf', class: 'icon-probe-leaf',
            itemIcon: phase === 'branch' ? leaf : undefined },
          { key: 42, label: 'Inherited', class: 'icon-probe-inherited', itemIcon: 0 }
        ] },
      { key: 'sibling', label: 'Sibling', class: 'icon-probe-sibling',
        children: [{ key: 'alternative', label: 'Alternative' }] },
      { key: 'other', label: 'Other', class: 'icon-probe-other' }
    ]
  } satisfies MenuProps & DropdownMenuProps);
</script>

{#snippet expandPart()}<b data-rendered-menu-icon="expand">+</b>{/snippet}
{#snippet itemPart()}<em data-rendered-menu-icon="item">*</em>{/snippet}
<section id="menu-icon-render" data-phase={phase}>
  <button type="button" onclick={() => index++}>Next icon result</button>
  <ConfigProvider {theme} direction={profile.direction} menu={provider}>
    {#if profile.id === 'dropdown'}
      <Dropdown open {menu}><button type="button">Browse</button></Dropdown>
    {:else}
      <Menu mode="inline" {...menu} />
    {/if}
  </ConfigProvider>
  <output id="menu-icon-events">{JSON.stringify(events)}</output>
</section>
