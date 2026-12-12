<script lang="ts">
  import { createRawSnippet } from 'svelte';
  import {
    ConfigProvider, Dropdown, enUS, Menu, Tabs, type DropdownProps, type MenuItemType,
    type MenuPopupRender, type TabsMoreProps
  } from '@woodger/antd';
  import {
    popupProducerNestedClass, popupProducerPanelClass, popupProducerTabs, type PopupProducerProfile
  } from '../popup-render-producer-driver';

  let { profile, observed }: { profile: PopupProducerProfile; observed?: string[]; } = $props();
  const theme = { token: { motion: false } };
  let events = $state<unknown[][]>([]);
  let mode = $state<'full' | 'zero' | 'empty'>('full');
  let menuSupplied = $state(true);
  let closeTabs: (() => void) | undefined;

  /** Captures the arguments in markup while the returned editor stays mounted. */
  function marker(value: string) {
    const text = value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
    return createRawSnippet(() => ({ render: () => `<output data-popup-meta>${text}</output>` }));
  }

  const dropdownRenderer: NonNullable<DropdownProps['popupRender']> = {
    /** Retains the menu only when the popup uses the supplied origin. */
    render(origin) {
      observed?.push('dropdown');
      if (mode === 'zero') return 0;
      if (mode === 'empty') return undefined;
      return [marker(origin ? 'with menu' : 'without menu'), [editor, origin, false]];
    }
  };
  const commands: NonNullable<DropdownProps['menu']> = {
    items: [{ key: 'run', label: 'Run command' }],
    onClick: ({ key }) => events.push(['click', key])
  };
  const menuRenderer: MenuPopupRender = {
    /** Exposes the canonical path and the original list for each rendered branch. */
    render(origin, { item, keys }) {
      observed?.push('menu');
      return [marker(`${keys.join('/')}:${item.eventKey}:${item.children?.length ?? 0}`), [origin, editor]];
    }
  };
  const items: MenuItemType[] = [{
    key: 'branch', label: 'Branch', popupClassName: popupProducerPanelClass, children: [
      { key: 'action', label: 'Branch action' },
      { key: 'nested', label: 'Nested', popupClassName: popupProducerNestedClass,
        children: [{ key: 'unused', label: 'Unused command' }], popupRender: { render: () => 0 } }
    ]
  }];
  const tabsMore: TabsMoreProps = {
    trigger: 'click',
    popupRender: {
      /** Preserves the original options and exposes the current close operation. */
      render(origin, { restTabs, onClose }) {
        observed?.push('tabs');
        closeTabs = onClose;
        return [marker(restTabs.map(item => item.key).join(',')), [editor, close, origin]];
      }
    }
  };
</script>

<style>
  :global(.popup-producer-tabs) {
    width: 280px;
  }
  :global(.popup-producer-tabs .ant-tabs-tab) {
    width: 100px;
  }
</style>

{#snippet editor()}<input aria-label="Popup draft" defaultValue="Initial draft" />{/snippet}
{#snippet close()}<button type="button" onclick={() => closeTabs?.()}>Close tabs list</button>{/snippet}

<section id="popup-producer-fixture">
  <ConfigProvider locale={enUS} {theme}>
    {#if profile === 'dropdown'}
      <Dropdown trigger="click" menu={menuSupplied ? commands : undefined}
        rootClassName={popupProducerPanelClass} popupRender={dropdownRenderer}
        onOpenChange={(open, { source }) => events.push(['open', open, source])}>
        <button type="button">Open dropdown</button>
      </Dropdown>
      <button type="button" onclick={() => { mode = 'zero'; }}>Show zero</button>
      <button type="button" onclick={() => { mode = 'empty'; }}>Show empty</button>
      <button type="button" onclick={() => { menuSupplied = false; mode = 'full'; }}>Remove menu</button>
    {:else if profile === 'menu'}
      <Menu {items} style="width:170px" triggerSubMenuAction="click" popupRender={menuRenderer}
        onOpenChange={keys => events.push(['open', keys])}
        onClick={({ key, keyPath }) => events.push(['click', key, keyPath])}
        onSelect={({ key, selectedKeys }) => events.push(['select', key, selectedKeys])} />
    {:else}
      <Tabs class="popup-producer-tabs" items={popupProducerTabs} tabBarGutter={0} more={tabsMore}
        onChange={key => events.push(['change', key])} />
    {/if}
  </ConfigProvider>
  <output data-popup-events>{JSON.stringify(events)}</output>
</section>
