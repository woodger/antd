<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Dropdown, enUS, Menu } from '@woodger/antd';
  import type {
    DropdownMenuProps, DropdownOpenChangeInfo, MenuClickInfo, MenuProps, MenuSelectInfo
  } from '@woodger/antd';
  import source from '../../reference/ant-design-dropdown-owner-reference.json' with { type: 'json' };

  type Command = 'item' | 'branch' | 'menu' | 'select' | 'deselect';
  type Origin = DropdownOpenChangeInfo['source'];
  type Entry = [Command, number, string, string[], string, ...string[][]]
    | ['dropdown', number, boolean, Origin] | ['branches', number, string[]];

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = query.get('profile');
  const entry = source.profiles.find(entry => entry.scenario.id === profile);
  const { scenario } = entry ?? source.profiles[0];
  const theme = { token: { motion: false } };
  let owner = $state(0);
  let open = $state(Boolean(scenario.initialOpen));
  let events = $state<Entry[]>([]);
  const mounted = $derived(!owner || !scenario.remove);
  const menu = $derived(buildMenu(owner));
  const onOpenChange = $derived(visibilityListener(owner));

  /** Replaces the owner while a component callback is still on the stack. */
  function revise(next?: boolean) {
    flushSync(() => {
      if (next !== undefined) open = next;
      else if (scenario.externalClose) open = false;
      owner = 1;
    });
  }

  /** Models a function binding that updates props before the visibility callback. */
  function acceptOpen(next: boolean | undefined) {
    if (next === undefined) {
      return;
    }

    if (!owner && scenario.update === 'binding' && next === scenario.when) {
      revise(next);
    }
    else {
      open = next;
    }
  }

  /** Records the callback revision and the source of the visibility request. */
  function visibilityListener(revision: number) {
    return (next: boolean, { source: origin }: DropdownOpenChangeInfo) => {
      events.push(['dropdown', revision, next, origin]);
      if (!revision && scenario.update === 'visibility'
        && next === scenario.when && origin === scenario.source) {
        revise(next);
      }
    };
  }

  /** Uses the original path and native event in every phase of the command. */
  function record(kind: Command, revision: number, info: MenuClickInfo | MenuSelectInfo) {
    const { key, keyPath, domEvent } = info;
    const selection = 'selectedKeys' in info ? [info.selectedKeys] : [];
    events.push([kind, revision, key, keyPath, domEvent.type, ...selection]);
    if (!revision && scenario.update === kind) {
      revise();
    }
  }

  /** Couples the leaf callback to its render while keeping the command key stable. */
  function commandItem(label: string, revision: number) {
    const key = label.toLowerCase();
    return {
      key,
      label,
      'data-owner-item': key,
      onClick: (info: MenuClickInfo) => record('item', revision, info)
    };
  }

  /** Gives each owner revision its own callbacks and selection settings. */
  function buildMenu(revision: number) {
    const alpha = commandItem('Alpha', revision);
    const first = scenario.nested ? {
      key: 'branch',
      label: 'Branch',
      children: [alpha],
      onClick: (info: MenuClickInfo) => record('branch', revision, info)
    } : alpha;

    return {
      items: [first, commandItem('Beta', revision), commandItem('Gamma', revision)],
      selectable: !revision || scenario.selectable !== false,
      multiple: Boolean(revision && scenario.multiple),
      defaultSelectedKeys: ['beta'],
      selectedKeys: revision ? scenario.selected : undefined,
      defaultOpenKeys: scenario.nested ? ['branch'] : [],
      openKeys: revision && scenario.resetBranches ? [] : undefined,
      triggerSubMenuAction: 'click',
      onClick: (info: MenuClickInfo) => record('menu', revision, info),
      onSelect: info => record('select', revision, info),
      onDeselect: info => record('deselect', revision, info),
      onOpenChange: keys => { events.push(['branches', revision, keys]); }
    } satisfies MenuProps & DropdownMenuProps;
  }
</script>

{#snippet triggerButton()}
  <button id="owner-trigger" type="button">Trigger</button>
{/snippet}

<section id="dropdown-owner-fixture" style="padding:140px">
  <ConfigProvider {theme} locale={enUS}>
    {#if mounted}
      {#if scenario.standalone}
        <Menu {...menu} id="owner-menu" />
      {:else}
        <Dropdown {menu} {onOpenChange} bind:open={() => open, acceptOpen}
          trigger={scenario.hover ? 'hover' : 'click'} mouseEnterDelay={scenario.hover ? 0.45 : 0}
          classNames={{ root: 'dropdown-owner-popup' }} children={triggerButton} />
      {/if}
    {/if}
  </ConfigProvider>
  <button id="change-listener" type="button" onclick={() => revise()}>Replace listeners</button>
  <output id="dropdown-owner-events">{JSON.stringify(events)}</output>
</section>
