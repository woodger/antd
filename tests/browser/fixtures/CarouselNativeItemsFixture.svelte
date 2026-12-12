<script lang="ts">
  import type { Snippet } from 'svelte';
  import { createAttachmentKey } from 'svelte/attachments';
  import { Carousel, type CarouselItemRootProps, type CarouselRef, type CarouselSlideItem } from '@woodger/antd';
  import {
    carouselItemBreakpoint, carouselItemWidths
  } from '../carousel/carousel-native-items-driver';

  let ref = $state<CarouselRef>();
  let changed = $state(false);
  let events = $state<string[]>([]);
  let attached = 0;
  let reportedAttachments = $state(0);
  const fieldAttachment = createAttachmentKey();
  const responsive = [{ breakpoint: carouselItemBreakpoint, settings: 'unslick' as const }];
  const style = { paddingInlineStart: 5 };

  /** Counts each independent clone and its cleanup when leaving Slick. */
  function trackField() {
    attached++;
    return () => { attached--; };
  }

  const items = $derived<readonly CarouselSlideItem[]>([
    {
      tag: 'a', width: carouselItemWidths[0], class: 'authored-link', style, children: 'Slide link',
      attributes: { 'data-authored-item': 'link', href: '#native-slide-link', tabindex: 2,
        onclick(event) {
          event.preventDefault();
          events.push('link');
        } }
    },
    {
      tag: 'input', width: carouselItemWidths[1], class: 'authored-field', style,
      attributes: { 'data-authored-item': 'field', 'aria-label': 'Slide field', type: 'text',
        defaultValue: changed ? 'New field' : 'Field seed', tabindex: 3, [fieldAttachment]: trackField }
    },
    {
      root: customRoot, width: carouselItemWidths[2], class: 'authored-custom', style,
      children: 'Custom action'
    },
    {
      tag: 'svg', width: carouselItemWidths[3], class: 'authored-glyph', style, children: glyph,
      attributes: { 'data-authored-item': 'glyph', viewBox: '0 0 10 10', 'aria-label': 'Slide glyph' }
    },
    {
      tag: 'textarea', width: carouselItemWidths[4], class: 'authored-note', style,
      attributes: { 'data-authored-item': 'note', 'aria-label': 'Slide note', tabindex: 5,
        defaultValue: changed ? '\nNew note' : '\nNote seed' }
    },
    {
      tag: 'select', width: carouselItemWidths[5], class: 'authored-choice', style, children: options,
      attributes: { 'data-authored-item': 'choice', 'aria-label': 'Slide choice', tabindex: 6,
        defaultValue: 'second' }
    }
  ]);
</script>

{#snippet customRoot(props: CarouselItemRootProps, children: Snippet)}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (The authored tab order returns in responsive unslick.) -->
  <section data-authored-item="custom" {...props} tabindex={props.tabindex ?? 4}>
    <button type="button" onclick={() => { events.push('custom'); }}>{@render children()}</button>
  </section>
{/snippet}

{#snippet glyph()}
  <path d="M0 0L8 8"></path>
{/snippet}

{#snippet options()}
  <option value="first">First choice</option>
  <option value="second">Second choice</option>
{/snippet}

<section id="carousel-native-items">
  {#each [0, 1, 2] as index (index)}
    <button type="button" onclick={() => ref?.goTo(index)}>Visit group {index + 1}</button>
  {/each}
  <button type="button" onclick={() => { changed = true; }}>Update defaults</button>
  <button type="button" onclick={() => { reportedAttachments = attached; }}>Read field attachments</button>
  <output data-item-events>{JSON.stringify(events)}</output>
  <output data-item-attachments>{reportedAttachments}</output>
  <div style="width:400px">
    <Carousel {items} {responsive} bind:ref slidesPerRow={2} speed={0} dots={false}
      beforeChange={(previous, next) => events.push(`before:${previous}:${next}`)}
      afterChange={index => events.push(`after:${index}`)} />
  </div>
</section>
