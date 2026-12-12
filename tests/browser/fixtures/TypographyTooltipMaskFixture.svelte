<script lang="ts">
  import { ConfigProvider, TypographyText, type TooltipProps } from '@woodger/antd';
  import type { TypographyTooltipMaskProfile } from '../typography/typography-tooltip-mask-driver';

  let { profile }: { profile: TypographyTooltipMaskProfile } = $props();
  let events = $state<boolean[]>([]);

  /** Gives the delegated Tooltip an explicit portal when the profile requests one. */
  function getPopupContainer(anchor: HTMLElement) {
    const document = anchor.ownerDocument;
    return document.getElementById('ellipsis-mask-portal') ?? document.body;
  }

  /** Publishes the requested visibility without controlling the tooltip. */
  function recordVisibility(open: boolean) {
    events.push(open);
  }

  const tooltip = $derived<Omit<TooltipProps, 'children'>>({
    title: 'Ellipsis hint',
    trigger: profile.localTrigger ? profile.trigger : undefined,
    mask: profile.mask ?? true,
    maskClosable: !profile.locked,
    getPopupContainer: profile.portal ? getPopupContainer : undefined,
    onOpenChange: recordVisibility
  });
  const defaults = $derived(profile.localTrigger ? undefined : {
    trigger: profile.trigger, unique: profile.shared, mouseEnterDelay: 0, mouseLeaveDelay: 0
  });
</script>

<ConfigProvider theme={{ token: { motion: false } }} tooltip={defaults}>
  <TypographyText id="ellipsis-mask-anchor" tabindex={0} style="
    display:inline-block;
    width:95px
  "
    ellipsis={{ tooltip }}
  >The quick brown fox jumped over a lazy dog that was ready for bed</TypographyText>
</ConfigProvider>
<button id="ellipsis-mask-outside" type="button">Outside</button>
<output id="ellipsis-mask-events">{JSON.stringify(events)}</output>
<div id="ellipsis-mask-portal"></div>
