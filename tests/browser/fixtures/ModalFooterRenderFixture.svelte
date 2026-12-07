<script lang="ts">
  import { untrack } from 'svelte';
  import {
    Button, ConfigProvider, createModal, Modal, ModalHolder,
    type ModalConfirmConfig, type ModalFooterButtons, type ModalFooterRenderer
  } from '@woodger/antd';
  import { modalFooterTheme, type ModalFooterProfile } from '../modal/modal-footer-render-driver';

  let { profile }: { profile: ModalFooterProfile; } = $props();
  const modal = untrack(() => profile === 'contextual' ? createModal() : undefined);
  const ordinary = $derived(profile === 'lazy' || profile === 'forced');
  let open = $state(false);
  let loading = $state(false);
  let mode = $state('group');
  let revision = $state(0);
  let transition = $state<'opened' | 'closed'>();
  let output = $state<HTMLOutputElement>();
  let updateConfirmation: (() => void) | undefined;
  let resolveConfirmation: (() => void) | undefined;
  const calls = new Set<string>();
  const events: string[] = [];

  function read() {
    if (output) {
      output.textContent = JSON.stringify({
        calls: Array.from(calls, item => JSON.parse(item)),
        events: events.splice(0)
      });
      calls.clear();
    }
  }

  const footer: ModalFooterRenderer = {
    render(original, buttons) {
      calls.add(JSON.stringify([revision, typeof original === 'function', Object.keys(buttons)]));
      if (mode === 'empty') return null;
      if (mode === 'zero') return 0;
      if (mode === 'buttons') return [buttons.OkBtn, buttons.CancelBtn];

      return [original, [`Footer ${revision}`, false, 0, extra]];
    }
  };

  function showModal() {
    revision++;
    open = true;
  }

  function chooseFooter(kind: string) {
    mode = kind;
    revision++;
  }

  function requestConfirm() {
    events.push('approve');
    revision++;
    open = false;
  }

  function toggleLoading() {
    revision++;
    loading = !loading;
  }

  function recordTransition(visible: boolean) {
    transition = visible ? 'opened' : 'closed';
    events.push(transition);
  }

  function confirmationOptions(enabled: boolean): ModalConfirmConfig {
    return {
      title: 'Computed confirmation',
      okText: 'Approve',
      cancelText: 'Decline',
      okButtonProps: { id: 'approve-footer-test' },
      okCancel: profile === 'contextual',
      transitionName: '',
      maskTransitionName: '',
      footer: {
        render(original, buttons: ModalFooterButtons) {
          const input = enabled ? 'buttons' : 'empty';
          calls.add(JSON.stringify([input, typeof original === 'function', Object.keys(buttons)]));
          return enabled ? [buttons.OkBtn, buttons.CancelBtn, ['Footer ', false, 0]] : null;
        }
      },
      onOk() {
        events.push('approve');
        return new Promise<void>(done => { resolveConfirmation = done; });
      },
      afterClose: () => events.push('afterClose')
    };
  }

  function showConfirmation() {
    const options = confirmationOptions(false);
    const handle = modal ? modal.confirm(options) : Modal.confirm(options);
    updateConfirmation = () => handle.update(confirmationOptions(true));
  }
</script>

{#snippet extra()}<Button>Extra</Button>{/snippet}

<ConfigProvider theme={profile === 'static' ? undefined : modalFooterTheme} componentDisabled={ordinary}>
  <section id="footer-fixture" data-footer-open={open} data-footer-transition={transition}>
    {#if ordinary}
      <button id="open-footer-modal" type="button" onclick={showModal}>Open modal</button>
      {#each ['buttons', 'empty', 'zero', 'group'] as kind (kind)}
        <button id={`footer-${kind}`} type="button" onclick={() => chooseFooter(kind)}>{kind}</button>
      {/each}
      <button id="footer-hidden-edit" type="button" onclick={() => { revision++; }}>Hidden edit</button>
      <button id="footer-loading" type="button" onclick={toggleLoading}>Toggle loading</button>
      <Modal bind:open {loading} title="Computed footer" getContainer={false}
        forceRender={profile === 'forced' ? true : undefined} okText="Approve" cancelText="Decline"
        transitionName="" maskTransitionName=""
        {footer} onOk={requestConfirm} afterClose={() => events.push('afterClose')}
        afterOpenChange={recordTransition}>
        <input id="footer-draft" aria-label="Footer draft" defaultValue="" />
      </Modal>
    {:else}
      <button id="open-footer-confirmation" type="button" onclick={showConfirmation}>Open confirmation</button>
      <button id="enable-footer-buttons" type="button" onclick={() => updateConfirmation?.()}>Enable actions</button>
      <button id="resolve-footer-confirmation" type="button"
        onclick={() => resolveConfirmation?.()}>Resolve confirmation</button>
      {#if modal}<ModalHolder {modal} />{/if}
    {/if}
    <button id="read-footer-render" type="button" onclick={read}>Read trace</button>
    <output bind:this={output} data-footer-trace hidden></output>
  </section>
</ConfigProvider>
