<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, TypographyText } from '@woodger/antd';
  import type { TypographyEllipsisConfig } from '@woodger/antd';
  import { lifecycleText } from '../typography/typography-tooltip-lifecycle-driver';

  type TooltipEvent = ['open', boolean] | ['trigger', string];

  const query = new URLSearchParams(globalThis.location?.search);
  const update = query.get('update');
  const trigger = query.get('trigger') === 'contextMenu' ? 'contextMenu' : 'click';
  const theme = { token: { motion: false } };
  const style = { display: 'inline-block', width: 120 };
  let updated = $state(false);
  let open = $state(false);
  let events = $state<TooltipEvent[]>([]);
  const ellipsis = $derived<TypographyEllipsisConfig | false>(
    update === 'disable' && updated ? false : {
      tooltip: {
        title: 'Overflow detail', trigger, open, onOpenChange: requestOpen,
        onClick: notifyTrigger, onContextMenu: notifyTrigger
      }
    }
  );

  /** Applies the owner's change while the tooltip is still processing the trigger event. */
  function requestOpen(next: boolean) {
    events.push(['open', next]);
    flushSync(() => {
      updated = true;
      open = next;
    });
  }

  /** Captures the delivery of the authored callback from the same trigger event. */
  function notifyTrigger(event: MouseEvent) {
    events.push(['trigger', event.type]);
  }
</script>

<section id="typography-tooltip-owner-fixture">
  <ConfigProvider {theme}>
    {#if update !== 'remove' || !updated}
      <TypographyText id="owner-text" {style} {ellipsis} children={lifecycleText} />
    {/if}
  </ConfigProvider>
  <output id="owner-events">{JSON.stringify(events)}</output>
</section>
