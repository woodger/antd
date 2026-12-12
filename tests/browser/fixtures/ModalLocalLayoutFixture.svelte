<script lang="ts">
  import { ConfigProvider, Modal } from '@woodger/antd';
  import { modalAncestorClipCases } from './modal-ancestor-clip-cases';
  import { modalLocalScrollCases } from './modal-local-scroll-cases';
  import {
    modalLocalLayoutCases, modalLocalLayoutHeight, modalLocalLayoutHost
  } from './modal-local-layout-cases';

  let { profile, motion = false }: { profile: string; motion?: boolean; } = $props();
  const interactiveMask = $derived(profile === 'scroll-mask');
  const intrinsicWidth = $derived(profile === 'scroll-fit-content' ? 'fit-content'
    : profile === 'scroll-max-content' ? 'max-content' : undefined);
  const scrollProfile = $derived(interactiveMask || intrinsicWidth ? 'scroll-centered' : profile);
  const sample = $derived(modalLocalLayoutCases.find(item => item.name === profile)
    ?? modalAncestorClipCases.find(item => item.name === profile)
    ?? modalLocalScrollCases.find(item => item.name === scrollProfile));
  let open = $state(false);
  let maskPresses = $state(0);
</script>

{#if sample}
  {#snippet modal()}
    <ConfigProvider theme={{ token: { motion } }}>
      <Modal bind:open title="Local Modal" width={intrinsicWidth ?? sample.width}
        height={sample.autoHeight ? undefined : sample.panelHeight ?? modalLocalLayoutHeight}
        centered={sample.centered} footer={null}
        getContainer={sample.portal ? '#local-modal-host' : false}
        classNames={sample.customMask ? { mask: 'local-modal-mask' } : undefined}
        maskProps={interactiveMask ? {
          style: { pointerEvents: 'auto' },
          onpointerdown: event => {
            event.preventDefault();
            maskPresses++;
          }
        } : undefined}>
        <input aria-label="Local draft" value="Original draft" />
        {#if sample.scrollBody !== undefined}
          <div aria-hidden="true" style:height={`${sample.scrollBody}px`}></div>
          <button type="button">Last local control</button>
        {/if}
      </Modal>
    </ConfigProvider>
  {/snippet}

  <button id="local-modal-opener" type="button" style:position="relative" style:z-index="1"
    onclick={() => open = true}>Open local Modal</button>
  {#if sample.svgClip}{@html sample.svgClip}{/if}
  <div id="local-modal-frame" style={sample.frameStyle}>
    <div id="local-modal-host" style={modalLocalLayoutHost + (sample.hostStyle ?? '')}
      data-mask-presses={interactiveMask ? maskPresses : undefined}>
      {#if !sample.portal}{@render modal()}{/if}
    </div>
  </div>
  {#if sample.portal}{@render modal()}{/if}
{/if}
