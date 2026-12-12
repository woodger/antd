<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Drawer, Image, Modal, enUS, ImagePreviewGroup } from '@woodger/antd';
  import {
    dialogRequestDraftLabel, dialogRequestHostClass, dialogRequestIds as ids, dialogRequestPhoto,
    dialogRequestProfiles, dialogRequestTitle
  } from '../dialog/dialog-request-host-driver';

  const id = new URLSearchParams(window.location.search).get('profile');
  const sample = dialogRequestProfiles.find(candidate => candidate.id === id);
  if (!sample) throw new Error('Missing dialog request profile ' + id);

  const profile = sample;
  const theme = { token: { motion: false } };
  const getContainer = profile.setting === 'local' ? lookup
    : profile.setting === 'selector' ? '[data-dialog-request-target]' : undefined;
  const getPopupContainer = profile.setting === 'provider' ? lookup : undefined;
  const classNames = { popup: { root: dialogRequestHostClass } };
  const items = [dialogRequestPhoto];
  const events: unknown[] = $state([]);
  const lifecycle: boolean[] = $state([]);
  const binding: boolean[] = $state([]);
  let open = $state(profile.initiallyOpen === true);
  let mounted = $state(true);
  let second = $state(false);

  const dialogProps = {
    title: dialogRequestTitle, getContainer, rootClassName: dialogRequestHostClass, afterOpenChange
  };
  const closable = profile.closeListener ? { onClose: requestClosable } : true;
  const imagePreview = $derived({ open, getContainer, afterOpenChange, onOpenChange: requestImage });
  const groupPreview = $derived({ open, getContainer, afterOpenChange, onOpenChange: requestGroup });

  /** Измеряет назначение и аргументы без смены функции, переданной компоненту. */
  function lookup(...args: unknown[]) {
    const host = document.querySelector<HTMLElement>('[data-dialog-request-target]') ?? document.body;
    const trace = document.getElementById(ids.lookups);
    if (!trace) return host;

    const calls: unknown[] = JSON.parse(trace.textContent || '[]');
    const call = [host.id || 'body', args.length, args[0] === document.body];
    if (JSON.stringify(calls.at(-1)) !== JSON.stringify(call)) {
      trace.textContent = JSON.stringify([...calls, call]);
    }
    return host;
  }

  /** Записывает предложение привязки отдельно от принятия в callback. */
  function decline(next: boolean) {
    binding.push(next);
  }

  /** Фиксирует смену видимости после открытия или закрытия фактического окна. */
  function afterOpenChange(next: boolean) {
    lifecycle.push(next);
  }

  /** Изменяет контейнер или время жизни окна в обработчике владельца. */
  function request(event: unknown) {
    events.push(event);
    if (profile.closeListener && event !== 'closable') return;

    if (profile.update === 'mount' || profile.update === 'accept') second = !second;
    if (profile.update === 'replace') flushSync(() => { second = !second; });
    if (profile.update === 'accept') open = false;
    if (profile.update === 'unmount') flushSync(() => { mounted = false; });
  }

  function requestCancel() { request('cancel'); }
  function requestOk() { request('ok'); }
  function requestClosable() { request('closable'); }
  function requestDrawer() { request('close'); }
  function requestImage(next: boolean) { request([next]); }
  function requestGroup(next: boolean, info: { current: number }) { request([next, info]); }
</script>

{#snippet draft()}
  <input aria-label={dialogRequestDraftLabel} value="Initial draft" />
{/snippet}

<section id="dialog-request-host-fixture">
  <ConfigProvider locale={enUS} {theme} {getPopupContainer}>
    <button id={ids.open} type="button" onclick={() => open = true}>Open panel</button>
    <button id={ids.close} type="button" onclick={() => open = false}>Apply close</button>
    {#if profile.update !== 'replace' || !second}
      <div id={ids.first} data-dialog-request-host data-dialog-request-target={second ? undefined : ''}></div>
    {/if}
    {#if mounted}
      {#if profile.family === 'Modal'}
        <Modal {...dialogProps} bind:open={() => open, decline}
          {closable} onCancel={requestCancel} onOk={requestOk}>
          {@render draft()}
        </Modal>
      {:else if profile.family === 'Drawer'}
        <Drawer {...dialogProps} bind:open={() => open, decline} onClose={requestDrawer}>
          {@render draft()}
        </Drawer>
      {:else if profile.family === 'Image'}
        <Image src={dialogRequestPhoto} alt="Preview sample" {classNames} preview={imagePreview} />
      {:else}
        <ImagePreviewGroup {items} {classNames} preview={groupPreview} />
      {/if}
    {/if}
    {#if second || profile.update === 'passive'}
      <div id={ids.second} data-dialog-request-host data-dialog-request-target={second ? '' : undefined}></div>
    {/if}
  </ConfigProvider>
  <output id={ids.requests}>{JSON.stringify(events)}</output>
  <output id={ids.lifecycle}>{JSON.stringify(lifecycle)}</output>
  <output id={ids.binding}>{JSON.stringify(binding)}</output>
  <output hidden id={ids.lookups}></output>
</section>
