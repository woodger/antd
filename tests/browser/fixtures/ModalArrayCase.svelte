<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import {
    ConfigProvider, Modal, ModalHolder, createModal, type ModalConfirmConfig,
    type ModalConfirmHandle, type ModalContent, type ModalProps, type ModalStaticHandle
  } from '@woodger/antd';
  import type { ModalArrayProfile } from './modal-arrays.types';

  let { sample, initiallyOpen = false, eager = false, mutable = false, draft = false }: {
    sample: ModalArrayProfile;
    initiallyOpen?: boolean;
    eager?: boolean;
    mutable?: boolean;
    draft?: boolean;
  } = $props();
  const modal = createModal();
  let open = $state(untrack(() => initiallyOpen));
  let phase = $state<[number]>([1]);
  let suffix = $state('');
  let presses = $state(0);
  let result = $state('idle');
  let complete: (() => void) | undefined;
  let contextual: ModalConfirmHandle | undefined;
  let global: ModalStaticHandle | undefined;
  const common = $derived(commonOptions());

  /** Uses the source profile's leaf types while retaining authored Snippet captures. */
  function part(label: string, mark: Snippet): ModalContent {
    switch (sample.variant) {
      case 'zero': return [[0]];
      case 'empty': return [[null, false], []];
      default: return [label + ' ', [phase, ' ', mark]];
    }
  }

  /** Selects a footer node or lets the dialog supply actions. */
  function footer(): ModalProps['footer'] {
    switch (sample.variant) {
      case 'footer': return part('Footer', footerMark);
      case 'footer-zero': return 0;
      case 'footer-false': return false;
      case 'footer-empty': return [null, [false]];
      case 'no-footer': return null;
      default: return undefined;
    }
  }

  /** Gives both confirmation entry points the same settings as the ordinary dialog. */
  function commonOptions(): Pick<ModalProps, 'title' | 'closable' | 'closeIcon'
    | 'okText' | 'cancelText' | 'okButtonProps' | 'cancelButtonProps' | 'footer'
    | 'getContainer' | 'transitionName' | 'maskTransitionName' | 'class'> {
    const nested = sample.variant === 'nested-close';
    const inherited = sample.variant === 'provider-close';
    return {
      closable: nested ? { closeIcon: part('ObjectIcon', objectIconMark) }
        : inherited ? undefined : true,
      title: part('Title', titleMark),
      closeIcon: inherited ? undefined : part('Close', closeMark),
      okText: part('Confirm', okMark),
      cancelText: part('Cancel', cancelMark),
      okButtonProps: { icon: part('Run', runMark) },
      cancelButtonProps: { icon: part('Back', backMark) },
      footer: footer(),
      getContainer: false,
      class: 'structured-modal',
      transitionName: '',
      maskTransitionName: ''
    };
  }

  /** Builds the open and update payload without changing the pending action callback. */
  function confirmation(): ModalConfirmConfig {
    return {
      ...common,
      content: part('Body', bodyMark),
      icon: sample.variant === 'provider-icon' ? undefined : part('Icon', iconMark),
      okCancel: true,
      onOk: confirmAction
    };
  }

  /** Holds one action pending when a test needs to update the open confirmation. */
  function confirmAction() {
    presses++;
    return new Promise<void>(resolve => { complete = resolve; });
  }

  /** Opens the selected public entry point and records the controller's result. */
  function show() {
    if (sample.family === 'modal') {
      open = true;
    }
    else if (sample.family === 'static') {
      global = Modal.confirm(confirmation());
    }
    else {
      const handle = modal.confirm(confirmation());
      contextual = handle;
      result = 'pending';
      void Promise.resolve(handle).then(value => { result = String(value); });
    }
  }

  /** Changes the same leaves through both array mutation and replacement. */
  function advance() {
    const nextPhase = phase[0] + 1;
    if (mutable) {
      phase[0] = nextPhase;
    }
    else {
      phase = [nextPhase];
    }
    contextual?.update(confirmation());
    global?.update(confirmation());
  }
</script>

{#snippet mark(label: string)}<strong data-modal-mark={label}>{label}</strong>{/snippet}
{#snippet titleMark()}{@render mark('Title')}{/snippet}
{#snippet closeMark()}{@render mark('Close')}{/snippet}
{#snippet objectIconMark()}{@render mark('ObjectIcon')}{/snippet}
{#snippet providerCloseMark()}{@render mark('ProviderClose')}{/snippet}
{#snippet okMark()}{@render mark('Confirm')}{/snippet}
{#snippet cancelMark()}{@render mark('Cancel')}{/snippet}
{#snippet runMark()}{@render mark('Run')}{/snippet}
{#snippet backMark()}{@render mark('Back')}{/snippet}
{#snippet iconMark()}{@render mark('Icon')}{/snippet}
{#snippet providerIconMark()}{@render mark('ProviderIcon')}{/snippet}
{#snippet footerMark()}{@render mark('Footer')}{/snippet}
{#snippet bodyMark()}<strong data-modal-mark="Body">Body{suffix}</strong>{#if draft}<input
  value="Initial draft" aria-label="Structured draft" />{/if}{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}
  modal={{ closeIcon: part('ProviderClose', providerCloseMark),
    warningIcon: part('ProviderIcon', providerIconMark) }}>
  <button type="button" onclick={show}>Open structured modal</button>
  <button type="button" onclick={() => { open = false; }}>Close structured modal</button>
  <button type="button" onclick={advance}>Update structured content</button>
  <button type="button" onclick={() => { suffix = ' edited'; }}>Update mounted Snippet</button>
  <button type="button" onclick={() => complete?.()}>Resolve structured confirmation</button>
  <output id="structured-presses">{presses}</output>
  <output id="structured-result">{result}</output>
  {#if sample.family === 'modal'}
    <Modal {...common} bind:open
      forceRender={eager ? undefined : sample.variant === 'force'}
      onOk={() => { open = false; }}
      onCancel={() => { open = false; }} children={part('Body', bodyMark)} />
  {:else if sample.family === 'confirm'}
    <ModalHolder {modal} />
  {/if}
</ConfigProvider>
