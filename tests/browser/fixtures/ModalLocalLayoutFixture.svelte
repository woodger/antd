<script lang="ts">
  import { ConfigProvider, Modal } from '@woodger/antd';
  import {
    modalLocalLayoutCases, modalLocalLayoutHeight, modalLocalLayoutHost
  } from './modal-local-layout-cases';

  let { profile }: { profile: string } = $props();
  const sample = $derived(modalLocalLayoutCases.find(item => item.name === profile));
  let open = $state(false);
</script>

{#if sample}
  {#snippet modal()}
    <ConfigProvider theme={{ token: { motion: false } }}>
      <Modal bind:open title="Local Modal" width={sample.width}
        height={sample.autoHeight ? undefined : modalLocalLayoutHeight}
        centered={sample.centered} footer={null}
        getContainer={sample.portal ? '#local-modal-host' : false}
        classNames={sample.customMask ? { mask: 'local-modal-mask' } : undefined}>
        <input aria-label="Local draft" value="Original draft" />
      </Modal>
    </ConfigProvider>
  {/snippet}

  <button id="local-modal-opener" type="button" style:position="relative" style:z-index="1"
    onclick={() => open = true}>Open local Modal</button>
  <div style={sample.frameStyle}>
    <div id="local-modal-host" style={modalLocalLayoutHost + (sample.hostStyle ?? '')}>
      {#if !sample.portal}{@render modal()}{/if}
    </div>
  </div>
  {#if sample.portal}{@render modal()}{/if}
{/if}
