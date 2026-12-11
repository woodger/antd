<script lang="ts">
  import { ConfigProvider, enUS, Menu } from '@woodger/antd';
  import type { MenuProps, MenuSelectInfo } from '@woodger/antd';
  import { flushSync } from 'svelte';
  import type { Snippet } from 'svelte';
  import { submenuSelectionProfiles } from '../menu/submenu-selection-container-driver';

  const query = new URLSearchParams(location.search);
  const profile = submenuSelectionProfiles.find(sample => sample.id === query.get('sample'));
  if (!profile) throw new Error('Missing submenu selection profile');

  const {
    control, initialKeys = [], multiple = true, selectable = true, owner, ownerHost, provider
  } = profile;
  const theme = { token: { motion: false } };
  const openKeys = ['branch-a', 'branch-b'];
  let selectedKeys = $state.raw(initialKeys);
  let moved = $state(false);
  const events = $state<unknown[][]>([]);

  /** Finds the destination in the same document without changing getter identity. */
  function lookup(anchor?: HTMLElement) {
    const document = anchor?.ownerDocument ?? globalThis.document;
    return document.querySelector<HTMLElement>('[data-selection-target]') ?? document.body;
  }

  /** Removes the old host in an owner update, or changes attributes during the callback. */
  function changeHost(phase: string) {
    const fixture = document.getElementById('submenu-selection-fixture');
    if (!fixture?.hasAttribute('data-selection-armed')) return;

    if (owner === phase) {
      if (ownerHost === 'sync') flushSync(() => { moved = true; });
      else moved = true;
    }
    if (owner === 'imperative-select' && phase === 'select') {
      document.getElementById('selection-host-one')?.removeAttribute('data-selection-target');
      document.getElementById('selection-host-two')?.setAttribute('data-selection-target', '');
    }
  }

  /** Logs the attempted choice and lets the owner accept or decline the new keys. */
  function selection(phase: 'select' | 'deselect', info: MenuSelectInfo) {
    const { key, selectedKeys: requested } = info;
    events.push([phase, key, requested]);
    if (control === 'accept') selectedKeys = requested;
    changeHost(phase);
  }

  const items: MenuProps['items'] = [{
    key: 'branch-a', label: 'Branch A', popupClassName: 'submenu-selection-panel',
    children: [{ key: 'alpha', label: 'Alpha', 'data-selection-key': 'alpha',
      onClick: ({ key }) => events.push(['item', key]) }],
    onClick: ({ key }) => {
      events.push(['branch', key]);
      changeHost('branch');
    }
  }, { key: 'spacer', label: 'Spacer', disabled: true, style: { height: '132px' } }, {
    key: 'branch-b', label: 'Branch B', popupClassName: 'submenu-selection-panel',
    children: [{ key: 'beta', label: 'Beta', 'data-selection-key': 'beta' }]
  }, { key: 'outside', label: 'Outside', 'data-selection-key': 'outside' }];
  const localContainer = provider ? {} : { getPopupContainer: lookup };
</script>

{#snippet submenuContent(origin: Snippet)}
  <div>
    {@render origin()}
    <input aria-label="Selection draft" value="Initial draft" />
  </div>
{/snippet}

<section id="submenu-selection-fixture"
  style:position="fixed"
  style:top="90px"
  style:left="100px"
  style:width="280px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={provider ? lookup : undefined}>
    <Menu {...localContainer} {items} {openKeys} {multiple} {selectable}
      selectedKeys={control ? selectedKeys : undefined} defaultSelectedKeys={initialKeys}
      triggerSubMenuAction="click" popupRender={submenuContent}
      onSelect={info => selection('select', info)} onDeselect={info => selection('deselect', info)}
      onClick={({ key }) => {
        events.push(['click', key]);
        changeHost('click');
      }}
      onOpenChange={keys => {
        events.push(['open', keys]);
        changeHost('close');
      }} />
    {#if !moved || ownerHost === 'retain'}
      <div id="selection-host-one" data-selection-host data-selection-target={!moved || undefined}>
      </div>
    {/if}
    {#if moved || !owner || owner === 'imperative-select'}
      <div id="selection-host-two" data-selection-host data-selection-target={moved || undefined}>
      </div>
    {/if}
  </ConfigProvider>
  <button id="commit-selection" type="button" onclick={() => { selectedKeys = ['alpha']; }}>
    Apply selection
  </button>
  <output id="submenu-selection-events">{JSON.stringify(events)}</output>
</section>
