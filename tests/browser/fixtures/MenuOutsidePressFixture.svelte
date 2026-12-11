<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { ConfigProvider, Dropdown, Menu, Popover, Slider, Tooltip } from '@woodger/antd';
  import type { MenuItemType } from '@woodger/antd';
  import type { MenuOutsideProfile } from '../menu/menu-outside-press-driver';

  let { profile }: { profile: MenuOutsideProfile } = $props();
  let keys = $state<string[]>(untrack(() => [...profile.keys]));
  let dropdownOpen = $state(true);
  let events = $state<unknown[][]>([]);
  const theme = { token: { motion: false } };
  const body = (node: HTMLElement) => node.ownerDocument.body;
  const items = $derived<readonly MenuItemType[]>([
    {
      key: 'parent', label: 'Parent', popupClassName: 'menu-press-panel-parent',
      disabled: profile.disabled, popupRender: profile.peer === 'owned' ? panel : undefined,
      onTitleClick: () => { events.push(['title', 'parent']); },
      ...hoverEvents('parent'),
      children: [
        { key: 'parent-command', label: 'Parent command' },
        { key: 'child', label: 'Child', popupClassName: 'menu-press-panel-child',
          onTitleClick: () => { events.push(['title', 'child']); },
          ...hoverEvents('child'),
          children: [{ key: 'child-command', label: 'Child command' }] }
      ]
    },
    { key: 'other', label: 'Other', popupClassName: 'menu-press-panel-other',
      children: [{ key: 'other-command', label: 'Other command' }] }
  ]);
  const settings = $derived({
    items, mode: profile.mode ?? 'vertical', triggerSubMenuAction: profile.trigger, multiple: true,
    openKeys: profile.uncontrolled ? undefined : keys,
    defaultOpenKeys: profile.keys,
    onOpenChange: change,
    onClick: ({ key }: { key: string }) => { events.push(['command', key]); },
    ...(profile.defaultHost ? {} : { getPopupContainer: body }),
    subMenuOpenDelay: 0.12,
    subMenuCloseDelay: 0.12,
    style: { width: '190px' }
  });

  function change(next: string[]) {
    events.push(['keys', [...next]]);
    if (profile.accept) keys = next;
  }

  function hoverEvents(key: string) {
    return profile.hoverEvents ? {
      onMouseEnter: () => events.push(['enter', key]),
      onMouseLeave: () => events.push(['leave', key])
    } : {};
  }
</script>

{#snippet panel(origin: Snippet)}
  {@render origin()}
  <Popover open trigger={[]} unique={false} placement="right" getPopupContainer={body}>
    {#snippet content()}
      <button id="menu-press-peer" type="button" onclick={() => events.push(['peer'])}>
        Owned action
      </button>
    {/snippet}
    <button type="button">Owned popup</button>
  </Popover>
{/snippet}

<ConfigProvider {theme}>
  <div id="menu-press-stage" style:margin="70px 60px">
    {#if profile.dropdown}
      <Dropdown open={dropdownOpen} trigger={['click']} menu={settings}
        classNames={{ root: 'menu-press-dropdown-panel' }}
        onOpenChange={(next, info) => {
          events.push(['dropdown', next, info.source]);
          if (profile.accept) dropdownOpen = next;
        }}
      >
        <button id="menu-press-dropdown" type="button">Open menu</button>
      </Dropdown>
    {:else}
      <Menu {...settings} />
    {/if}
  </div>
  {#if profile.peer === 'neighbors'}
    <div
      style:position="absolute"
      style:left="690px"
      style:top="358px"
    >
      <Tooltip open trigger={[]} unique={false} getPopupContainer={body}>
        {#snippet title()}
          <button id="menu-press-peer" type="button" onclick={() => events.push(['peer'])}>
            Neighboring Tooltip
          </button>
        {/snippet}
        <span>Tooltip trigger</span>
      </Tooltip>
    </div>
    <div id="menu-press-range"
      style:position="absolute"
      style:left="690px"
      style:top="501px"
      style:width="240px"
    >
      <Slider range defaultValue={[30, 65]} tooltip={false}
        ariaLabelForHandle={['First', 'Last']} />
    </div>
  {/if}
  <button id="menu-press-outside" type="button"
    style:position="absolute"
    style:left="790px"
    style:top="635px"
  >Outside</button>
  <button id="menu-press-owner" type="button" hidden onclick={() => { keys = [...keys, 'other']; }}>
    Open a sibling
  </button>
  <output id="menu-press-journal" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>
