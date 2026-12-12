<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ConfigProvider, Upload, enUS, type UploadFileStatus } from '@woodger/antd';

  const profile = new URLSearchParams(location.search).get('profile');
  let status = $state<UploadFileStatus>('error');
  let response = $state('Upload refused');
  let mounted = $state(true);
  let portal = $state<HTMLDivElement>();
  const theme = { token: { motion: false } };
  const fileList = $derived([{ uid: 'error', name: 'report.txt', status, response }]);

  /** Counts uses of the provider fallback separately from the row-local container. */
  function getGlobalPopupContainer() {
    if (!portal) return document.body;

    portal.dataset.calls = String(Number(portal.dataset.calls) + 1);
    return portal;
  }
</script>

{#snippet wrapItem(origin: Snippet)}
  <div data-error-wrapper>{@render origin()}</div>
{/snippet}

<section id="upload-error-portal-fixture">
  <div id="global-error-portal" bind:this={portal} data-calls="0"></div>
  <button type="button" onclick={() => { response = 'Upload limit reached'; }}>Update error</button>
  <button type="button" onclick={() => { status = 'done'; }}>Mark ready</button>
  <button type="button" onclick={() => { status = 'error'; }}>Restore error</button>
  <button type="button" onclick={() => { mounted = false; }}>Unmount upload</button>
  <div style="
    margin:144px 0 0 48px;
    width:320px
  ">
    {#if mounted}
      <ConfigProvider locale={enUS} {theme}
        getPopupContainer={profile === 'default' ? undefined : getGlobalPopupContainer}>
        <Upload {fileList} listType={profile === 'provider' ? 'picture-card' : 'text'}
          itemRender={profile === 'item-render' ? wrapItem : undefined}>
          <button type="button">Upload</button>
        </Upload>
      </ConfigProvider>
    {/if}
  </div>
</section>
