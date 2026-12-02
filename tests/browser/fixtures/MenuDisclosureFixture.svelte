<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Dropdown, Menu } from '@woodger/antd';
  import type { DropdownMenuProps, MenuProps, SubMenuProps } from '@woodger/antd';
  import source from '../../reference/ant-design-menu-disclosure-reference.json' with { type: 'json' };

  type Entry = ['open', number, string[]] | ['title', number, string, string] | ['key', number, string];
  type TitleClick = NonNullable<SubMenuProps['onTitleClick']>;

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = query.get('profile');
  const entry = source.profiles.find(entry => entry.scenario.id === profile);
  const { scenario } = entry ?? source.profiles[0];
  const { mode: requestedMode } = scenario;
  const mode = requestedMode === 'horizontal' || requestedMode === 'inline'
    ? requestedMode : 'vertical';
  const initial = scenario.initial ?? [];
  const theme = { token: { motion: false } };
  let owner = $state(0);
  let openKeys = $state.raw(initial);
  let events = $state<Entry[]>([]);
  const mounted = $derived(!owner || !scenario.remove);
  const menu = $derived(buildMenu(owner, openKeys));

  /** Updates props or removes Menu while a public callback is in progress. */
  function revise(next?: string[]) {
    flushSync(() => {
      if (next !== undefined) openKeys = next;
      owner = 1;
    });
  }

  /** Records which title handler was called after a possible owner update. */
  function titleListener(revision: number): TitleClick {
    return ({ key, domEvent }) => {
      events.push(['title', revision, key, domEvent.type]);
      if (!revision && scenario.update === 'title') {
        revise(scenario.externalKeys);
      }
    };
  }

  /** Lets the owner accept, reject, replace, or remove the open submenu. */
  function openListener(revision: number) {
    return (next: string[]) => {
      events.push(['open', revision, next]);
      const accept = scenario.controlled && !scenario.reject;
      if (!revision && scenario.update === 'open') {
        revise(accept ? next : undefined);
      }
      else if (accept) {
        openKeys = next;
      }
    };
  }

  /** Keeps submenu keys stable so a callback can change the owner or replace a child. */
  function buildMenu(revision: number, keys: string[]) {
    const onTitleClick = titleListener(revision);
    const leaf = revision && scenario.replaceLeaf
      ? { key: 'replacement', label: 'Replacement leaf' } : { key: 'leaf', label: 'Leaf' };
    const nested = {
      key: 'nested',
      label: 'Nested',
      onTitleClick,
      children: [{ key: 'nested-leaf', label: 'Nested leaf' }]
    };

    return {
      id: 'owner-menu',
      items: [
        {
          key: 'branch',
          label: 'Branch',
          disabled: scenario.disabled,
          onTitleClick,
          children: [leaf, nested]
        },
        {
          key: 'sibling',
          label: 'Sibling',
          onTitleClick,
          children: [{ key: 'sibling-leaf', label: 'Sibling leaf' }]
        }
      ],
      openKeys: scenario.controlled ? keys : undefined,
      defaultOpenKeys: initial,
      onOpenChange: openListener(revision),
      onkeydown: scenario.keyboard ? event => { events.push(['key', revision, event.key]); } : undefined,
      triggerSubMenuAction: scenario.hover ? 'hover' : 'click',
      subMenuOpenDelay: 0.1,
      subMenuCloseDelay: 0.1
    } satisfies MenuProps & DropdownMenuProps;
  }
</script>

{#snippet triggerButton()}
  <button id="owner-trigger" type="button">Trigger</button>
{/snippet}

<section id="menu-disclosure-fixture" style="padding:140px">
  <ConfigProvider {theme} direction={scenario.rtl ? 'rtl' : 'ltr'}>
    {#if mounted}
      {#if scenario.dropdown}
        <Dropdown {menu} open={true} trigger="click" children={triggerButton} />
      {:else}
        <Menu {...menu} {mode} />
      {/if}
    {/if}
    <button id="outside" type="button">Outside</button>
  </ConfigProvider>
  <output id="menu-disclosure-events">{JSON.stringify(events)}</output>
</section>
