<script lang="ts">
  import { ConfigProvider, enUS, Menu } from '@woodger/antd';
  import type { MenuProps } from '@woodger/antd';
  import type { Snippet } from 'svelte';
  import { submenuGestureProfiles } from '../menu/submenu-gesture-container-driver';

  const query = new URLSearchParams(location.search);
  const profile = submenuGestureProfiles.find(sample => sample.id === query.get('sample'));
  if (!profile) throw new Error('Missing submenu gesture profile');

  const { owner, provider, mode = 'vertical', trigger = 'hover' } = profile;
  const theme = { token: { motion: false } };
  const openKeys = ['branch'];
  const defaultSelectedKeys = ['alpha'];
  const events = $state<unknown[][]>([]);
  let moved = $state(false);

  /** Меняет хост только при подготовленном вызове обработчика заголовка. */
  function changeHost(phase: 'enter' | 'click') {
    const fixture = document.getElementById('submenu-gesture-fixture');
    if (owner === phase && fixture?.hasAttribute('data-host-armed')) moved = true;
  }

  /** Находит цель через DOM, сохраняя ссылку на getter между обновлениями. */
  function lookup(anchor?: HTMLElement) {
    const document = anchor?.ownerDocument ?? globalThis.document;
    return document.querySelector<HTMLElement>('[data-submenu-target]') ?? document.body;
  }

  const items: MenuProps['items'] = [{
    key: 'branch', label: 'Branch', popupClassName: 'submenu-gesture-panel',
    children: [{ key: 'alpha', label: 'Alpha', 'data-submenu-row': 'alpha' }],
    onTitleMouseEnter: ({ key }) => {
      events.push(['enter', key]);
      changeHost('enter');
    },
    onTitleMouseLeave: ({ key }) => events.push(['leave', key]),
    onTitleClick: ({ key }) => {
      events.push(['title-click', key]);
      changeHost('click');
    }
  }, { key: 'beta', label: 'Beta' }];
  const localContainer = provider ? {} : { getPopupContainer: lookup };
</script>

{#snippet submenuContent(origin: Snippet)}
  <div>
    {@render origin()}
    <input data-submenu-draft aria-label="Submenu draft" value="Initial submenu draft" />
  </div>
{/snippet}

<section id="submenu-gesture-fixture"
  style:position="fixed" style:top="160px" style:left="100px" style:width="280px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={provider ? lookup : undefined}>
    <Menu {...localContainer} {items} {openKeys} {defaultSelectedKeys} {mode}
      triggerSubMenuAction={trigger} subMenuOpenDelay={0} subMenuCloseDelay={0}
      popupRender={submenuContent} onOpenChange={keys => events.push(['open', keys])} />
    {#if !moved || owner !== 'enter'}
      <div id="submenu-host-one" data-submenu-host data-submenu-target={!moved || undefined}></div>
    {/if}
    {#if moved || !owner}
      <div id="submenu-host-two" data-submenu-host data-submenu-target={moved || undefined}></div>
    {/if}
  </ConfigProvider>
  <output id="submenu-gesture-events">{JSON.stringify(events)}</output>
</section>
