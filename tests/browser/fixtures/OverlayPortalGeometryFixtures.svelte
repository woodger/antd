<script lang="ts">
  import { ConfigProvider, Popconfirm, Popover, Tooltip, TypographyText, enUS } from '@woodger/antd';
  import type { TooltipAlignConfig } from '@woodger/antd';
  import {
    overlayPortalCases, overlayPortalFrame, overlayPortalPopup, overlayPortalSpace,
    overlayPortalTrigger, typographyPortalCases, typographyPortalText, typographyPortalTrigger
  } from './overlay-portal-geometry-cases';

  const params = new URLSearchParams(typeof window === 'undefined' ? '' : location.search);
  const owner = params.get('owner');
  const typography = owner === 'typography';
  const cases = typography ? typographyPortalCases : overlayPortalCases;
  const sample = cases.find(entry => entry.name === params.get('sample'));
  const native = params.has('native');
  const theme = native ? undefined : { token: { motion: params.has('motion') } };
  let target = $state<HTMLDivElement>();
  let open = $state(false);
  let lastAlign = $state.raw<TooltipAlignConfig>();
  let callbacks = $state(0);
  let previousPaint = $state<HTMLOutputElement>();

  /** Resolves the configured portal without moving the trigger out of its layout. */
  function getContainer() {
    return sample?.body ? document.body : target ?? document.body;
  }

  /** Records the public alignment payload and its lifecycle for the browser comparison. */
  function onPopupAlign(popup: HTMLElement, align: TooltipAlignConfig) {
    if (!popup.matches(':popover-open')) return;
    if (previousPaint?.hasAttribute('data-capture')) {
      const { x, y, width, height } = popup.getBoundingClientRect();
      previousPaint.value = JSON.stringify({ x, y, width, height });
      previousPaint.removeAttribute('data-capture');
    }
    lastAlign = align;
    callbacks += 1;
  }

  const options = $derived({
    open,
    trigger: 'click' as const,
    placement: native ? 'bottom' as const : sample?.placement ?? 'bottom',
    align: sample?.align,
    alignPoint: sample?.point,
    getPopupContainer: sample?.provider ? undefined : getContainer,
    styles: { root: overlayPortalPopup + (sample?.popupStyle ?? '') },
    classNames: { root: 'geometry-overlay motion-audit-popup' },
    onPopupAlign: native || typography ? undefined : onPopupAlign,
    onOpenChange: (next: boolean) => { open = next; }
  });
</script>

{#snippet trigger()}
  <button type="button" id="geometry-anchor" style={overlayPortalTrigger}>Open overlay</button>
{/snippet}

{#snippet draft()}
  <input aria-label="Overlay draft" value="Initial draft" />
{/snippet}

{#snippet content()}
  <div style={`position:absolute;${sample?.anchor}`}>
    {#if owner === 'tooltip'}
      <Tooltip {...options} title={draft}>{@render trigger()}</Tooltip>
    {:else if owner === 'popover'}
      <Popover {...options} title="Overlay panel" content={draft}>{@render trigger()}</Popover>
    {:else if typography}
      <TypographyText id="geometry-anchor" style={typographyPortalTrigger}
        ellipsis={{ tooltip: { ...options, title: draft } }} children={typographyPortalText} />
    {:else}
      <Popconfirm {...options} title="Overlay panel" description={draft}>{@render trigger()}</Popconfirm>
    {/if}
  </div>
{/snippet}

{#if sample}
  <ConfigProvider {theme} locale={enUS} getPopupContainer={sample.provider ? getContainer : undefined}>
    <section id="overlay-portal-geometry-fixture" style="height:1550px;">
      <output aria-label="Overlay alignment">{JSON.stringify(lastAlign)}</output>
      <output aria-label="Overlay alignment calls">{callbacks}</output>
      <output bind:this={previousPaint} aria-label="Overlay box before alignment"></output>
      <div id="geometry-frame" style={overlayPortalFrame + sample.frame}>
        <div style={overlayPortalSpace}>
          <div bind:this={target} id="geometry-portal" style={sample.wrapper ?? 'position:absolute;inset:0;'}>
            {@render content()}
          </div>
        </div>
      </div>
    </section>
  </ConfigProvider>
{/if}
