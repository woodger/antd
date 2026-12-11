<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    Breadcrumb, ConfigProvider, Dropdown, type BreadcrumbItem, type BreadcrumbMenuProps,
    type DropdownMenuProps
  } from '@woodger/antd';
  import {
    breadcrumbListedEntries, breadcrumbMenuEntries, breadcrumbMenuShapes,
    type BreadcrumbMenuOptionProfile, type BreadcrumbMenuShape
  } from '../breadcrumb/breadcrumb-menu-options-driver';

  let { profile }: { profile: BreadcrumbMenuOptionProfile } = $props();
  let shape = $state<BreadcrumbMenuShape>('omitted');
  let keys = $state<string[]>([]);
  let events = $state<unknown[][]>([]);
  const theme = { token: { motion: false } };

  const renderer = {
    /** Returns one retained draft and renders the origin only when Dropdown supplied it. */
    render(origin?: Snippet) {
      return [origin ? originPresent : originAbsent, editor, origin];
    }
  };

  const menuOptions = $derived<Omit<BreadcrumbMenuProps, 'items'>>({
    'aria-label': 'Breadcrumb options',
    selectable: true,
    multiple: true,
    triggerSubMenuAction: 'click',
    openKeys: keys,
    onOpenChange: next => {
      keys = next;
      events.push(['keys', [...next]]);
    },
    onClick: info => { events.push(['click', info.key]); },
    onSelect: info => {
      const label = info.itemData.label;
      const data = typeof label === 'function' ? 'rendered content' : label;
      events.push(['select', info.key, info.keyPath, info.selectedKeys, data]);
    }
  });
  const optionalItems = $derived(shape === 'omitted' ? {} : {
    items: shape === 'listed' ? breadcrumbListedEntries : shape === 'empty' ? [] : undefined
  });
  const menu = $derived<BreadcrumbMenuProps>({
    ...menuOptions, ...(profile === 'titles' ? { items: breadcrumbMenuEntries } : optionalItems)
  });
  const standaloneMenu = $derived<DropdownMenuProps>({ ...menuOptions, ...optionalItems });
  const dropdownProps = $derived<NonNullable<BreadcrumbItem['dropdownProps']>>({
    trigger: ['click'],
    classNames: { root: 'breadcrumb-options-panel' },
    popupRender: profile === 'titles' ? undefined : profile === 'renderer' ? renderer : wrap,
    onOpenChange: (open, info) => { events.push(['open', open, info.source]); }
  });
  const items = $derived<readonly BreadcrumbItem[]>([{
    title: 'Project options',
    href: profile === 'titles' ? '#options' : undefined,
    menu,
    dropdownProps
  }]);
</script>

{#snippet arrow()}
  <span data-breadcrumb-options-arrow aria-hidden="true">⌄</span>
{/snippet}
{#snippet originPresent()}
  <span data-breadcrumb-origin="present">Original list</span>
{/snippet}
{#snippet originAbsent()}
  <span data-breadcrumb-origin="absent">Custom content</span>
{/snippet}
{#snippet editor()}
  <input id="breadcrumb-options-draft" aria-label="Draft" />
{/snippet}
{#snippet wrap(origin?: Snippet)}
  {#if origin}{@render originPresent()}{:else}{@render originAbsent()}{/if}
  {@render editor()}
  {@render origin?.()}
{/snippet}

<main id="breadcrumb-options-owner" data-current-shape={shape} style:padding="100px 160px">
  <ConfigProvider {theme}>
    {#if profile === 'dropdown'}
      <Dropdown {...dropdownProps} menu={standaloneMenu}>
        <button type="button">Project options {@render arrow()}</button>
      </Dropdown>
    {:else}
      <Breadcrumb {items} dropdownIcon={arrow} />
    {/if}
  </ConfigProvider>
  {#each breadcrumbMenuShapes as target}
    <button type="button" data-options-shape={target} hidden onclick={() => { shape = target; }}>
      {target}
    </button>
  {/each}
  <output hidden id="breadcrumb-options-events">{JSON.stringify(events)}</output>
</main>
