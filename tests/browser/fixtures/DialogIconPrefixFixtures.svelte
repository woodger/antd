<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Drawer, Modal, ModalHolder, createModal } from '@woodger/antd';
  import {
    dialogIconCases, dialogIconProfiles, dialogIconTheme, staticIconTheme, type DialogIconCase
  } from '../dialog-icon-prefix-driver';

  let { preload = false }: { preload?: boolean; } = $props();
  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = dialogIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? dialogIconProfiles[0];
  const modalPrefix = profile.id === 'canonical' ? undefined : profile.modal;
  const drawerPrefix = profile.id === 'canonical' ? undefined : profile.drawer;
  const theme = params?.has('zero-runtime') ? { ...dialogIconTheme, zeroRuntime: true } : dialogIconTheme;
  const closeOptions = { 'aria-label': 'Dismiss panel' };
  const modal = createModal();
  let global: ReturnType<typeof Modal.warning> | undefined;
  let open = $state<'drawer' | 'modal' | undefined>();
  let namespace = $state('glyph');
  let reset = $state(false);
  let actions = $state<DialogIconCase[]>([]);
  const activePrefix = $derived(reset ? 'anticon' : namespace);

  if (untrack(() => preload)) {
    modal.info({ title: 'Preloaded', content: 'On the server', closable: closeOptions });
  }

  /** Uses an explicit portal so the same test covers the Svelte native and React shells. */
  function portal() {
    return document.body;
  }

  /** Records each request so the observer can detect duplicated close actions. */
  function dismiss(kind: DialogIconCase) {
    actions = [...actions, kind];
    open = undefined;
  }

  /** Sets the separate global provider and refreshes the existing static confirmation. */
  function moveGlobalIcons() {
    ConfigProvider.config({ prefixCls: 'ant', iconPrefixCls: 'global-moved', theme: staticIconTheme });
    global?.update({ content: 'Body' });
  }

  /** Opens one surface at a time so every close action has a visible owner. */
  function show(kind: DialogIconCase) {
    actions = [];
    namespace = 'glyph';
    reset = false;
    if (kind === 'modal' || kind === 'drawer') {
      open = kind;
      return;
    }

    const options = { title: 'Confirmation', content: 'Body', closable: closeOptions,
      getContainer: portal,
      onCancel: () => dismiss(kind) };
    if (kind === 'static') {
      ConfigProvider.config({ prefixCls: 'ant', iconPrefixCls: 'global-glyph', theme: staticIconTheme });
      global = Modal.warning(options);
    }
    else {
      modal[kind](modalPrefix === undefined ? options : { ...options, prefixCls: modalPrefix });
    }
  }
</script>

<main id="dialog-icon-prefix-fixture" data-dialog-icons={activePrefix}>
  <input id="dialog-icon-namespace" aria-label="Dialog icon prefix" bind:value={namespace} />
  <button type="button" id="dialog-use-default-icons" onclick={() => { reset = true; }}>
    Use default namespace
  </button>
  <button type="button" id="dialog-move-global-icons" onclick={moveGlobalIcons}>Move global namespace</button>
  {#each dialogIconCases as kind (kind)}
    <button type="button" onclick={() => show(kind)}>Open {kind}</button>
  {/each}
  <output id="dialog-icon-actions">{actions.join(',')}</output>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'dialog-icon-nonce' }}>
    <ConfigProvider iconPrefixCls={reset ? 'anticon' : ''}>
      <Drawer prefixCls={drawerPrefix} title="Drawer" open={open === 'drawer' || preload}
        getContainer={portal} closable={{ ...closeOptions, placement: 'end' }}
        onClose={() => dismiss('drawer')} />
      <Modal prefixCls={modalPrefix} title="Modal" open={open === 'modal' || preload}
        getContainer={portal} footer={null} closable={closeOptions} onCancel={() => dismiss('modal')} />
      <ModalHolder {modal} />
    </ConfigProvider>
  </ConfigProvider>
</main>
