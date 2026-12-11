# ColorPicker

ColorPicker selects a color or gradient. [Props and snippets](../../../src/lib/color-picker/color-picker.types.ts) · [Color methods](../../../src/lib/color/color.ts)

```svelte
<script lang="ts">
  import { ColorPicker, type ColorPickerProps } from '@woodger/antd';
  let color = $state<ColorPickerProps['value']>('#1677ff');
</script>

<ColorPicker value={color} onChange={next => { color = next; }}
  mode={['single', 'gradient']} showText allowClear />
```

Value accepts a string, a Color object from a callback, null, or an array of
`{ color, percent }`. Color retains HSV and alpha precision, which reparsing
a string can lose. An empty initial value starts cleared. A cleared value is
distinct from a transparent color. Clearing keeps hue and saturation, and a
repeated clear leaves callbacks untouched. `onChange(color, css)` returns RGB
or linear-gradient CSS independently of format. The owner controls supplied
value, open, and format. Use onChangeComplete to update only after a drag.
The local preview before completion leaves the trigger text unchanged.
DefaultValue and defaultFormat are read at creation.

ColorPicker supports HEX sanitization, RGB and HSB inputs, Hue and Alpha,
and a two-dimensional palette. The native handler provides arrow keys for
saturation and brightness. Gradient mode supports interpolated points,
crossing, the active color, drag deletion, and the upstream Delete key behavior,
including deletion of the last points. Gradient → single → gradient restores
the cached gradient until the single color changes. DisabledAlpha preserves
the upstream condition that the current alpha is accounted for at the next
change.

A preset, field edit, or mode change completes with the handler captured for
that action. Clearing calls `onChange`, `onChangeComplete`, and `onClear` in
order. Keyboard deletion of a gradient stop sends the two completion calls
made by the source wrapper and gradient control. Both retain the initiating
handler when the owner synchronously changes props or removes the picker.

Palette moves use the current color and `onChange`. On release, the last
pointer color combines with the mode and stops from the start of the drag,
and the captured `onChangeComplete` receives the result. The hue, alpha, and
gradient sliders read the current completion handler at the end of their
gesture. Unmount releases an active drag or skips setup when it happens during
the first change. In React 6.6.8 the latter case leaves document handlers
that read the removed element and report a late completion.
[React traces](../../../tests/reference/ant-design-color-picker-owner-reference.json) ·
[Browser checks](../../../tests/browser/color-picker/color-picker-owner.spec.ts)

Presets accept colors or gradients, keys, a label, and initial defaultOpen.
Labels can combine text, numbers, and snippets in nested arrays. The heading
remains focusable, and updating a keyed label preserves its expanded state.
[React measurements](../../../tests/browser/fixtures/ant-design-color-picker-preset-content-reference.json) · [Browser test](../../../tests/browser/color-picker/preset-content.spec.ts)

`showText` accepts a boolean, a Snippet receiving the current `Color`, or an
object with a `render(color)` method. `panelRender` accepts a Snippet or a
`render(panel, extra)` method. The original panel and
`extra.components.Picker` and `extra.components.Presets` are Snippets.
Both methods can return text, numbers, Snippets, and nested arrays. An empty
result retains the description or popup shell with empty custom content.

```svelte
<ColorPicker
  presets={[{ label: 'Brand', colors: ['#1677ff', '#ff5500'] }]}
  showText={{ render: color => color.toHexString() }}
  panelRender={{ render: (_panel, { components }) => [components.Presets, components.Picker] }}
/>
```

[React measurements](../../../tests/reference/ant-design-color-picker-render-producer-reference.json) ·
[Chromium and hydration](../../../tests/browser/color-picker/color-picker-render-producer.spec.ts)

`children` replaces the trigger. `ConfigProvider.colorPicker`
sets class, style, semantic slots, and arrow. Local style takes precedence.
Direct and semantic styles accept CSS text or CSS objects. An object
property set to `null` clears its inline declaration. This includes the
generated swatch background in `styles.content`.
English and Russian, the locale.ColorPicker alias, inherited size, Compact,
themes, and RTL are supported. Inner color tracks are always LTR.

Trigger, clear, and presets are native buttons. The popup uses a native popover
with 12 placements, click and hover, arrow and pointAtCenter, and
getPopupContainer. The default portal goes in body or stays in the dialog
inside a native modal. Theme CSS variables use the mechanism shared with Tour.
Local getPopupContainer takes precedence over ConfigProvider.getPopupContainer.
Undefined uses the provider. The getter first runs when the palette opens.
On a client opening, palette attachments run in the resolved container, including
when the owner mounts and binds the host in the same update.
Color and prop updates resolve the container after the corresponding DOM
changes. A lookup that returns the same container preserves the palette DOM,
along with the draft, selection, and focus of an unchanged authored field.
A different container recreates an open palette. If the palette is closed when
its container changes, its contents are released until it reopens.
Escape restores focus, and an outside interaction closes the popup.
The panel isolates FormItem and Compact. As upstream does, ColorPicker reports
the value through callbacks without adding a hidden FormData field.
[First mount and hydration](../../../tests/browser/popup/popup-mount-host.spec.ts) ·
[React measurements](../../../tests/reference/ant-design-color-picker-container-update-observation.json) ·
[Browser comparison](../../../tests/browser/color-picker/color-picker-container-update.spec.ts)

Visibility and format requests can recheck the destination while a controlled
value stays fixed. The first close request after the owner opens the palette
can pick up a changed host. A repeated close or format request also follows a
host change made by its owner callback. Entering an open hover trigger
rechecks the destination. A declined opening can release a retained palette
if its host changes. A never-opened palette waits for the first actual opening
before resolving its host.
[React measurements](../../../tests/reference/ant-design-color-picker-request-host-observation.json) ·
[Browser comparison](../../../tests/browser/color-picker/color-picker-request-host.spec.ts)

`ConfigProvider.popover` supplies the palette's root, container, content, and
arrow classes and styles. Root styles apply in order from Popover's
`styles.root` and `style` to ColorPicker's `styles.popup.root`. A local
CSS object in `styles.popup.root` replaces the inherited ColorPicker
popup root record. CSS text layers retain their declaration order. The local
`styles.popupOverlayInner` sets the final container styles. Svelte combines
CSS declarations and reads `popupOverlayInner` from a local styles object or
the resolved result of a local styles callback. Tooltip settings stay scoped
to Tooltip.

`trigger` defaults to `click`. On `hover`, Popover's `mouseEnterDelay` and
`mouseLeaveDelay` use seconds and default to `0.1` each. Zero applies the
request synchronously. Entering the palette cancels a pending close.
ColorPicker resolves arrow visibility and can set `pointAtCenter` locally or
through `ConfigProvider.colorPicker`. Popover supplies the `pointAtCenter`
fallback. Alignment uses the theme's arrow size, corner radius, and gap.
[Provider comparison](../../../tests/browser/color-picker/color-picker-popover.spec.ts)

With `trigger="hover"`, a tap on the trigger cancels the pending hover delay
and toggles the palette immediately. A tap inside keeps it open. A tap outside
requests dismissal once, even if the owner keeps `open={true}`. A mouse can
still open the palette after a touch. In the React 6.6.8 capture, a first tap
with zero hover delay sends open and close requests. Subsequent mouse hover
after touch also stays suppressed. The native button keeps normal focus on tap.
[Touch comparison](../../../tests/reference/ant-design-color-picker-touch-reference.json)

Outside `mousedown` and `contextmenu` request dismissal in the capture phase.
A canceled touch keeps the palette open. Presses inside a popup owned by the
palette keep it open, including when that popup uses a separate portal.
With `trigger="hover"`, moving into an owned popup keeps the palette open
and leaving the owned surfaces starts the hover delay. An outside dismissal
cancels a pending hover request.
[Outside press and hover comparison](../../../tests/reference/ant-design-color-picker-outside-press-reference.json)

Placement uses `visibleFirst` to account for the document's scrollable area.
As in React 6.6.8, a tall panel can extend past the viewport. Scroll the page to
reach the bottom palette group. The open panel extends the scrollable area even
on short pages and stays open when the trigger scrolls outside the viewport.
Tab scrolls to preset buttons so the focused color stays visible. The React
measurements cover short 1280×360 and 1280×720 viewports and a long-page control
case. [React measurements](../../../tests/browser/fixtures/ant-design-color-picker-short-page-source-reference.json)

Placement accounts for the scroll and clip boundaries of the popup's portal
ancestors, including `overflow-clip-margin`. A popup rendered in `body` uses
the document's boundaries even when its trigger is inside a scroll container.
The native panel can remain interactive outside a clipping container, for
example when `autoAdjustOverflow` is disabled.
Custom portals support CSS `zoom` and positive axis-aligned scaling from
`transform` and `scale`. For rotation, skew, reflection, and 3D perspective,
ColorPicker measures the portal's CSS plane and projects the panel and arrow
into the native top layer. Placement updates on container and document scroll.
Changing or removing a transform while open preserves the panel and editor
focus. The projected surface also honors an authored fixed position and runs
the palette's opening and closing motion. [React measurements](../../../tests/reference/ant-design-color-picker-geometry-reference.json) · [Browser comparison](../../../tests/browser/color-picker/color-picker-geometry.spec.ts)

The palette uses Popover's `zoom-big` motion with the shared `prefixCls` and
`motionDurationMid`. `ConfigProvider.theme.token.motion` set to `false` and
the browser's reduced-motion preference skip animation. The closing palette
becomes inert while it paints `leave`. `destroyOnHidden` removes its contents
after that phase. Reopening during `leave` keeps the panel and draft. A new
panel runs `appear` after destruction. The native popover keeps its hidden
shell for SSR and hydration. The first custom portal keeps the server-rendered
palette and its draft while the destination resolves. [Motion comparison](../../../tests/browser/color-picker/color-picker-motion.spec.ts) · [Strict hydration](../../../tests/browser/color-picker/color-picker-motion-hydration.spec.ts)

`ConfigProvider.theme.components.ColorPicker` supports alias overrides, component
algorithms, dark and compact modes, cssVar prefix, and nested themes. ColorPicker
6.6.8 has no public component tokens of its own. The trigger and popup share the
theme. Popover, preset Collapse, and fields keep independent themes and upstream
CSS precedence. The preset bright state uses global colorBgElevated.

Preset arrows use `ConfigProvider.iconPrefixCls` and follow the Collapse
rotation in both directions. Updating the icon namespace preserves the open
palette, preset expansion, and focus. [Icon measurements](../../../tests/reference/ant-design-color-picker-preset-icons.json)

The palette inherits the owner layer and passes the computed context to trigger
and content. A local `z-index` in `styles.popup.root` sets the palette layer.
[Owner layer](../theme-context.md#layering-nested-panels)

Theme updates preserve popup DOM and position, color, unfinished HEX input,
caret, focus, and preset expansion. Local and semantic styles retain precedence.
Popup.root.color changes the outer popup. The content follows its Popover slot
and defaults to colorText. The `?fixture=color-picker-theme` fixture covers
15 UMD themes. [ColorPicker theme](../../../tests/browser/color-picker/color-picker-theme.spec.ts)

Local `prefixCls` changes the ColorPicker owner and overrides the shared
ConfigProvider prefix. Popover, Select, Input, InputNumber, Slider, Divider,
Segmented, and Collapse keep their own shared namespaces. CSS variables and
theme markers remain canonical. Prefix changes preserve an open popup, color,
unfinished HEX input, caret, focus, preset expansion, and custom trigger and
container. Restoring the default styles preserves those states too.
The fixture is `?fixture=color-picker-prefix`. [UMD comparison](../../../tests/browser/color-picker/color-picker-prefix.spec.ts)

With a shared local owner and theme and a changed shared prefix, the upstream
style hook cache keeps child control selectors from the first provider.
The native implementation resolves them independently. Raw nested measurements
stay separate from the public counterpart with a unique local prefixCls.
Each records its own DOM classes.

Full rc-trigger overflow and React development and PurePanel APIs
remain outside the port. The Svelte API uses native DOM and snippets for nodes
and refs. The extracted CSS recipe reproduces 94 rules. FastColor and
rc-color-picker logic retain their MIT licenses. Formatting and parsing
follow rc-input-number 1.6.2. [CSS](../../../src/lib/vendor/color-picker.css) · [FastColor](../../../src/lib/vendor/LICENSE.fast-color) ·
[rc-color-picker](../../../src/lib/vendor/LICENSE.rc-color-picker) · [rc-input-number 1.6.2](../../../src/lib/vendor/LICENSE.rc-input-number)

The main fixture is `?fixture=color-picker`. [Engine](../../../src/lib/color-picker/color-picker.engine.test.ts) ·
[Package SSR](../../../tests/package/color-picker/color-picker.ssr.test.ts) · [Browser](../../../tests/browser/color-picker/color-picker.spec.ts)
