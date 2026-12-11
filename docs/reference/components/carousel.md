# Carousel

Carousel displays slides with scrolling and autoplay. [Props, snippets, and refs](../../../src/lib/carousel/carousel.types.ts)

```svelte
<script lang="ts">
  import { Carousel, type CarouselRef } from '@woodger/antd';

  let carousel = $state<CarouselRef>();
</script>

<Carousel arrows autoplay={{ dotDuration: true }} bind:ref={carousel}
  children={['First slide', 'Second slide', 'Third slide']} />
<button type="button" onclick={() => carousel?.goTo(0)}>First slide</button>
```

Each entry in the `children` array is one slide before grouping. A snippet
passed as `children` forms one slide with its content inside the default `div`.
`items` takes precedence over `children` and accepts a `CarouselSlideItem` for
each authored child. An item can supply a native `tag` and its attributes or a
`root` snippet that receives the resolved `{ class, style, tabindex }` and a
snippet for the item's content. The default item tag is `div`.

Slick groups `rows` and `slidesPerRow` before creating clones. It applies
`tabindex="-1"` and the grouped width and display styles to each child while
keeping its native tag and other attributes. Responsive `unslick` renders the
original tags, styles, and tab order. A custom root can use its authored tab
index when the supplied `tabindex` is undefined. Each clone has its own DOM
nodes, native form values, and element attachments. Generate unique IDs inside
a root snippet when a slide needs IDs. Set numeric item `width` for
`variableWidth` with SSR.

[React item measurements](../../../tests/reference/ant-design-carousel-native-items-reference.json) ·
[Browser and hydration](../../../tests/browser/carousel/carousel-native-items.spec.ts) ·
[Package SSR](../../../tests/package/carousel/carousel-native-items.ssr.test.ts)

Dots and infinite are enabled by default. Arrows, draggable, autoplay, and
waitForAnimate are disabled. Speed defaults to 500ms. Effect="fade" enables
fade and one slide per page. CenterMode sets slidesToScroll=1. DotPlacement
accepts top, bottom, start, and end. Start and end default to vertical.
An explicit vertical takes precedence. Vertical mode disables inherited RTL
mirroring. In horizontal RTL, currentSlide is mirrored while next and prev
keep Slick's direction.

InitialSlide sets the initial position and is reapplied when the prop or root RTL
changes. A slide count change alone leaves it untouched. As in Ant Design, RTL reset
counts the original children before row grouping. BeforeChange and afterChange
preserve transition order and interruption. WaitForAnimate blocks repeated
transitions. GoTo, next, and prev use a deferred native timer like upstream.
The ref is available after mount. NativeElement points to the outer div.
InnerSlider exposes typed state, list, track, and Slick methods through a
Svelte adapter. Responsive unslick has no innerSlider and its methods leave the
current slide unchanged.

With `waitForAnimate={false}`, commands issued in one task can each advance
the carousel. An interrupting command reports the previous `afterChange`
before the new transition completes. In the pinned React release, two clicks
in one task can advance only once and report that slide twice.
[Interruption measurements](../../../tests/reference/ant-design-carousel-interruption-observation.json)

Autoplay ticks every autoplaySpeed+50ms. The dots duration is autoplaySpeed.
PauseOnHover, pauseOnDotsHover, and pauseOnFocus preserve playing, paused, hovered,
and focused states. Focus pause applies to the slick-slide itself. If
`pauseOnFocus` is disabled during a focus pause, the slide's blur resumes
autoplay. [Focus release measurements](../../../tests/reference/ant-design-carousel-focus-release-observation.json)

The CSS dots progress continues during a JavaScript autoplay pause. LazyLoad supports
ondemand, anticipated, and progressive with upstream onLazyLoad indexes,
including clones. `adaptiveHeight` follows the measured active slide,
including when its Snippet grows or shrinks without updating Carousel props.
Moving to a different slide transfers measurement to that slide. Draft text
and focus stay with the original editor as its content resizes.
The viewport updates during a transition. Carousel recalculates the track after
`afterChange` if only the height changed. React 6.6.8 can lose the completion callback
when the adaptive viewport changes height during motion.
[React height measurements](../../../tests/reference/ant-design-carousel-adaptive-height-reference.json)

Responsive registers media listeners on mount and applies a breakpoint on a
matchMedia event. Mount alone does not force the breakpoint.

Keyboard handling uses physical Left and Right and RTL, skipping input, textarea,
and select. Mouse drag requires draggable. Touch considers swipe, touchMove,
touchThreshold, edgeFriction, and swipeToSlide. Default controls are native
buttons with `type="button"` and leave form submission alone. Arrows, dots, and slides have
visible keyboard focus. An unavailable arrow keeps upstream class and pointer
semantics without native disabled. FocusOnSelect focuses the previous current DOM
slide before commit, as in react-slick.

`prevArrow` and `nextArrow` snippets receive class, style, onClick, currentSlide,
and slideCount. `customPaging` snippets receive the index and onClick.
`appendDots` snippets receive the default dots snippet and root props. Snippets
apply the supplied props to their own elements.

`prevArrow` and `nextArrow` also accept a `CarouselArrowElement` directly or
through a `render(props)` method. The renderer receives the same props as a
snippet, including the current logical slide and the number of slide groups.
A renderer can return `null`, `undefined`, or `false` to leave its slot empty.

An arrow element describes its native `tag`, `attributes`, and `children`.
The default tag is `button`. Carousel applies the Slick class, `display:block`,
`data-role="none"`, and the navigation handler. At a finite boundary the arrow
gets `slick-disabled` and loses the navigation handler. The authored `type`,
`href`, accessible name, and other native attributes still apply.

[React arrow measurements](../../../tests/reference/ant-design-carousel-arrow-renderer-reference.json) ·
[Browser and hydration](../../../tests/browser/carousel/carousel-arrow-renderer.spec.ts)

`customPaging.render(index, { onClick })` can return a `CarouselPagingButton`
with `children`, `style`, and native `attributes`. Carousel supplies the click
handler, which prevents form submission and navigates to the original dot index.
A renderer can also return a snippet that applies the supplied onClick.

`appendDots.render(dots, props)` runs after the paging renderer prepares the
buttons. Each dot exposes its `index`, `active` state, and any `paging` value
from `customPaging.render`. Return a
`CarouselDotsElement` to set the root `tag`, `style`, and `attributes`. Its
`items` can omit or reorder the supplied dots. Its `children` snippet can wrap
the selected dots. Carousel applies the configured class and hover handlers to
the root. The default `tag` is `ul`, and the default `items` are all dots in
their original order.

```svelte
<Carousel {items}
  customPaging={{ render: index => ({
    children: `Group ${index + 1}`,
    attributes: { type: 'button' }
  }) }}
  appendDots={{ render: dots => ({ tag: 'ol', items: [...dots].reverse() }) }} />
```

[React 6.6.8 measurements](../../../tests/reference/ant-design-carousel-dots-renderer-reference.json) ·
[Browser and hydration](../../../tests/browser/carousel/carousel-dots-renderer.spec.ts) ·
[Package SSR](../../../tests/package/carousel/carousel.ssr.test.ts)

ConfigProvider.carousel sets class and style on the inner slick-slider. Direct
and provider styles accept CSS text or CSS objects. Local values take precedence,
and a null object property clears the inline declaration. Responsive unslick
applies each item's original style, including CSS objects, with its explicit
width applied last. RootClassName and id apply to the outer wrapper.
Locale.carousel and upstream alias Carousel set arrow names, with local
Carousel taking precedence. Light, dark, compact, and RTL use shared CSS variables.

Local `prefixCls` sets the wrapper, RTL and vertical classes, and duration keyframe
names. An empty value inherits `ConfigProvider.prefixCls`. Slick classes stay in
place. Nested Radio and Checkbox selectors use the shared provider prefix independently
of local Carousel and the theme variable namespace. Prefix changes preserve slide,
DOM, ref, draft, selection, focus, and arrow controls. The fixture is
`?fixture=carousel-prefix`. [Official measurements](../../../tests/browser/fixtures/ant-design-carousel-prefix-reference.json) · [Browser](../../../tests/browser/carousel/carousel-prefix.spec.ts) ·
[SSR](../../../tests/package/carousel/carousel-prefix.ssr.test.ts)

ConfigProvider.theme.components.Carousel applies seven component tokens for arrow
size and spacing, dot width, height, margin, interval, and active dot width.
Vertical mode swaps dot dimensions as upstream does. Alias tokens, global and
component algorithms, cssVar.prefix, nested providers, and live updates without
remounting slides are supported. DotActiveWidth accepts explicit 0 and defaults
to 24. The wrapper receives theme variables. User class and style and
ConfigProvider.carousel still apply to the inner slider and retain precedence.
The theme fixture is `?fixture=carousel-theme`. [Official CSS tokens](../../../tests/reference/ant-design-carousel-tokens-reference.json) ·
[Geometry for four placements](../../../tests/browser/fixtures/ant-design-carousel-theme-reference.json) · [SSR](../../../tests/package/carousel/carousel-theme.ssr.test.ts) · [Browser](../../../tests/browser/carousel/carousel-theme.spec.ts)

SSR renders upstream percentage or variable-width geometry and lazy placeholders
without browser DOM, callbacks, timers, or media queries. Unmount clears timers,
ResizeObserver, image, focus, touch, and media listeners, and refs, and prevents
late callbacks. React development diagnostics and old IE fallbacks remain
outside the port.
