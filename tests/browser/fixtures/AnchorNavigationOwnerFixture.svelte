<script lang="ts">
  import { flushSync } from 'svelte';
  import { Anchor, type AnchorProps } from '@woodger/antd';
  import { anchorNavigationItems, anchorNavigationSections } from '../anchor/anchor-navigation-owner-driver';

  type AnchorEvent = ['click' | 'change', number, string];

  const query = new URLSearchParams(globalThis.location?.search);
  const update = query.get('update');
  let mounted = $state(true);
  let revision = $state(0);
  let events = $state<AnchorEvent[]>([]);
  let scroller = $state<HTMLElement>();
  const items = $derived(anchorNavigationItems(update, revision));

  /** Commits the owner update before the active Anchor handler returns. */
  function updateOwner() {
    flushSync(() => {
      revision += 1;
      if (update === 'remove') mounted = false;
    });
  }

  /** Retains the render revision for the visible link's callbacks. */
  function listeners(rendered: number) {
    const click: NonNullable<AnchorProps['onClick']> = (event, { href }) => {
      events.push(['click', rendered, href]);
      if (rendered === 0 && update !== 'change') {
        if (update === 'cancel') event.preventDefault();
        updateOwner();
      }
    };
    const change: NonNullable<AnchorProps['onChange']> = href => {
      if (href) events.push(['change', rendered, href]);
      if (rendered === 0 && update === 'change' && href === items[0].href) updateOwner();
    };
    return { click, change };
  }
</script>

<section id="anchor-navigation-owner-fixture">
  {#if mounted && scroller}
    {@const callbacks = listeners(revision)}
    {@const scrollContainer = scroller}
    <Anchor affix={false} {items} getContainer={() => scrollContainer}
      onClick={callbacks.click} onChange={callbacks.change} />
  {/if}
  <div id="anchor-navigation-scroll" bind:this={scroller}
    style="
      height:120px;
      overflow:auto
    ">
    <div style="
      height:1000px;
      position:relative
    ">
      {#each anchorNavigationSections as { id, top } (id)}<div {id}
        style={`position:absolute; top:${top}px; height:24px`}>{id}</div>{/each}
    </div>
  </div>
  <output id="anchor-navigation-events">{JSON.stringify(events)}</output>
</section>
