<script lang="ts">
  import {
    ConfigProvider, Popconfirm, Popover, Tooltip, TypographyText, TooltipUniqueProvider,
    type TooltipTrigger
  } from '@woodger/antd';
  import type { OverlayFocusDismissalProfile } from '../popup/overlay-focus-dismissal-driver';

  let { profile }: { profile: OverlayFocusDismissalProfile } = $props();
  let requests = $state<boolean[]>([]);
  let hideAction = $state<readonly TooltipTrigger[]>();
  const defaults = { trigger: 'focus' } as const;

  /** Observes requests without controlling the panel. */
  function recordVisibility(open: boolean) {
    requests.push(open);
  }

  /** Keeps the current focus through a real mouse press on a separate control. */
  function preserveFocus(event: MouseEvent) {
    event.preventDefault();
  }

  /** Switches the close action while retaining focus and the open state. */
  function enableClickDismissal() {
    hideAction = ['click'];
  }

  /** Uses the named host only in the portaled profile. */
  function getPopupContainer(anchor: HTMLElement) {
    const document = anchor.ownerDocument;
    return document.getElementById('focus-dismissal-host') ?? document.body;
  }

  const options = $derived({
    title: 'Focus dismissal panel',
    trigger: profile.inherit ? undefined : profile.trigger ?? 'focus' as const,
    getPopupContainer: profile.portal ? getPopupContainer : undefined,
    unique: Boolean(profile.shared),
    rootClassName: 'focus-dismissal-panel',
    onOpenChange: recordVisibility,
    hideAction
  });
</script>

{#snippet triggerButton()}
  <button id="focus-dismissal-anchor" type="button">Focused trigger</button>
{/snippet}

<div style:margin="140px 120px">
  <ConfigProvider theme={{ token: { motion: false } }}
    tooltip={profile.inherit && profile.family === 'tooltip' ? defaults : undefined}
    popover={profile.inherit && profile.family === 'popover' ? defaults : undefined}
    popconfirm={profile.inherit && profile.family === 'popconfirm' ? defaults : undefined}>
    <TooltipUniqueProvider>
      {#if profile.family === 'tooltip'}
        <Tooltip {...options} children={triggerButton} />
      {:else if profile.family === 'popover'}
        <Popover {...options} content="Popover body" children={triggerButton} />
      {:else if profile.family === 'popconfirm'}
        <Popconfirm {...options} children={triggerButton} />
      {:else}
        <TypographyText id="focus-dismissal-anchor" tabindex={0} ellipsis={{ tooltip: options }}
          style="display: inline-block;
            width: 95px;"
        >The quick brown fox jumped over a lazy dog that was ready for bed</TypographyText>
      {/if}
    </TooltipUniqueProvider>
  </ConfigProvider>
</div>
<button id="focus-dismissal-outside" type="button" onmousedown={preserveFocus}>Outside</button>
<button id="focus-dismissal-change" type="button" onclick={enableClickDismissal}>
  Enable click to close
</button>
<output id="focus-dismissal-events">{JSON.stringify(requests)}</output>
{#if profile.portal}<div id="focus-dismissal-host"></div>{/if}
