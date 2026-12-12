<script lang="ts">
  import {
    ConfigProvider, TypographyParagraph, TypographyText, type TooltipProps
  } from '@woodger/antd';
  import {
    focusText, typographyTooltipFocusProfiles,
    type TypographyTooltipFocusCase, type TypographyTooltipFocusProfile
  } from '../typography/typography-tooltip-focus-driver';

  let { name }: { name: TypographyTooltipFocusCase } = $props();
  const profile: TypographyTooltipFocusProfile = $derived(typographyTooltipFocusProfiles[name]);
  const trigger: TooltipProps['trigger'] = $derived(profile.trigger === 'mixed'
    ? ['hover', 'focus'] : 'focus');
  let events = $state<[string, boolean][]>([]);
  const tooltip = $derived<Omit<TooltipProps, 'children'>>({
    title: popup,
    trigger: profile.inherited ? undefined : trigger,
    getPopupContainer: profile.portal ? getPopupContainer : undefined,
    mouseEnterDelay: 0,
    mouseLeaveDelay: 0,
    onOpenChange: open => events.push(['request', open]),
    afterOpenChange: open => events.push(['after', open])
  });

  /** Uses an explicit host only in the portaled profile. */
  function getPopupContainer(anchor: HTMLElement) {
    const document = anchor.ownerDocument;
    return document.getElementById('ellipsis-focus-host') ?? document.body;
  }
</script>

{#snippet popup()}
  <button id="ellipsis-focus-content" type="button">Tooltip content</button>
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}
  tooltip={profile.inherited ? { trigger } : undefined}
>
  {#if profile.css}
    <TypographyText id="ellipsis-focus-text" tabindex={0}
      style="
        display:inline-block;
        width:88px;
        margin:150px 80px
      "
      ellipsis={{ tooltip }} children={focusText} />
  {:else}
    <TypographyParagraph id="ellipsis-focus-text" tabindex={0}
      style="
        width:88px;
        margin:150px 80px
      "
      ellipsis={{ suffix: '…', tooltip }} children={focusText} />
  {/if}
</ConfigProvider>
<button id="ellipsis-focus-outside" type="button">Outside</button>
<output id="ellipsis-focus-events" hidden>{JSON.stringify(events)}</output>
<div id="ellipsis-focus-host"></div>
