<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    Carousel, type CarouselDotsRenderer, type CarouselPagingRenderer, type CarouselRef
  } from '@woodger/antd';
  import { carouselDotSlides } from '../carousel/carousel-dots-renderer-driver';

  let showAll = $state(false);
  let pauseOnDotsHover = $state(true);
  let ref = $state<CarouselRef>();
  let playing = $state('none');
  let authoredEvents = $state(0);
  let submissions = $state(0);
  let events = $state<string[]>([]);

  const customPaging: CarouselPagingRenderer = {
    /** Supplies a button with an authored handler that Slick must replace. */
    render(index) {
      return {
        children: ['Group ', index + 1],
        style: { outlineOffset: showAll ? 4 : 2 },
        attributes: {
          'data-page': index,
          type: 'submit',
          class: 'authored-pager',
          onclick: () => { authoredEvents++; }
        }
      };
    }
  };

  const appendDots: CarouselDotsRenderer = {
    /** Shows the end groups in reverse order, then inserts the middle group on demand. */
    render(dots) {
      const items = [...dots].reverse();
      return {
        tag: 'ol',
        items: showAll ? items : items.filter(dot => dot.index !== 1),
        children: dotChildren,
        style: { display: 'flex', marginBlockEnd: 6 },
        attributes: {
          id: 'rendered-carousel-dots',
          class: 'authored-list',
          'aria-label': 'Slide groups',
          onmouseenter: () => { authoredEvents++; },
          onmouseover: () => { authoredEvents++; },
          onmouseleave: () => { authoredEvents++; }
        }
      };
    }
  };
</script>

{#snippet dotChildren(dots: Snippet)}
  <li style="display:none" data-list-heading>Available groups</li>
  {@render dots()}
{/snippet}

<section id="carousel-dots-renderer">
  <button type="button" onclick={() => { showAll = true; }}>Show all groups</button>
  <button type="button" onclick={() => { pauseOnDotsHover = false; }}>Disable hover pause</button>
  <button type="button" onclick={() => { playing = ref?.innerSlider?.state.autoplaying ?? 'none'; }}>
    Read playback
  </button>
  <output data-playing>{playing}</output>
  <output data-authored>{authoredEvents}</output>
  <output data-submissions>{submissions}</output>
  <output data-events>{JSON.stringify(events)}</output>
  <form style="width:420px" onsubmit={event => {
    event.preventDefault();
    submissions++;
  }}>
    <Carousel children={carouselDotSlides} bind:ref infinite={false} slidesToShow={2}
      slidesToScroll={2} speed={0} dots={{ class: 'dots-skin' }} autoplay autoplaySpeed={60_000}
      pauseOnHover={false} {pauseOnDotsHover} {appendDots} {customPaging}
      beforeChange={(previous, next) => events.push(`before:${previous}:${next}`)}
      afterChange={index => events.push(`after:${index}`)} />
  </form>
</section>
