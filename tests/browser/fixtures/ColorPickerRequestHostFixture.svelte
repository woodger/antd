<script lang="ts">
  import { flushSync, type Snippet } from 'svelte';
  import { ColorPicker, ConfigProvider, enUS, type ColorFormat } from '@woodger/antd';
  import {
    paletteRequestDraftLabel, paletteRequestIds as ids, paletteRequestProfiles
  } from '../color-picker/color-picker-request-host-driver';

  const id = new URLSearchParams(window.location.search).get('case');
  const sample = paletteRequestProfiles.find(profile => profile.id === id);
  if (!sample) throw new Error('Missing ColorPicker request profile ' + id);

  const profile = sample;
  const theme = { token: { motion: false } };
  const events: (boolean | ColorFormat | undefined)[] = $state([]);
  const triggerType = profile.action === 'leave' || profile.action === 'enter' ? 'hover' : 'click';
  const initialDraft = 'Initial draft';
  let open = $state(profile.phase !== 'accepted-open' && profile.phase !== 'never-opened');
  let format = $state<ColorFormat>('hex');
  let mounted = $state(true);
  let lookedUp = $state(false);
  let second = $state(false);
  let log = $state<HTMLOutputElement>();

  /** Ищет хост по DOM-метке без связи с цветом, форматом и видимостью. */
  function lookup(anchor?: HTMLElement) {
    lookedUp = true;
    const document = anchor?.ownerDocument ?? window.document;
    return document.querySelector<HTMLElement>('[data-palette-request-target]') ?? document.body;
  }

  /** Обновляет хост и принятое значение в одном рендере владельца. */
  function applyOwner(next: boolean | ColorFormat | undefined) {
    if (profile.sync) flushSync(commit);
    else commit();

    /** Применяет только изменения владельца, оставляя ColorPicker управляемым. */
    function commit() {
      if (profile.host === 'mount' || profile.host === 'replace') {
        second = log?.dataset.second === 'true';
      }
      if (profile.accept === 'visibility' && typeof next === 'boolean') open = next;
      if (profile.accept === 'format' && typeof next === 'string') format = next;
      if (profile.accept === 'unmount') mounted = false;
    }
  }

  /** Записывает значение запроса раньше возможного синхронного обновления владельца. */
  function request(next?: boolean | ColorFormat) {
    events.push(next);
    applyOwner(next);
  }
</script>

{#snippet trigger()}
  <button id={ids.trigger} type="button">Color picker</button>
{/snippet}

{#snippet panelRender(panel: Snippet)}
  <input aria-label={paletteRequestDraftLabel} value={initialDraft} />
  {@render panel()}
{/snippet}

<section id={ids.fixture}>
  <ConfigProvider {theme} locale={enUS} getPopupContainer={profile.provider ? lookup : undefined}>
    <div style:margin="125px 220px">
      <button id={ids.outside} type="button">Outside</button>
      <button id={ids.toggle} type="button" onclick={() => open = !open}>Toggle owned open</button>
      {#if mounted}
        <ColorPicker {open} {format} defaultFormat={profile.defaultFormat} value="#1358ad"
          trigger={triggerType} children={trigger} {panelRender}
          getPopupContainer={profile.provider ? undefined : lookup}
          onOpenChange={request} onFormatChange={request} />
      {/if}
    </div>
  </ConfigProvider>
  {#if !second || profile.host !== 'replace'}
    <div id={ids.first} data-palette-request-host
      data-palette-request-target={!second ? '' : undefined}></div>
  {/if}
  {#if second || profile.host === 'passive'}
    <div id={ids.second} data-palette-request-host
      data-palette-request-target={second ? '' : undefined}></div>
  {/if}
  <output id={ids.events} bind:this={log}>{JSON.stringify(events)}</output>
  <output id={ids.lookedUp}>{String(lookedUp)}</output>
</section>
