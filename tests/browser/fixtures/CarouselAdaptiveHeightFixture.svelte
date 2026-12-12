<script lang="ts">
  import { Carousel, type CarouselRef } from '@woodger/antd';
  import { untrack } from 'svelte';
  import {
    carouselHeightEdits, carouselHeightSpeed, initialCarouselHeights, type CarouselHeightProfile
  } from '../carousel/carousel-adaptive-height-driver';

  let { mode }: { mode: CarouselHeightProfile } = $props();
  let heights = $state(untrack(() => initialCarouselHeights(mode)));
  let carousel = $state<CarouselRef>();
  let events = $state<(string | number)[][]>([]);
  const speed = $derived(carouselHeightSpeed(mode));

  function showSecond() {
    events = [];
    carousel?.goTo(1, speed === 0);
  }
</script>

{#snippet pane(index: number)}
  <div style:height={heights[index] + 'px'}>
    <input aria-label={'Slide draft ' + index} />
  </div>
{/snippet}

{#snippet first()}{@render pane(0)}{/snippet}
{#snippet second()}{@render pane(1)}{/snippet}
{#snippet last()}{@render pane(2)}{/snippet}

<div id="adaptive-carousel" style:width="580px">
  <Carousel adaptiveHeight={mode !== 'fixed'} infinite={mode === 'loop'}
    vertical={mode === 'vertical'} effect={mode === 'fade' ? 'fade' : 'scrollx'}
    dots={false} {speed} useCSS={speed > 0} bind:ref={carousel}
    beforeChange={(from, to) => events.push(['before', from, to])}
    afterChange={index => events.push(['after', index])}
    children={[first, second, last]} />
  <div hidden>
    {#each Object.entries(carouselHeightEdits) as [action, { index, height }] (action)}
      <button id={action} type="button" onclick={() => { heights[index] = height; }}>{action}</button>
    {/each}
    <button id="go-second" type="button" onclick={showSecond}>Go second</button>
    <button id="go-first" type="button" onclick={() => carousel?.goTo(0, true)}>Go first</button>
    <output id="height-events">{JSON.stringify(events)}</output>
  </div>
</div>
