<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Popconfirm, Popover, Tooltip, enUS } from '@woodger/antd';
  import {
    ellipsisRequestDraftName as draftName,
    ellipsisRequestIds as ids,
    ellipsisRequestPanelClass as panelClass
  } from '../typography/typography-tooltip-request-host-driver';
  import { popupVisibilityHostProfiles } from '../popup/popup-visibility-host-profiles';

  const id = new URLSearchParams(window.location.search).get('case');
  const sample = popupVisibilityHostProfiles.find(profile => profile.id === id);
  if (!sample) throw new Error('Missing popup visibility host profile ' + id);

  const profile = sample;
  const theme = { token: { motion: false } };
  const initialDraft = 'Initial draft';
  const events: boolean[] = $state([]);
  const options = {
    forceRender: profile.phase === 'force',
    destroyOnHidden: profile.destroyed,
    trigger: profile.action === 'focus' ? 'focus' as const : 'click' as const,
    rootClassName: panelClass,
    onOpenChange: request,
    getPopupContainer: lookup
  };
  let open = $state(profile.phase === 'retained');
  let second = $state(false);
  let log = $state<HTMLOutputElement>();

  /** Выбирает контейнер по той же стабильной функции до и после запроса. */
  function lookup(anchor?: HTMLElement) {
    const document = anchor?.ownerDocument ?? globalThis.document;
    const host = document.querySelector<HTMLElement>('[data-ellipsis-request-target]') ?? document.body;
    if (profile.phase === 'lazy' || profile.destroyed) {
      document.getElementById(ids.resolvedHost)?.replaceChildren(host.id || 'body');
    }
    return host;
  }

  /** Записывает запрос и при необходимости меняет хост, сохраняя значение open. */
  function request(next: boolean) {
    events.push(next);
    if (profile.host !== 'mount' && profile.host !== 'replace') return;

    const nextHost = log?.dataset.second === 'yes';
    if (profile.sync) flushSync(() => { second = nextHost; });
    else second = nextHost;
  }
</script>

{#snippet draft()}
  <input aria-label={draftName} value={initialDraft} />
{/snippet}

{#snippet trigger()}
  <button id={ids.trigger} type="button">Open popup</button>
{/snippet}

<section id="popup-visibility-host-fixture">
  <ConfigProvider {theme} locale={enUS}>
    <div style:margin="140px 225px">
      <button id={ids.outside} type="button">Outside</button>
      {#if profile.phase === 'opened'}
        <button id={ids.open} type="button" onclick={() => open = true}>Apply controlled open</button>
      {:else if profile.phase === 'retained'}
        <button id={ids.open} type="button" onclick={() => open = false}>Apply controlled close</button>
      {/if}
      {#if profile.family === 'Tooltip'}
        <Tooltip {...options} bind:open={() => open, () => {}} title={draft} children={trigger} />
      {:else if profile.family === 'Popover'}
        <Popover {...options} bind:open={() => open, () => {}} content={draft} children={trigger} />
      {:else}
        <Popconfirm {...options} bind:open={() => open, () => {}} title={draft} children={trigger} />
      {/if}
    </div>
  </ConfigProvider>
  {#if !second || profile.host !== 'replace'}
    <div id={ids.first} data-ellipsis-request-host
      data-ellipsis-request-target={second ? undefined : ''}></div>
  {/if}
  {#if second || profile.host === 'passive'}
    <div id={ids.second} data-ellipsis-request-host
      data-ellipsis-request-target={second ? '' : undefined}></div>
  {/if}
  <output id={ids.log} bind:this={log}>{JSON.stringify(events)}</output>
  <output hidden id={ids.resolvedHost}></output>
</section>
