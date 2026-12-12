<script lang="ts">
  // Lets the owner update Listy by key during the request event or when its target first mounts.
  import { untrack } from 'svelte';
  import { ConfigProvider, Listy, type ListyRef } from '@woodger/antd';
  import {
    type ListyPendingProfile,
    listyPendingRows,
    listyPendingOffset,
    listyPendingStart,
    listyPendingHeight,
    listyPendingHeaderHeights,
    listyPendingStyles,
    listyPendingTheme
  } from '../listy/listy-pending-scroll-driver';

  let { profile }: { profile: ListyPendingProfile } = $props();
  let items = $state.raw(untrack(() => listyPendingRows(profile)));
  let ref = $state<ListyRef>();
  let reorderPending = false;

  /** Moves the target after mounting it in the virtual window. */
  function mountedRow(element: HTMLElement) {
    if (reorderPending && element.dataset.probeRow === profile.key) {
      reorderPending = false;
      items = listyPendingRows(profile, true);
    }
  }

  /** Issues the key request before applying the matching owner update. */
  function requestPosition() {
    if (!ref) {
      return;
    }
    if (profile.id === 'reorder') {
      reorderPending = true;
    }
    else if (profile.id === 'latest') {
      ref.scrollTo({ key: 'row-62', align: 'bottom' });
    }

    const alignment = { align: 'top' as const, offset: listyPendingOffset };
    const request = profile.header
      ? { groupKey: profile.key, ...alignment } : { key: profile.key, ...alignment };
    ref.scrollTo(request);
    if (profile.id !== 'reorder' && profile.id !== 'latest') {
      items = listyPendingRows(profile, true);
    }
  }
</script>

{#snippet title(key: string)}
  <div data-probe-group={key} style:height={`${listyPendingHeaderHeights[key]}px`}>Group {key}</div>
{/snippet}

<ConfigProvider theme={listyPendingTheme}>
  <Listy rootClassName="listy-pending-scroll" {items} rowKey="key" height={listyPendingHeight} virtual
    sticky={profile.grouped} group={profile.grouped ? { key: item => item.group, title } : undefined}
    styles={listyPendingStyles} bind:ref>
    {#snippet itemRender(item)}
      <div data-probe-row={item.key} {@attach mountedRow}>{item.key}</div>
    {/snippet}
  </Listy>
</ConfigProvider>
<button type="button" onclick={() => ref?.scrollTo({ groupKey: 'A', align: 'top' })}>
  Measure group A
</button>
<button type="button" onclick={() => ref?.scrollTo({ groupKey: 'B', align: 'top' })}>
  Measure group B
</button>
<button type="button" onclick={() => ref?.scrollTo({ groupKey: 'C', align: 'top' })}>
  Measure group C
</button>
<button type="button" onclick={() => ref?.scrollTo(listyPendingStart)}>Set initial position</button>
<button type="button" onclick={requestPosition}>Request Listy position</button>
