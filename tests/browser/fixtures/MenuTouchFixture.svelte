<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Dropdown, Menu, type DropdownMenuProps, type MenuProps }
    from '@woodger/antd';
  import type { MenuTouchProfile } from '../menu/menu-touch-driver';

  let { profile }: { profile: MenuTouchProfile; } = $props();
  let events = $state<(string | boolean | readonly string[])[][]>([]);
  let mounted = $state(true);
  const theme = { token: { motion: false } };
  const items = $derived([{
    key: 'branch', label: 'Branch', disabled: profile.disabled,
    onTitleClick: ({ key }) => events.push(['title', key]),
    children: [{ key: 'leaf', label: 'Leaf' }, {
      key: 'nested', label: 'Nested', onTitleClick: ({ key }) => events.push(['title', key]),
      children: [{ key: 'nested-leaf', label: 'Nested leaf' }]
    }]
  }, { key: 'other', label: 'Other' }] satisfies MenuProps['items'] & DropdownMenuProps['items']);
  const menuProps = $derived({
    items,
    triggerSubMenuAction: profile.trigger,
    openKeys: profile.openKeys ? [...profile.openKeys] : undefined,
    multiple: profile.multiple,
    subMenuOpenDelay: profile.zeroDelay ? 0 : undefined,
    subMenuCloseDelay: profile.zeroDelay ? 0 : undefined,
    onOpenChange: recordOpen,
    onClick: ({ key }: { key: string; }) => events.push(['click', key])
  });

  function recordOpen(keys: string[]) {
    events.push(['open', keys]);
    if (profile.removeOnOpen) flushSync(() => { mounted = false; });
  }

  function getPortal() {
    return document.getElementById('menu-touch-portal') ?? document.body;
  }
</script>

<ConfigProvider {theme} getPopupContainer={profile.portal ? getPortal : undefined}>
  <button type="button">Outside</button>
  {#if mounted}
    <div id="menu-touch-owner" style:width="320px" style:margin="60px 120px">
      {#if profile.dropdown}
        <Dropdown trigger={['click']} menu={menuProps}
          onOpenChange={(open, info) => events.push(['dropdown', open, info.source])}>
          <button type="button">Commands</button>
        </Dropdown>
      {:else}
        <Menu mode={profile.mode} {...menuProps} />
      {/if}
    </div>
  {/if}
  <div id="menu-touch-portal"></div>
  <output id="menu-touch-events">{JSON.stringify(events)}</output>
</ConfigProvider>
