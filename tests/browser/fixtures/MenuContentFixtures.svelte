<script lang="ts">
  import { ConfigProvider, Dropdown, Menu } from '@woodger/antd';
  import type { DropdownMenuProps, MenuClickInfo, MenuContent, MenuItemType } from '@woodger/antd';

  let { direction }: { direction: 'ltr' | 'rtl'; } = $props();
  let phase = $state(0);
  let word = $derived(phase ? 'Second' : 'First');
  let events = $state.raw<(readonly [string, string[], string | number, boolean])[]>([]);
  let dropEvents = $state.raw<(readonly [string, boolean])[]>([]);
  const theme = { token: { motion: false } };
  const tooltip = { open: true };
  const mainIcon = ['Icon ', [leading, ' ', false, 0]] as const;
  const extra = ['Extra ', [extraText, ' ', null, 0]] as const;
  const commandIcon = ['Badge ', [badge, ' ', 0]] as const;
  const rootTail = ['Tail ', [null, 0]] as const;
  const items: readonly MenuItemType[] = [
    { key: 'project', class: 'probe-project', label: 'Project', icon: mainIcon, extra },
    {
      key: 'branch', class: 'probe-branch', label: 'Branch', icon: ['Branch ', [false, 0]],
      itemIcon: ['Child tail ', [null, 0]],
      children: [{ key: 0, class: 'probe-leaf', label: 'Leaf', icon: 0, extra: 0 }]
    }
  ];
  const overflowItems: readonly MenuItemType[] = [
    { key: 'a', label: 'A deliberately long overflow command' },
    { key: 'b', label: 'A second deliberately long overflow command' }
  ];
  const emptyExtras: readonly MenuItemType[] = ['', false, null, 0, [], true]
    .map((extra, key) => ({ key, label: 'Entry', extra }));
  const dropdown: DropdownMenuProps = {
    items: [
      { key: 'archive', label: 'Archive' },
      { key: 'copy', label: 'Copy', icon: commandIcon, class: 'probe-command' }
    ],
    onClick({ key, itemData }) {
      dropEvents = [...dropEvents, [key, itemData.icon === commandIcon]];
    }
  };
  let tipItems: readonly MenuItemType[] = $derived([
    { key: 'settings', label: 'Settings', title: ['Hint ', [word, ' ', false, 0]] }
  ]);
  let more: MenuContent = $derived(['More ', [word, ' ', null, 0]]);

  function click({ key, keyPath, itemData }: MenuClickInfo) {
    const sameContent = key === 'project'
      ? itemData.icon === mainIcon && itemData.extra === extra : itemData.icon === 0;
    events = [...events, [key, keyPath, itemData.key, sameContent]];
  }
</script>

{#snippet leading()}<em data-menu-leading>{word}</em>{/snippet}
{#snippet extraText()}<b>{word}</b>{/snippet}
{#snippet badge()}<b data-menu-badge>{word}</b>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change content</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {direction} {theme}>
  <Menu class="probe-primary" mode="inline" defaultOpenKeys={['branch']} {items}
    itemIcon={rootTail} onClick={click} />
  <Menu class="probe-collapsed" mode="inline" inlineCollapsed items={tipItems} {tooltip} />
  <Menu class="probe-overflow" mode="horizontal" style="width:86px" triggerSubMenuAction="click"
    items={overflowItems} overflowedIndicator={more} />
  <Dropdown trigger={['click']} menu={dropdown}>
    <button id="probe-dropdown" type="button">Actions</button>
  </Dropdown>
  <Menu class="probe-empty-extra" items={emptyExtras} />
</ConfigProvider>
<output id="probe-events">{JSON.stringify(events)}</output>
<output id="probe-dropdown-events">{JSON.stringify(dropEvents)}</output>
