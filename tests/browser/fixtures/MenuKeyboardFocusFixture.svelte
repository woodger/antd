<script lang="ts">
  import { ConfigProvider, Dropdown, Menu } from '@woodger/antd';
  import type { DropdownMenuProps, MenuProps } from '@woodger/antd';
  import { keyboardFocusItems, menuKeyboardFocusCases } from '../menu/menu-keyboard-focus-driver';

  const query = new URLSearchParams(location.search);
  const profile = menuKeyboardFocusCases.find(entry => entry.id === query.get('profile'));
  if (!profile) {
    throw new Error('Missing the Menu keyboard focus profile');
  }

  const theme = { token: { motion: false } };
  let openKeys = $state.raw<string[]>([]);
  let events = $state<(['open', string[]] | ['key', string])[]>([]);

  /** Simulates a controlled owner committing the open keys on its third frame. */
  function acceptOpen(next: string[], remaining = 3) {
    if (remaining > 0) {
      requestAnimationFrame(() => acceptOpen(next, remaining - 1));
    }
    else {
      openKeys = next;
    }
  }

  const menu = $derived({
    items: keyboardFocusItems,
    openKeys: profile.owner ? openKeys : undefined,
    triggerSubMenuAction: 'click',
    disabledOverflow: true,
    onOpenChange: (next: string[]) => {
      events.push(['open', next]);
      if (profile.owner === 'deferred') acceptOpen(next);
    },
    onkeydown: (event: KeyboardEvent) => { events.push(['key', event.key]); }
  } satisfies MenuProps & DropdownMenuProps);
</script>

{#snippet trigger()}
  <button type="button">Commands</button>
{/snippet}

<section id="menu-keyboard-focus-fixture" style="
  padding: 140px;
  width: 560px
">
  <ConfigProvider {theme} direction={profile.rtl ? 'rtl' : 'ltr'}>
    {#if profile.dropdown}
      <Dropdown {menu} open trigger="click" children={trigger} />
    {:else}
      <Menu {...menu} mode={profile.mode} />
    {/if}
  </ConfigProvider>
  <output id="menu-keyboard-focus-events" hidden>{JSON.stringify(events)}</output>
</section>
