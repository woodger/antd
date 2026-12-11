<script lang="ts">
  import { ConfigProvider, enUS, Menu } from '@woodger/antd';
  import type { MenuItemType, MenuSubMenu } from '@woodger/antd';
  import type { Snippet } from 'svelte';
  import { disclosureContainerProfiles } from '../menu/submenu-disclosure-container-driver';

  const query = new URLSearchParams(location.search);
  const profile = disclosureContainerProfiles.find(sample => sample.id === query.get('sample'));
  if (!profile) throw new Error('Missing submenu disclosure profile');

  const { initial, keys, action, owner, force, nested, horizontal, provider, acceptKeys } = profile;
  const theme = { token: { motion: false } };
  const toggle = action === 'toggle-peer';
  const uncontrolled = toggle && !acceptKeys;
  const trigger = toggle || action === 'title-hover' || action === 'leaf-hover'
    ? 'click' : 'hover';
  const defaultSelectedKeys = ['alpha'];
  let openKeys = $state.raw(initial);
  let moved = $state(false);
  const events = $state<unknown[][]>([]);

  /** Выбирает контейнер в текущем документе без смены ссылки на getter. */
  function lookup(anchor?: HTMLElement) {
    const document = anchor?.ownerDocument ?? globalThis.document;
    return document.querySelector<HTMLElement>('[data-disclosure-target]') ?? document.body;
  }

  /** Хост меняется только в обработчике, который проверяет профиль. */
  function ownerEvent(phase: typeof action, key: string) {
    if (phase !== action || !owner) return;

    events.push([phase, key]);
    const fixture = document.getElementById('submenu-disclosure-fixture');
    if (!fixture?.hasAttribute('data-host-armed')) return;

    if (owner === 'marker') {
      document.getElementById('disclosure-host-one')?.removeAttribute('data-disclosure-target');
      document.getElementById('disclosure-host-two')?.setAttribute('data-disclosure-target', '');
    }
    else {
      moved = true;
    }
  }

  /** Публикует новые ключи, сохраняя ссылку в контрольном сценарии. */
  function publish() {
    openKeys = action === 'same-keys' ? openKeys : [...keys ?? openKeys];
  }

  /** Оставляет ключи у владельца и принимает запрос в управляемом сценарии. */
  function requestOpen(next: string[]) {
    events.push(['open', next]);
    if (acceptKeys) openKeys = next;
  }

  const peer: MenuSubMenu = {
    key: 'branch-b', label: 'Branch B', popupClassName: 'disclosure-panel-b',
    children: [{ key: 'beta', label: 'Beta', 'data-disclosure-leaf': '' }],
    onTitleClick: ({ key }) => ownerEvent('title-click', key)
  };
  const first: MenuSubMenu = {
    key: 'branch-a', label: 'Branch A', popupClassName: 'disclosure-panel-a',
    children: [{ key: 'alpha', label: 'Alpha', 'data-disclosure-leaf': '',
      onMouseEnter: ({ key }) => ownerEvent('leaf-hover', key) }, ...nested ? [peer] : []],
    onTitleClick: ({ key }) => ownerEvent('title-click', key),
    onTitleMouseEnter: ({ key }) => ownerEvent('title-hover', key)
  };
  const spacer: MenuItemType = { key: 'spacer', label: 'Spacer', disabled: true,
    style: { height: '132px' } };
  const items: readonly MenuItemType[] = nested ? [first]
    : horizontal ? [first, peer] : [first, spacer, peer];
  const localContainer = provider ? {} : { getPopupContainer: lookup };
</script>

{#snippet popupContent(origin: Snippet)}
  <div>
    {@render origin()}
    <input aria-label="Disclosure draft" value="Initial draft" />
  </div>
{/snippet}

<section id="submenu-disclosure-fixture"
  style:position="fixed"
  style:top="90px"
  style:left="100px"
  style:width="340px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={provider ? lookup : undefined}>
    <Menu {...localContainer} {items} {defaultSelectedKeys} disabledOverflow
      mode={horizontal ? 'horizontal' : 'vertical'} triggerSubMenuAction={trigger}
      openKeys={uncontrolled ? undefined : openKeys} defaultOpenKeys={initial}
      forceSubMenuRender={force} popupRender={popupContent}
      onOpenChange={requestOpen} />
    {#if !moved || owner === 'retain'}
      <div id="disclosure-host-one" data-disclosure-host data-disclosure-target={!moved || undefined}>
      </div>
    {/if}
    {#if moved || !owner || owner === 'marker'}
      <div id="disclosure-host-two" data-disclosure-host data-disclosure-target={moved || undefined}>
      </div>
    {/if}
  </ConfigProvider>
  <button id="publish-open-keys" type="button" onclick={publish}>Publish open keys</button>
  <button id="hide-visited-peer" type="button" onclick={() => { openKeys = ['branch-a']; }}>
    Hide visited branch
  </button>
  <output id="submenu-disclosure-events">{JSON.stringify(events)}</output>
</section>
