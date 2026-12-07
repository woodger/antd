<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    ConfigProvider, LayoutSider, Menu, type MenuMode, type MenuPopupRenderInfo
  } from '@woodger/antd';
  import {
    menuModeInitial, menuModeItems, menuModeProfiles, readMenuMode
  } from './menu-mode-cases';

  const profileId = new URLSearchParams(window.location.search).get('profile');
  const profile = menuModeProfiles.find(({ id }) => id === profileId) ?? menuModeProfiles[0];
  const theme = { token: { motion: false } };
  const modes = ['inline', 'vertical', 'horizontal'] as const;
  let mode = $state<MenuMode>('inline');
  let collapsed = $state(profile.startCollapsed ?? false);
  let revision = $state(0);
  let openKeys = $state.raw<string[] | undefined>(profile.controlled ? menuModeInitial : undefined);
  let events = $state.raw<[number, string | null, string[]][]>([]);

  /** Records the committed DOM mode before optionally accepting the requested keys. */
  function openListener(owner: number) {
    return (next: string[]) => {
      events = [...events, [owner, readMenuMode() ?? null, [...next]]];
      if (profile.controlled === 'accept') openKeys = next;
    };
  }

  const explicitCollapse = $derived(profile.responsive ? profile.inlineCollapsed : collapsed);
  const collapseProps = $derived(mode === 'inline' && explicitCollapse !== undefined
    ? { inlineCollapsed: explicitCollapse } : {});
  const menu = $derived({
    id: 'mode-menu', items: menuModeItems, mode, disabledOverflow: true,
    triggerSubMenuAction: 'click' as const, defaultOpenKeys: menuModeInitial, openKeys,
    ...collapseProps,
    'aria-label': `Mode menu ${revision}`, onOpenChange: openListener(revision), popupRender
  });
</script>

<style>
  #menu-mode-fixture {
    padding: 32px;
    width: 360px;
    max-width: 100%;
  }
</style>

{#snippet popupRender(origin: Snippet<[children?: Snippet]>, info: MenuPopupRenderInfo)}
  <div data-mode-popup={info.item.eventKey}>{@render origin()}</div>
{/snippet}

<section id="menu-mode-fixture">
  <ConfigProvider {theme}>
    {#if profile.responsive}
      <LayoutSider breakpoint="md"><Menu {...menu} /></LayoutSider>
    {:else}
      <Menu {...menu} />
    {/if}
    <button id="mode-refresh" type="button" onclick={() => { revision++; }}>Refresh props</button>
    <button id="mode-toggle-collapse" type="button" onclick={() => { collapsed = !collapsed; }}>
      Toggle collapse
    </button>
    <button id="mode-replace-keys" type="button" onclick={() => { openKeys = ['other']; }}>
      Replace keys
    </button>
    <button id="mode-release" type="button" onclick={() => { openKeys = undefined; }}>
      Release keys
    </button>
    {#each modes as nextMode}
      <button id={`mode-${nextMode}`} type="button" onclick={() => { mode = nextMode; }}>
        {nextMode}
      </button>
    {/each}
  </ConfigProvider>
  <output id="mode-events">{JSON.stringify(events)}</output>
</section>
