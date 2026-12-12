<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, TypographyText, type TooltipProps } from '@woodger/antd';
  import { lifecycleText } from '../typography/typography-tooltip-lifecycle-driver';
  import {
    ellipsisRequestDraftName, ellipsisRequestIds as ids, ellipsisRequestPanelClass,
    ellipsisRequestProfiles
  } from '../typography/typography-tooltip-request-host-driver';

  const id = new URLSearchParams(window.location.search).get('case');
  const sample = ellipsisRequestProfiles.find(profile => profile.id === id);
  if (!sample) throw new Error('Missing ellipsis request profile ' + id);

  const profile = sample;
  const theme = { token: { motion: false } };
  const initialDraft = 'Initial draft';
  const trigger = profile.action === 'leave' ? 'hover' : profile.action === 'focus' ? 'focus' : 'click';
  const events: boolean[] = $state([]);
  let mounted = $state(true);
  let open = $state(profile.phase === undefined || profile.phase === 'retained');
  let second = $state(false);
  let log = $state<HTMLOutputElement>();
  const tooltip = $derived<Omit<TooltipProps, 'children'>>({
    open,
    trigger,
    title,
    forceRender: profile.phase === 'force',
    rootClassName: ellipsisRequestPanelClass,
    onOpenChange: request,
    getPopupContainer: profile.via === undefined ? lookup : undefined,
    getTooltipContainer: profile.via === 'tooltip' ? lookup : undefined
  });

  /** Читает текущую DOM-метку из документа того же элемента Typography. */
  function lookup(anchor?: HTMLElement) {
    const document = anchor?.ownerDocument ?? globalThis.document;
    const host = document.querySelector<HTMLElement>('[data-ellipsis-request-target]') ?? document.body;
    if (profile.phase === 'lazy') {
      document.getElementById(ids.resolvedHost)?.replaceChildren(host.id || 'body');
    }
    return host;
  }

  /** Записывает запрос и выполняет выбранное обновление владельца в том же обработчике. */
  function request(next: boolean) {
    events.push(next);
    const newHost = log?.dataset.second === 'yes';

    /** Применяет хост и принятое изменение видимости, пока запрос выполняется. */
    function commit() {
      if (profile.host === 'mount' || profile.host === 'replace') second = newHost;
      if (profile.accept === 'close') open = next;
      if (profile.accept === 'unmount') mounted = false;
    }

    if (profile.sync) flushSync(commit);
    else commit();
  }
</script>

{#snippet title()}
  <input aria-label={ellipsisRequestDraftName} value={initialDraft} />
{/snippet}

<section id="typography-tooltip-request-host-fixture">
  <ConfigProvider {theme} getPopupContainer={profile.via === 'provider' ? lookup : undefined}>
    <div style:margin="140px 225px">
      <button id={ids.outside} type="button">Outside</button>
      {#if profile.phase === 'opened'}
        <button id={ids.open} type="button" onclick={() => open = true}>Apply controlled open</button>
      {:else if profile.phase === 'retained'}
        <button id={ids.open} type="button" onclick={() => open = false}>Apply controlled close</button>
      {/if}
      {#if mounted}
        <TypographyText id={ids.trigger} tabindex={0} ellipsis={{ tooltip }}
          style="
            display:inline-block;
            width:120px;
            vertical-align:middle
          ">{lifecycleText}</TypographyText>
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
