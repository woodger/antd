<script lang="ts">
  import { ConfigProvider, Image, ImagePreviewGroup } from '@woodger/antd';
  import type { ImagePreviewConfig } from '@woodger/antd';

  const params = new URLSearchParams(globalThis.location?.search);
  const group = params.get('kind') === 'group';
  const mode = params.get('mode');
  const getContainer = mode === 'selector' ? '[data-image-target]' : mode === 'local' ? lookup : undefined;
  const getPopupContainer = mode === 'provider' ? lookup : undefined;
  const photo = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22120%22 height=%2280%22%3E%3C/svg%3E';
  const classNames = { popup: { root: 'image-container-update-viewer' } };
  let open = $state(false);
  let image = $state('initial');
  const src = $derived(`${photo}#${image}`);
  const preview = $derived<ImagePreviewConfig>({
    open,
    getContainer,
    onOpenChange: next => { open = next; }
  });

  /** Finds the owner's current destination without tracking DOM changes. */
  function lookup(...args: unknown[]) {
    if (args.length !== 0) throw new Error('Unexpected image container arguments');
    return document.querySelector<HTMLElement>('[data-image-target]') ?? document.body;
  }
</script>

<section id="image-container-update-fixture">
  <div id="image-site-one" data-image-site data-image-target></div>
  <div id="image-site-two" data-image-site></div>
  <ConfigProvider theme={{ token: { motion: false } }} {getPopupContainer}>
    <button type="button" id="open-viewer" onclick={() => open = true}>Open viewer</button>
    <button type="button" id="same-image" onclick={() => image = 'same-target'}>Change photo</button>
    <button type="button" id="move-image" onclick={() => image = 'new-target'}>Move photo</button>
    {#if group}
      <ImagePreviewGroup items={[src]} {preview} {classNames} />
    {:else}
      <Image {src} alt="Preview sample" {preview} {classNames} />
    {/if}
  </ConfigProvider>
</section>
