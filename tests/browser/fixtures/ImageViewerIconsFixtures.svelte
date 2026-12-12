<script lang="ts">
  import { ConfigProvider, Image, ImagePreviewGroup } from '@woodger/antd';
  import {
    imageViewerIconItems, imageViewerIconProfiles, imageViewerIconTheme
  } from '../image/image-viewer-icons-driver';

  const params = typeof location === 'undefined' ? undefined : new URLSearchParams(location.search);
  const profile = imageViewerIconProfiles.find(entry => entry.id === params?.get('profile'))
    ?? imageViewerIconProfiles[0];
  const theme = params?.has('zero-runtime')
    ? { ...imageViewerIconTheme, zeroRuntime: true } : imageViewerIconTheme;
  let namespace = $state('glyph');
  let groupOpen = $state(false);
  let singleOpen = $state(false);
  let events = $state<[number, number][]>([]);

  /** Records the logical navigation order for both directions. */
  function change(current: number, previous: number) {
    events = [...events, [current, previous]];
  }
</script>

{#snippet authoredClose()}<span data-image-authored-close>×</span>{/snippet}

<main id="image-viewer-icons-fixture" data-image-icons={namespace}>
  <input id="image-viewer-icon-namespace" aria-label="Image icon namespace" bind:value={namespace} />
  <button type="button" id="image-viewer-open-group" onclick={() => { groupOpen = true; }}>
    Open group
  </button>
  <button type="button" id="image-viewer-open-single" onclick={() => { singleOpen = true; }}>
    Open single image
  </button>
  <output id="image-viewer-icon-events">{JSON.stringify(events)}</output>
  <ConfigProvider prefixCls={profile.root} direction={profile.direction} iconPrefixCls={namespace}
    {theme} csp={{ nonce: 'image-icon-nonce' }}>
    <ImagePreviewGroup items={imageViewerIconItems} preview={{
      open: groupOpen,
      onOpenChange: open => { groupOpen = open; },
      onChange: change
    }} />
    <ConfigProvider iconPrefixCls="anticon">
      <Image {...imageViewerIconItems[0]} preview={{
        open: singleOpen,
        onOpenChange: open => { singleOpen = open; },
        closeIcon: authoredClose
      }} />
    </ConfigProvider>
  </ConfigProvider>
</main>
