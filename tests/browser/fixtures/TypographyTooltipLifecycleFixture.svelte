<script lang="ts">
  import { ConfigProvider, TypographyParagraph, TypographyText } from '@woodger/antd';
  import type { TypographyEllipsisConfig } from '@woodger/antd';
  import {
    lifecycleExpansion, lifecycleText, lifecycleTooltipVisibility, type LifecycleEvent,
    type LifecycleProfile
  } from '../typography/typography-tooltip-lifecycle-driver';

  let { profile }: { profile: LifecycleProfile } = $props();
  let changed = $state(false);
  let events = $state<LifecycleEvent[]>([]);
  const recordCompletion = $derived(profile.startsWith('release-'));
  const expandable = $derived(lifecycleExpansion(profile));
  const ellipsis = $derived<TypographyEllipsisConfig | false>(profile === 'ellipsis-off' && changed ? false : {
    ...(expandable ? { expandable, expanded: changed, symbol: 'More' } : {}),
    tooltip: {
      title: profile === 'title-off' && changed ? null : popupTitle,
      ...lifecycleTooltipVisibility(profile, changed),
      onOpenChange: next => events.push([next]),
      afterOpenChange: recordCompletion ? next => events.push(['settled', next]) : undefined
    }
  });
</script>

{#snippet popupTitle()}
  <input id="tooltip-draft" aria-label="Popup draft" value="Initial popup draft" />
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <button id="lifecycle-toggle" type="button" onclick={() => changed = !changed}>Change ellipsis</button>
  {#if profile === 'ellipsis-off'}
    <TypographyText id="lifecycle-text" tabindex={0} style={{
      display: 'inline-block',
      width: 190
    }} {ellipsis} children={lifecycleText} />
  {:else}
    <TypographyParagraph id="lifecycle-text" tabindex={0}
      style={{ width: profile === 'fits' && !changed ? 850 : 190 }} {ellipsis} children={lifecycleText} />
  {/if}
</ConfigProvider>
<output id="tooltip-lifecycle-events" hidden>{JSON.stringify(events)}</output>
