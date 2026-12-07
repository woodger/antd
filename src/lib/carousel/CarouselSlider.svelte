<script module lang="ts">
  // Void arrow elements need a childless template for both SSR and hydration.
  const voidArrowTags = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'
  ]);
</script>

<script lang="ts">
  // Renders the track, clones, dots, and arrows from Carousel's calculations. Custom elements
  // receive the existing navigation commands.
  import { untrack } from 'svelte';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import CarouselContent from './CarouselContent.svelte';
  import {
    carouselCanGoNext,
    carouselDotItems,
    carouselRenderedSlides,
    carouselSlideClasses,
    carouselStyle
  } from './carousel.engine';
  import { createCarouselModel } from './carousel.model.svelte';
  import type { CarouselSettings, getCarouselRows } from './carousel-settings.engine';
  import type {
    CarouselArrowElement,
    CarouselArrowProps,
    CarouselAutoplayState,
    CarouselDot,
    CarouselDotsProps,
    CarouselInnerSlider,
    CarouselLocale
  } from './carousel.types';

  let {
    settings,
    groups,
    locale,
    class: className,
    style,
    inner = $bindable()
  }: {
    settings: CarouselSettings;
    groups: ReturnType<typeof getCarouselRows>;
    locale: CarouselLocale;
    class?: string;
    style?: string;
    inner?: CarouselInnerSlider;
  } = $props();
  const model = untrack(() => createCarouselModel(
    settings,
    groups.length,
    groups.map(group => group.width)
  ));
  let list = $state<HTMLDivElement>();
  let track = $state<HTMLDivElement>();
  let dotOverState: CarouselAutoplayState | undefined;
  // Like Slick's Track, rendering reads new props before componentDidUpdate and model measurements.
  let spec = $derived({ ...model.spec, ...settings });
  let slides = $derived(carouselRenderedSlides(spec, groups.length));
  let dots = $derived(carouselDotItems(spec));
  let listStyle = $derived([
    settings.vertical && model.state.listHeight !== null && `height:${model.state.listHeight}px`,
    settings.centerMode && (settings.vertical
      ? `padding:${settings.centerPadding} 0px` : `padding:0px ${settings.centerPadding}`)
  ].filter(Boolean).join(';'));
  let dotProps = $derived<CarouselDotsProps>({
    class: settings.dotsClass,
    className: settings.dotsClass,
    onMouseEnter: settings.pauseOnDotsHover ? handleDotsEnter : undefined,
    onMouseOver: settings.pauseOnDotsHover ? handleDotsOver : undefined,
    onMouseLeave: settings.pauseOnDotsHover ? model.handleLeave : undefined
  });
  let renderedDots = $derived.by(() => {
    const { customPaging, appendDots } = settings;
    // Slick prepares every button before the list renderer selects which dots to keep.
    const items: readonly CarouselDot[] = customPaging && typeof customPaging === 'object'
      ? dots.map(dot => {
        const { index } = dot;
        const paging = customPaging.render(index, { onClick: event => dotClick(index, event) });
        return { ...dot, paging };
      })
      : dots;
    const root = appendDots && typeof appendDots === 'object'
      ? appendDots.render(items, dotProps)
      : undefined;

    return { items, root };
  });

  $effect(() => {
    const next = settings;
    const count = groups.length;
    untrack(() => model.configure(next, count));
  });

  $effect(() => {
    const viewport = list;
    const rail = track;
    if (!viewport || !rail) {
      return;
    }
    return untrack(() => model.mount(viewport, rail));
  });

  $effect(() => {
    inner = model.inner;
    return () => { inner = undefined; };
  });

  function arrowProps(previous: boolean): CarouselArrowProps {
    const disabled = previous
      ? !settings.infinite && (model.state.currentSlide === 0 || groups.length <= settings.slidesToShow)
      : !carouselCanGoNext(spec);
    const className = ['slick-arrow', previous ? 'slick-prev' : 'slick-next',
      disabled && 'slick-disabled'].filter(Boolean).join(' ');
    return {
      class: className,
      className,
      style: 'display:block',
      onClick: disabled ? undefined : event => {
        event?.preventDefault();
        model.change({ message: previous ? 'previous' : 'next' });
      },
      currentSlide: model.state.currentSlide,
      slideCount: groups.length,
      'data-role': 'none'
    };
  }

  function slideStyle(item: typeof slides[number]) {
    const values: Record<string, number | string | undefined> = {
      ...(item.index >= 0 && item.index < groups.length ? { outline: 'none' } : {}),
      ...(settings.variableWidth && item.loaded ? { width: groups[item.item].width } : {}),
      ...(!settings.variableWidth ? { width: model.state.slideWidth ?? undefined } : {})
    };
    if (settings.fade) {
      values.position = 'relative';
      if (settings.vertical && model.state.slideHeight) {
        values.top = -item.item * Number.parseInt(String(model.state.slideHeight));
      }
      else {
        values.left = -item.item * Number.parseInt(String(model.state.slideWidth));
      }
      values.opacity = model.state.currentSlide === item.item ? 1 : 0;
      values.zIndex = model.state.currentSlide === item.item ? 999 : 998;
      if (settings.useCSS) {
        values.transition = `opacity ${settings.speed}ms ${settings.cssEase}, visibility ${settings.speed}ms ${settings.cssEase}`;
      }
    }
    return carouselStyle(values);
  }

  function dotClick(index: number, event: MouseEvent) {
    event.preventDefault();
    model.change({ message: 'dots', index, slidesToScroll: settings.slidesToScroll });
  }

  function handleDotsOver() {
    // React groups over and enter from a single native event. Enter sees the state before the pause.
    dotOverState = model.state.autoplaying;
    model.handleHover();
  }

  function handleDotsEnter() {
    const previous = dotOverState ?? model.state.autoplaying;
    dotOverState = undefined;
    if (previous === 'hovered') model.handleLeave();
  }
</script>

{#snippet nativeArrow(element: CarouselArrowElement, info: CarouselArrowProps)}
  {@const tag = element.tag ?? 'button'}
  {@const slickAttributes = {
    class: info.class,
    style: info.style,
    onclick: info.onClick,
    'data-role': info['data-role']
  }}
  {#if element.tag === 'svg'}
    <svg {...element.attributes} {...slickAttributes}>
      <CarouselContent value={element.children} />
    </svg>
  {:else if voidArrowTags.has(tag)}
    <svelte:element this={tag} {...element.attributes} {...slickAttributes} />
  {:else}
    <svelte:element this={tag} {...element.attributes} {...slickAttributes}>
      <CarouselContent value={element.children} />
    </svelte:element>
  {/if}
{/snippet}

{#snippet arrow(previous: boolean)}
  {@const info = arrowProps(previous)}
  {@const custom = previous ? settings.prevArrow : settings.nextArrow}
  {#if typeof custom === 'function'}
    {@render custom(info)}
  {:else if custom}
    {@const element = 'render' in custom ? custom.render(info) : custom}
    {#if element}{@render nativeArrow(element, info)}{/if}
  {:else}
    <button type="button" class={info.class} style={info.style} onclick={info.onClick}
      data-role="none" aria-label={(previous !== settings.rootRtl) ? locale.prevSlide : locale.nextSlide}></button>
  {/if}
{/snippet}

{#snippet dotItem(dot: CarouselDot)}
  {@const paging = dot.paging}
  <li class:slick-active={dot.active}>
    {#if typeof paging === 'function'}
      {@render paging()}
    {:else if paging}
      <button {...paging.attributes} style={inlineStyleText(paging.style) || undefined}
        onclick={event => dotClick(dot.index, event)}>
        <CarouselContent value={paging.children} />
      </button>
    {:else if typeof settings.customPaging === 'function'}
      {@render settings.customPaging(dot.index, { onClick: event => dotClick(dot.index, event) })}
    {:else}
      <button type="button" onclick={event => dotClick(dot.index, event)}>{dot.index + 1}</button>
    {/if}
  </li>
{/snippet}

{#snippet dotsContent()}
  {#each renderedDots.items as dot}
    {@render dotItem(dot)}
  {/each}
{/snippet}

<div class={['slick-slider', className, settings.vertical && 'slick-vertical', 'slick-initialized']}
  dir={settings.unslick ? undefined : 'ltr'} {style}>
  {#if settings.arrows && !settings.unslick}{@render arrow(true)}{/if}
  <!-- svelte-ignore a11y_no_static_element_interactions (The container routes drag and keyboard events from its slides.) -->
  <div bind:this={list} class="slick-list" style={settings.unslick ? undefined : listStyle}
    onclick={settings.unslick ? undefined : model.handleClick}
    onkeydown={settings.unslick ? undefined : model.handleKeydown}
    onmousedown={model.handleStart} onmousemove={model.handleMove} onmouseup={model.handleEnd}
    onmouseleave={event => {
      if (model.state.dragging) model.handleEnd(event);
    }}
    ontouchstart={model.handleStart} ontouchmove={model.handleMove} ontouchend={model.handleEnd}
    ontouchcancel={event => {
      if (model.state.dragging) model.handleEnd(event);
    }}>
    <!-- svelte-ignore a11y_mouse_events_have_key_events (pauseOnFocus handles focus independently of hover pause.) -->
    <div bind:this={track} class="slick-track" style={carouselStyle(model.state.trackStyle)}
      onmouseenter={settings.pauseOnHover ? model.handleHover : undefined}
      onmouseover={settings.pauseOnHover ? model.handleHover : undefined}
      onmouseleave={settings.pauseOnHover ? model.handleLeave : undefined}>
      {#each slides as item (item.key)}
        {@const classes = carouselSlideClasses(spec, item.index)}
        <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_noninteractive_tabindex a11y_no_static_element_interactions (The source slide receives focusOnSelect and programmatic focus.) -->
        <div data-index={item.index} class={Object.keys(classes).filter(name => classes[name as keyof typeof classes])}
          tabindex="-1" aria-hidden={!classes['slick-active']} style={slideStyle(item)}
          onclick={() => model.select(item.item)}>
          {#if item.loaded}
            {#each groups[item.item].rows as row}
              <div>{#each row as child}
                <div {...child.attributes} tabindex="-1" class={child.class}
                  style={`width:${100 / settings.slidesPerRow}%;`
                    + `display:inline-block`}>
                  <CarouselContent value={child.children} />
                </div>
              {/each}</div>
            {/each}
          {/if}
        </div>
      {/each}
    </div>
  </div>
  {#if settings.arrows && !settings.unslick}{@render arrow(false)}{/if}
  {#if settings.dots && groups.length >= settings.slidesToShow && !settings.unslick}
    {@const root = renderedDots.root}
    {#if typeof settings.appendDots === 'function'}
      {@render settings.appendDots(dotsContent, dotProps)}
    {:else if root}
      {#snippet selectedDots()}
        {#each root.items ?? renderedDots.items as dot (dot.index)}
          {@render dotItem(dot)}
        {/each}
      {/snippet}
      <!-- svelte-ignore a11y_mouse_events_have_key_events (Hover pause depends on pauseOnDotsHover.) -->
      <svelte:element this={root.tag ?? 'ul'} {...root.attributes} class={dotProps.class}
        style={inlineStyleText(root.style) || undefined} onmouseenter={dotProps.onMouseEnter}
        onmouseover={dotProps.onMouseOver} onmouseleave={dotProps.onMouseLeave}>
        {#if root.children}{@render root.children(selectedDots)}
        {:else}{@render selectedDots()}{/if}
      </svelte:element>
    {:else}
      <!-- svelte-ignore a11y_mouse_events_have_key_events (Hover pause depends on pauseOnDotsHover.) -->
      <ul class={dotProps.class} style="display:block" onmouseenter={dotProps.onMouseEnter}
        onmouseover={dotProps.onMouseOver} onmouseleave={dotProps.onMouseLeave}>
        {@render dotsContent()}
      </ul>
    {/if}
  {/if}
</div>
