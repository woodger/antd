<script lang="ts">
  import { flushSync, type Snippet } from 'svelte';
  import { ConfigProvider, Dropdown, enUS } from '@woodger/antd';
  import type { DropdownOpenChangeInfo } from '@woodger/antd';
  import { dropdownHostIds as ids, dropdownVisibilityProfiles } from '../dropdown/dropdown-visibility-host-driver';

  const query = new URLSearchParams(location.search);
  const profile = dropdownVisibilityProfiles.find(candidate => candidate.id === query.get('sample'));
  if (!profile) throw new Error('Missing Dropdown visibility profile');

  const { hostOwner, replace, provider, sync, forceRender, initialOpen, accept, trigger, steps } = profile;
  const twoHosts = steps.includes('mark-first') || steps.includes('mark-second');
  const theme = { token: { motion: false } };
  const menu = { items: [{ key: 'entry', label: 'Entry' }] };
  let open = $state(initialOpen !== false);
  let mounted = $state(true);
  let second = $state(false);
  const events = $state<unknown[][]>([]);

  /** Ищет контейнер через стабильный getter в документе текущего триггера. */
  function lookup(anchor?: HTMLElement) {
    if (anchor?.id !== ids.trigger) throw new Error('Unexpected Dropdown trigger');
    const document = anchor.ownerDocument;
    return document.querySelector<HTMLElement>('[data-dropdown-visibility-target]') ?? document.body;
  }

  /** Обновляет хост в пределах текущего вызова владельца. */
  function updateHost() {
    const request = document.getElementById(ids.fixture)?.getAttribute('data-host-request');
    if (!request) return;

    const next = request === 'second';
    if (sync) flushSync(() => { second = next; });
    else second = next;
  }

  /** Сохраняет исходную видимость, кроме явно принятых запросов и удаления владельца. */
  function notifyVisibility(next: boolean, { source }: DropdownOpenChangeInfo) {
    events.push(['open', next, source]);
    if (hostOwner === 'visibility' || hostOwner === 'binding') updateHost();
    if (!next && accept === 'close') open = false;
    if (!next && accept === 'unmount') flushSync(() => { mounted = false; });
  }

  /** Отражает изменение DOM владельца при отклонённом запросе из bind:open. */
  function bindVisibility(next: boolean | undefined) {
    if (hostOwner === 'binding' && next !== undefined) notifyVisibility(next, { source: 'trigger' });
  }

  /** Позволяет отличить изменение DOM в content-обработчике от callback самой панели. */
  function clickContent(event: MouseEvent, stopped = false) {
    events.push([stopped ? 'stop' : 'content']);
    if (hostOwner === 'content') updateHost();
    if (stopped) event.stopPropagation();
  }

  /** Меняет разметку после обработчиков содержимого. */
  function clickOverlay() {
    events.push(['overlay']);
    updateHost();
  }

  const options = {
    trigger: trigger === 'hover' ? 'hover' as const : 'click' as const,
    showAction: trigger === 'focus' ? ['focus'] as const : undefined,
    hideAction: trigger === 'focus' ? [] as const : undefined,
    forceRender,
    mouseLeaveDelay: 0.05,
    classNames: { root: 'dropdown-visibility-panel' },
    getPopupContainer: provider ? undefined : lookup,
    onOpenChange: hostOwner === 'binding' ? undefined : notifyVisibility,
    onOverlayClick: hostOwner === 'overlay' ? clickOverlay : undefined
  };
</script>

{#snippet renderPopup(origin?: Snippet)}
  <div>
    <input aria-label="Dropdown draft" value="Initial Dropdown draft" />
    <button type="button" onclick={event => clickContent(event)}>Popup content</button>
    <button type="button" onclick={event => clickContent(event, true)}>Stop popup click</button>
    {@render origin?.()}
  </div>
{/snippet}

<section id={ids.fixture} style:position="fixed" style:top="130px" style:left="120px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={provider ? lookup : undefined}>
    {#if mounted}
      <Dropdown {...options} {menu} popupRender={renderPopup} bind:open={() => open, bindVisibility}>
        <button id={ids.trigger} type="button">Trigger</button>
      </Dropdown>
    {/if}
    {#if !second || !replace}
      <div id={ids.first} data-dropdown-visibility-host
        data-dropdown-visibility-target={!second || undefined}></div>
    {/if}
    {#if second || twoHosts}
      <div id={ids.second} data-dropdown-visibility-host
        data-dropdown-visibility-target={second || undefined}></div>
    {/if}
  </ConfigProvider>
  <button id={ids.outside} type="button" style:margin-top="200px">Outside</button>
  <button id={ids.open} type="button" onclick={() => { open = true; }}>Accept opening</button>
  <button id={ids.close} type="button" onclick={() => { open = false; }}>Accept dismissal</button>
  <output id={ids.events}>{JSON.stringify(events)}</output>
</section>
