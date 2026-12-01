<script lang="ts">
  import { ConfigProvider, Dropdown, Menu, type DropdownMenuProps, type MenuExpandIcon,
    type MenuExpandIconInfo, type MenuItemType }
    from '@woodger/antd';
  import type { Snippet } from 'svelte';
  import reference from './ant-design-menu-expand-content-reference.json' with { type: 'json' };

  interface Profile {
    id: string;
    direction: string;
    provider?: string;
    local?: string;
    branch?: string;
    child?: string;
  }

  let { id, dropdown = false, configured = false }: {
    id: string;
    dropdown?: boolean;
    configured?: boolean;
  } = $props();
  const profiles: Profile[] = reference.cases.map(sample => sample.profile);
  const profile = $derived(profiles.find(option => option.id === id) ?? profiles[0]);
  const direction = $derived<'ltr' | 'rtl'>(profile.direction === 'rtl' ? 'rtl' : 'ltr');
  const theme = { token: { motion: false } };
  let phase = $state(0);
  let current = $derived(phase ? 'Second' : 'First');
  let events = $state.raw<string[][]>([]);
  const menu = $derived({ expandIcon: icon(profile.provider, providerMark, providerRenderer) });
  const expandIcon = $derived(icon(profile.local, localMark, localRenderer));
  const items = $derived<readonly MenuItemType[]>([
    {
      key: 'outer', label: 'Outer', class: 'probe-outer',
      expandIcon: icon(profile.branch, branchMark, branchRenderer),
      children: [{
        key: 'inner', label: 'Inner', class: 'probe-inner',
        expandIcon: icon(profile.child, branchMark, branchRenderer),
        children: [{ key: 'leaf', label: 'Leaf' }]
      }]
    },
    { key: 'sibling', label: 'Sibling', class: 'probe-sibling', children: [{ key: 'o', label: 'Other' }] }
  ]);
  const dropdownMenu: DropdownMenuProps = {
    items: [{
      key: 'branch', label: 'Branch', class: 'probe-drop-branch', children: [
        { key: 'leaf', label: 'Leaf' }
      ]
    }],
    expandIcon: ['Local ', [dropdownMark, ' ', 0]]
  };

  /** Resolves one reference profile's authored icon or fallback sentinel. */
  function icon(
    kind: string | undefined,
    graphic: Snippet,
    renderer: Snippet<[MenuExpandIconInfo]>
  ): MenuExpandIcon | undefined {
    switch (kind) {
      case 'array': return [' ', [graphic, ' ', false, 0]];
      case 'renderer': return renderer;
      case 'false': return false;
      case 'null': return null;
      case 'true': return true;
      case 'zero': return 0;
      case 'empty-string': return '';
      case 'empty-array': return [];
    }
  }
</script>

{#snippet providerMark()}<b data-expand-owner="provider">{current}</b>{/snippet}
{#snippet localMark()}<b data-expand-owner="local">{current}</b>{/snippet}
{#snippet branchMark()}<b data-expand-owner="branch">{current}</b>{/snippet}
{#snippet iconName(owner: string, info: MenuExpandIconInfo)}
  <b data-expand-owner={owner}>{' ' + owner + ' ' + (info.isOpen ? 'open' : 'closed')
    + (info.isSubMenu ? '' : ' invalid')}</b>
{/snippet}
{#snippet providerRenderer(info: MenuExpandIconInfo)}{@render iconName('provider', info)}{/snippet}
{#snippet localRenderer(info: MenuExpandIconInfo)}{@render iconName('local', info)}{/snippet}
{#snippet branchRenderer(info: MenuExpandIconInfo)}{@render iconName('branch', info)}{/snippet}
{#snippet dropdownMark()}<b data-dropdown-expand>icon</b>{/snippet}
{#snippet dropdownRenderer({ isOpen }: MenuExpandIconInfo)}
  <b data-dropdown-expand>{isOpen ? 'Provider open' : 'Provider closed'}</b>
{/snippet}

<button type="button" id="probe-update" onclick={() => { phase += 1; }}>Update arrows</button>
<output id="probe-phase">{phase}</output>
{#if dropdown}
  <ConfigProvider direction="rtl" menu={{ expandIcon: configured ? dropdownRenderer : undefined }}
    {theme}>
    <Dropdown open menu={dropdownMenu}><button type="button">Browse</button></Dropdown>
  </ConfigProvider>
{:else}
  <ConfigProvider {direction} {menu} {theme}>
    <Menu mode="inline" {items} {expandIcon} defaultOpenKeys={['outer', 'inner']}
      onOpenChange={keys => { events = [...events, keys]; }} />
  </ConfigProvider>
{/if}
<output id="probe-events">{JSON.stringify(events)}</output>
