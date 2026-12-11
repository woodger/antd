<script lang="ts">
  import { flushSync, type Snippet } from 'svelte';
  import { ConfigProvider, Tabs, type TabsMoreProps } from '@woodger/antd';
  import {
    tabsMoreRequestIds as ids, tabsMoreRequestProfiles
  } from '../tabs/tabs-more-request-host-driver';

  const id = new URLSearchParams(window.location.search).get('case');
  const sample = tabsMoreRequestProfiles.find(profile => profile.id === id);
  if (!sample) throw new Error('Missing Tabs More request profile ' + id);

  const profile = sample;
  const items = Array.from({ length: 10 }, (_, index) => ({
    key: String(index), label: 'Tab entry ' + index, children: 'Pane ' + index
  }));
  const root = profile.container === 'tabs' ? { getPopupContainer: lookup } : {};
  const theme = { token: { motion: false } };
  const events: (boolean | 'click' | 'overlay' | 'content')[] = $state([]);
  let visible = $state(profile.initialOpen ?? true);
  let mounted = $state(true);
  let second = $state(false);
  let eventLog = $state<HTMLOutputElement>();

  /** Возвращает помеченный контейнер из текущего документа. */
  function lookup(anchor?: HTMLElement) {
    const document = anchor?.ownerDocument ?? window.document;
    return document.querySelector<HTMLElement>('[data-more-request-target]') ?? document.body;
  }

  /** Применяет выбранное владельцем обновление в обычном или синхронном рендере. */
  function applyOwner(next: boolean) {
    if (profile.sync) flushSync(commit);
    else commit();

    /** Применяет целевой контейнер и принятое изменение состояния. */
    function commit() {
      if (profile.host === 'mount' || profile.host === 'replace') {
        second = eventLog?.dataset.requestHost === ids.second;
      }
      if (profile.accept === 'visibility') visible = next;
      if (profile.accept === 'unmount') mounted = false;
    }
  }

  /** Записывает запрос, оставляя управление видимостью за владельцем. */
  function onVisibleChange(next: boolean) {
    events.push(next);
    if (!profile.updateOnClick) applyOwner(next);
  }

  /** Обновляет контейнер из обработчика кнопки после запроса видимости. */
  function onClick() {
    events.push('click');
    applyOwner(visible);
  }

  /** Записывает клик, дошедший до панели, и применяет назначенный владельцем хост. */
  function onOverlayClick() {
    events.push('overlay');
    if (profile.contentClick === 'owner') applyOwner(visible);
  }

  /** Меняет хост из дочернего обработчика до всплытия события в панель. */
  function onContentClick() {
    if (profile.contentClick === 'child') {
      events.push('content');
      applyOwner(visible);
    }
  }

  const more: TabsMoreProps = $derived({
    icon: 'More tabs',
    trigger: profile.action === 'focus' ? 'focus' : 'click',
    visible,
    onVisibleChange,
    ...(profile.updateOnClick ? { onClick } : {}),
    ...(profile.contentClick && profile.contentClick !== 'unobserved' ? { onOverlayClick } : {}),
    ...(profile.container ? {} : { getPopupContainer: lookup }),
    popupRender: wrapMenu,
    forceRender: profile.forceRender,
    mask: profile.mask
  });
</script>

{#snippet wrapMenu(menu: Snippet)}
  <div>
    <input aria-label="More request draft" value="Initial draft" />
    {#if profile.contentClick}
      <button id={ids.inside} type="button" onclick={onContentClick}>Inside More</button>
    {/if}
    {@render menu()}
  </div>
{/snippet}

<section id={ids.fixture}>
  <ConfigProvider {theme} getPopupContainer={profile.container === 'provider' ? lookup : undefined}>
    <div style:margin="120px" style:width="275px">
      <button id={ids.outside} type="button">Outside More</button>
      {#if profile.closeFirst}
        <button id={ids.close} type="button" onclick={() => { visible = false; }}>Close More</button>
      {/if}
      {#if mounted}
        <Tabs {...root} {items} {more} />
      {/if}
    </div>
  </ConfigProvider>
  {#if !second || profile.host !== 'replace'}
    <div id={ids.first} data-more-request-host data-more-request-target={!second || undefined}></div>
  {/if}
  {#if second || profile.host === 'passive'}
    <div id={ids.second} data-more-request-host data-more-request-target={second || undefined}></div>
  {/if}
  <output id={ids.events} bind:this={eventLog}>{JSON.stringify(events)}</output>
</section>
