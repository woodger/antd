<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, Drawer, Modal, ModalHolder, createModal, type DialogPanelRenderer
  } from '@woodger/antd';
  import {
    dialogPanelStyles, dialogPanelTheme, type DialogPanelProfile
  } from '../dialog/dialog-panel-render-driver';

  let { profile, confirmations = false }: {
    profile: DialogPanelProfile;
    confirmations?: boolean;
  } = $props();
  let open = $state(false);
  let revision = $state(0);
  let replaced = $state(false);
  let output = $state<HTMLOutputElement>();
  let panelRef = $state<HTMLDivElement>();
  const calls = new Set<string>();
  const events: string[] = [];
  const modal = untrack(() => confirmations ? createModal() : undefined);
  let confirmationsClosed = $state(0);

  const renderer: DialogPanelRenderer = {
    render(_original, props) {
      const style = props.style;
      const marker = style && typeof style === 'object' && '--panel-style-origin' in style
        ? style['--panel-style-origin'] : null;
      calls.add(JSON.stringify([revision, props.class, marker, props.children != null]));
      if (replaced) return [replacement, [false, null, 0]];

      const copy = { panel: {
        id: 'copied-panel',
        class: profile.kind === 'modal' ? [props.class, 'authored-panel'] : 'authored-panel',
        style: { outlineOffset: 6 + revision },
        'data-panel-copy': ''
      } };
      return [copy, [`Panel ${revision}`, false, 0]];
    }
  };

  const options = $derived({
    title: 'Panel renderer',
    styles: dialogPanelStyles,
    getContainer: false as const,
    ...(profile.force ? { forceRender: true } : {}),
    ...(profile.destroy ? { destroyOnHidden: true } : {}),
    afterOpenChange: (next: boolean) => events.push(next ? 'opened' : 'closed')
  });

  function requestClose() {
    events.push('close');
    revision++;
    open = false;
  }

  function showPanel() {
    revision++;
    open = true;
  }

  function replacePanel() {
    revision++;
    replaced = true;
  }

  function publish() {
    if (output) {
      output.textContent = JSON.stringify({
        calls: Array.from(calls, item => JSON.parse(item)),
        events: events.splice(0)
      });
      calls.clear();
    }
  }

  function confirmPanel(contextual: boolean) {
    const configuration = {
      title: contextual ? 'Contextual panel' : 'Static panel',
      content: 'Confirmation content',
      okText: 'Confirm panel',
      getContainer: false as const,
      transitionName: '',
      maskTransitionName: '',
      modalRender: renderer,
      afterClose: () => { confirmationsClosed++; }
    };
    if (contextual) {
      modal?.confirm(configuration);
    }
    else {
      Modal.confirm(configuration);
    }
  }
</script>

{#snippet editor()}<input data-panel-editor aria-label="Panel draft" defaultValue="" />{/snippet}
{#snippet replacement()}<button type="button" data-panel-replacement>Replacement</button>{/snippet}

<ConfigProvider theme={dialogPanelTheme}>
  {#if modal}
    <button type="button" onclick={() => confirmPanel(true)}>Open contextual panel</button>
    <button type="button" onclick={() => confirmPanel(false)}>Open static panel</button>
    <output data-confirmations-closed>{confirmationsClosed}</output>
    <ModalHolder {modal} />
  {:else}
    <section id="panel-render-fixture" data-panel-open={open}>
      <button id="open-rendered-panel" type="button" onclick={showPanel}>Open panel</button>
      <button id="revise-rendered-panel" type="button" onclick={() => { revision++; }}>Revise panel</button>
      <button id="replace-rendered-panel" type="button" onclick={replacePanel}>Replace panel</button>
      <button id="read-panel-trace" type="button" onclick={publish}>Read trace</button>
      <output bind:this={output} data-panel-trace hidden></output>
      {#if profile.kind === 'modal'}
        <Modal {...options} bind:open modalRender={renderer} onCancel={requestClose}
          afterClose={() => events.push('afterClose')}>
          {@render editor()}
        </Modal>
      {:else}
        <Drawer {...options} bind:open bind:panelRef drawerRender={renderer} onClose={requestClose}>
          {@render editor()}
        </Drawer>
        <output data-ref-present={panelRef !== undefined} hidden></output>
      {/if}
    </section>
  {/if}
</ConfigProvider>
