# Rate

Rate selects a rating, with optional half steps.

```svelte
<script lang="ts">
  import { Rate } from '@woodger/antd';
  let value = $state(2.5);
</script>
<Rate aria-label="Rating" {value} allowHalf
  tooltips={['Very poor', 'Poor', 'Fair', 'Good', 'Excellent']}
  onChange={next => { value = next; }} />
```

The owner controls value through onChange. Without value, the component uses
internal state and defaultValue=0. Count defaults to 5 and accepts a nonnegative
integer, as in upstream new Array(count). Owner values and fractions stay as
supplied even when count changes. Native form reset keeps internal selection.
Rate adds no FormData field.

AllowHalf defaults to false. With allowHalf, the half depends on the position
relative to the original li, reversed in RTL. The exact midpoint selects the
full rating. Hover shows a temporary selection without onChange. OnHoverChange
also receives undefined on leave and before the click publishes its value.
The click retains its requested value and `onChange` through synchronous owner
updates in `onHoverChange`. A real pointer leave likewise retains its
`onMouseLeave` and native `onmouseleave` callbacks.
AllowClear=true clears a repeated selection to 0 and suppresses hover at that
position until it moves or leaves. AllowClear=false publishes the same value
again. External prop updates leave callbacks untouched. Changing controlled value
to undefined clears the internal fallback, as in useControlledState. A new
press sets the value again.

ArrowLeft and ArrowRight change the value by 1 or 0.5, reversing direction in RTL.
Focus stays in place. Arithmetic follows upstream without clamping. For example,
an external 4.8 with count=5 and allowHalf=true increases to 5.3. OnKeyDown runs
after the change. A handled arrow calls preventDefault. Keyboard=false disables
arrows. Enter on a character still selects the full value and prevents a duplicate
native click. Arrow and Enter actions deliver the originating `onKeyDown` and
`onkeydown` after selection, including when the owner detaches Rate. Both receive
the same native event with the list as `currentTarget`. Focus and blur callbacks
follow bubbling focus changes.
[React traces](../../../tests/reference/ant-design-rate-owner-reference.json) ·
[Browser tests](../../../tests/browser/rate/rate-owner.spec.ts)

Character accepts text, numbers, nested read-only arrays, or a
Snippet<[RateCharacterInfo]>. A boolean or null renders an empty character.
Undefined uses the default star. The indexed snippet
receives index and count, temporary displayed value, allowHalf, disabled, focused,
prefixCls, and onHover(event, index) and onClick(event, index) from upstream.
It renders in both star layers. The Snippet form of `characterRender`
receives the original star and `RateCharacterInfo`. `tooltips` accepts
strings or `TooltipProps` without `children`. Each tooltip uses the original
`li` for positioning and passes it to the popup container getter. The
focusable radio receives the open tooltip's accessible description. Adding
or removing ordinary tooltips keeps the list items, spacing, and focus.
Tooltip entries with their own `class` or `style` retain the `display:contents`
trigger wrapper for that styling. The focused radio receives the tooltip's
description in this composition as well.

For a direct `popup` body without a `title` or `overlay`, pass `open` to control
visibility. A local `defaultOpen` leaves that panel hidden. Add a title or an
overlay to enable opening and closing requests from the trigger.

[Structured character tests](../../../tests/browser/rate/rate-character.spec.ts)
[Tooltip anchor comparison](../../../tests/browser/rate/rate-tooltip-anchor.spec.ts) ·
[Ant Design React measurements](../../../tests/browser/fixtures/ant-design-rate-tooltip-anchor-reference.json)

Pass a `RateCharacterRenderer` to compute a symbol as a value. For
example, `character={{ render: ({ index }) => index + 1 }}` numbers the
stars. Rate uses one result for both layers. A computed `null` or
`undefined` leaves those layers empty.

An object implementing `RateStarRenderer` receives the original star
descriptor and the current rating data. It can return the original,
compose it with `{ wrap: snippet }`, copy it with `{ star: attributes }`,
or replace it with other content. The wrapper receives a snippet for
the star. Add attributes alongside `wrap` to wrap a copy. Copies apply
attributes to the star's `li` and keep its radio button and interactions.
Return `null` to omit the star. Both the computed and Snippet forms of
`characterRender` take precedence over `tooltips`.
[React traces](../../../tests/reference/ant-design-rate-computed-render-reference.json) ·
[Browser tests](../../../tests/browser/rate/rate-computed-render.spec.ts)

Both layers of the default star use the nearest `ConfigProvider.iconPrefixCls`.
An empty value inherits the parent prefix, and `anticon` selects the default
namespace. Authored characters supply their own classes. Changing the icon
prefix updates both layers in place and retains the focused radio and half rating.
[React icon measurements](../../../tests/reference/ant-design-rate-icon-prefix.json)

A nonempty prefixCls sets local Rate classes. Empty and undefined inherit
ConfigProvider.prefixCls. States, star layers, and RateCharacterInfo.prefixCls
use the resolved prefix. Tooltip keeps its own shared namespace. Canonical
component token markers and variables keep their names. Scoped CSS applies
the same 21 rules with the native button adapter. Local or shared prefix changes
preserve rating, DOM, refs, focus, and adjacent draft, selection, and FormData.
The fixture is `?fixture=rate-prefix`. [Unmodified UMD reference](../../../tests/browser/fixtures/ant-design-rate-prefix-reference.json) ·
[Browser](../../../tests/browser/rate/rate-prefix.spec.ts) · [SSR](../../../tests/package/rate/rate-prefix.ssr.test.ts)

Size accepts small, medium, or large and inherits componentSize. Disabled
inherits the shared disabled context, including Form. Explicit false takes
precedence. ConfigProvider.rate accepts class and style. Local class and
rootClassName are added and local style follows contextual style. Both styles
accept CSS text or CSS objects. An object property set to `null` clears the
corresponding inline declaration. An explicit nested rate record replaces the
parent. Light and dark themes, compact, RTL,
and reduced motion update reactively. CSS variables --ant-rate-star-color,
--ant-rate-star-size, --ant-rate-star-size-sm, --ant-rate-star-size-lg,
--ant-rate-star-bg, --ant-rate-star-hover-scale, and --ant-rate-line-width-focus
can be overridden inline.

ConfigProvider.theme.components.Rate applies all six component tokens.
LineWidthFocus follows the upstream rule based on
lineWidth and lineWidthFocus. Zero, undefined, global and component aliases and
algorithms, cssVar.prefix, nested, reset, and sibling providers, hover, focus,
and disabled are supported. Theme variables precede ConfigProvider.rate.style
and local style. Theme updates preserve rating, radio DOM, focus, refs, and
callbacks. The fixture is `?fixture=rate-theme`. [UMD](../../../tests/browser/fixtures/ant-design-rate-theme-reference.json) ·
[SSR](../../../tests/package/rate/rate-theme.ssr.test.ts) · [Browser](../../../tests/browser/rate/rate-theme.spec.ts)

`starHoverScale` accepts a CSS transform, an ordered array or a CSSObject wrapper
with `value`, including the `_multi_value_` and `_skip_check_` markers. The last
supported transform wins. Empty lists keep `scale(1.1)`. SSR emits the last
nonempty candidate and the browser checks support during hydration. Custom
`cssVar.prefix` variables and inline overrides still take precedence.
Ant Design 6.6.8 accepts these structured values but drops them during CSS
variable registration, leaving no transform on hover or focus.

`bind:this` provides `focus()` and `blur()` on the mounted list through prop
updates. The methods have no effect while disabled. `bind:nativeElement` exposes
the list and clears it on unmount. AutoFocus runs after mount. SSR leaves the DOM
and callbacks alone. Native buttons with type=button supply Space activation.
The root ul has radiogroup and visible focus. The upstream cumulative aria-checked,
aria-posinset and aria-setsize, and separate Tab stops are preserved. Decorative
copies of characters stay out of the accessibility tree. The button name is its
one-based number. The React icon capture records `null` for the labelled list's
role.

The rate recipe verifies the pinned npm archive SHA-256 and extracts all 21 rules,
adapting >div to >button and preserving declarations. Rate.svelte adds native
reset styles, focus, and reduced motion. StarFilled SVG comes from Ant Design
Icons SVG 4.6.0 with its MIT license. The `?fixture=rate` unit, SSR, and browser
scenarios cover values, callbacks, geometry, contexts, and cleanup. [Vendored CSS](../../../src/lib/vendor/rate.css)

The supported Tooltip API is the public Svelte Tooltip API. The rest of the
upstream Tooltip API remains outside Rate's porting coverage.
