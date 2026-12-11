<script lang="ts">
  import { ConfigProvider, Drawer, Modal } from '@woodger/antd';

  const params = new URLSearchParams(globalThis.location?.search);
  const kind = params.get('kind');
  const mode = params.get('mode');
  const getContainer = mode === 'selector' ? '[data-dialog-target]' : mode === 'local' ? lookup : undefined;
  const getPopupContainer = mode === 'provider' ? lookup : undefined;
  let open = $state(false);
  let title = $state('Initial panel');

  /** Reads a DOM marker that the owner can move without replacing the getter. */
  function lookup(...args: unknown[]) {
    const drawerProvider = kind === 'drawer' && mode === 'provider';
    if (args.length !== Number(drawerProvider) || (drawerProvider && args[0] !== document.body)) {
      throw new Error('Unexpected dialog container arguments');
    }
    return document.querySelector<HTMLElement>('[data-dialog-target]') ?? document.body;
  }
</script>

{#snippet content()}
  <input data-dialog-draft aria-label="Panel draft" value="Initial draft" />
  <button type="button" onclick={() => open = false}>Close panel</button>
{/snippet}

<section id="dialog-container-update-fixture">
  <div id="site-one" data-dialog-site data-dialog-target></div>
  <div id="site-two" data-dialog-site></div>
  <ConfigProvider theme={{ token: { motion: false } }} {getPopupContainer}>
    <button type="button" id="open-panel" onclick={() => open = true}>Open panel</button>
    <button type="button" id="same-title" onclick={() => title = 'Updated panel'}>Update title</button>
    <button type="button" id="move-title" onclick={() => title = 'Moved panel'}>Move title</button>
    {#if kind === 'drawer'}
      <Drawer bind:open {title} {getContainer} children={content} />
    {:else}
      <Modal bind:open {title} {getContainer} footer={null} children={content} />
    {/if}
  </ConfigProvider>
</section>
