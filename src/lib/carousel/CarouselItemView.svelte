<script lang="ts">
  // Applies Slick's layout to one authored child without adding a DOM wrapper.
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import CarouselContent from './CarouselContent.svelte';
  import { isCarouselVoidElement } from './carousel.dom';
  import type { CarouselContent as Content, CarouselSlideItem } from './carousel.types';

  let { item, slidesPerRow }: { item: CarouselSlideItem; slidesPerRow?: number; } = $props();
  const groupedTabindex = $derived(slidesPerRow === undefined ? undefined : -1);
  const style = $derived.by(() => {
    if (slidesPerRow !== undefined) {
      return `width:${100 / slidesPerRow}%;`
        + 'display:inline-block';
    }

    const width = typeof item.width === 'number' ? `${item.width}px` : item.width;
    return inlineStyleText(item.style, width === undefined ? undefined : `width:${width}`);
  });

  /** A textarea accepts literal content as its fallback value. */
  function textContent(value: Content) {
    return typeof value === 'string' || typeof value === 'number' || typeof value === 'bigint'
      ? String(value) : undefined;
  }

  type TextareaValue = string | string[] | number | null | undefined;

  /** SSR writes the initial value inside the tag. The client uses the native defaultValue setter. */
  function textareaValue(value: TextareaValue, initial: TextareaValue) {
    if (typeof document !== 'undefined') {
      return value ?? undefined;
    }

    const text = String(value ?? initial ?? '');
    return text.startsWith('\n') ? '\n' + text : text;
  }
</script>

{#snippet content()}
  <CarouselContent value={item.children} />
{/snippet}

{#if item.root}
  {@render item.root({ class: item.class, style, tabindex: groupedTabindex }, content)}
{:else}
  {@const tag = item.tag ?? 'div'}
  {@const tabindex = groupedTabindex ?? item.attributes?.tabindex}
  {#if item.tag === 'svg'}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (The authored SVG owns its focus semantics in responsive unslick.) -->
    <svg {...item.attributes} class={item.class} {style} {tabindex}>
      {@render content()}
    </svg>
  {:else if item.tag === 'input'}
    <input {...item.attributes} class={item.class} {style} {tabindex} />
  {:else if item.tag === 'textarea'}
    {@const { value, defaultValue, defaultvalue, ...attributes } = item.attributes ?? {}}
    {@const authoredDefault = defaultValue ?? defaultvalue ?? textContent(item.children)}
    <textarea {...attributes} class={item.class} {style} {tabindex}
      value={textareaValue(value, authoredDefault)} defaultValue={authoredDefault}></textarea>
  {:else if item.tag === 'select'}
    <select {...item.attributes} class={item.class} {style} {tabindex}>
      {@render content()}
    </select>
  {:else if isCarouselVoidElement(tag)}
    <svelte:element this={tag} {...item.attributes} class={item.class} {style} {tabindex} />
  {:else}
    <svelte:element this={tag} {...item.attributes} class={item.class} {style} {tabindex}>
      {@render content()}
    </svelte:element>
  {/if}
{/if}
