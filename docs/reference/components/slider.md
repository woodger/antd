# Slider

By default, Slider selects one number through `bind:value` and
`onValueChange(value)`. `defaultValue` is captured when a standalone
control is created and defaults to 0. With a binding, set the
initial number in the owner and omit `defaultValue`. Single mode
always uses a number. The following describes the existing
native API. Range mode is described below.

```svelte
<script lang="ts">
  import { Slider } from '@woodger/antd';

  let volume = $state(40);
</script>

<label for="volume">Volume</label>
<Slider id="volume" name="volume" bind:value={volume} min={0} max={100} step={5} />
```

Slider uses a native `input[type=range]`. Clicking the track and
dragging with a mouse or touch change the number immediately.
Moving the pointer outside the bounds clamps the value.
`onChangeComplete(value)` runs once on pointer release or
after a key sequence if the number changed. Holding a key can
call `onValueChange` multiple times, with one
`onChangeComplete` at release. An action at an already reached
bound fires no callbacks. Native input and change events
without pointer or keyboard interaction are also supported.
Use `onValueChange` for the numeric model. Native events remain
available through HTML props.

`onChange(next)` receives the number before `bind:value` updates.
`onValueChange` runs afterward. A supplied `value` controls the
slider. Both callbacks report the requested change, and gestures
can make further requests while the owner keeps its value.
An accepted scalar gesture completes with the value actually
applied. Ant Design 6.6.8 also reports completion for an entirely
declined scalar gesture. Svelte's scalar completion requires a
change to the accepted value.
[React measurements](../../../tests/reference/ant-design-slider-value-reference.json) ·
[Browser tests](../../../tests/browser/slider/slider-value.spec.ts)

An uncontrolled choice survives updates to unrelated props. Removing
a supplied `value` resumes local control at `min`. The original
`defaultValue` remains the native reset target. Deprecated `onBeforeChange`
is excluded.

Defaults are `min=0`, `max=100`, and `step=1`. The number is
clamped to the bounds and rounded to the nearest step from
`min`, with ties rounded to the larger value. Fractional steps
avoid accumulated tails such as `0.30000000000000004`.
Set `step` to divide `max - min`. Otherwise, the last
reachable step is below `max`, as with native range. Invalid
step uses 1 and nonnumeric bounds use defaults. `max < min`
collapses to `min`. Equal bounds give a fixed value without
changes or callbacks.

Single mode also supports `marks`, `dots`, `step={null}`,
`included`, and `track`. With marks or `step=null`, it uses the
same rc-slider alignment as range and selects the nearest
mark, step, min, or max in the original tie-breaking order.
`step=null` allows only marks and endpoints, even without
marks. `dots` adds visual divisions without restricting the value.
`included=false` hides the track and active marks and dots.
`track=false` hides only the track.

`startPoint` sets the filled track's origin in value units and
defaults to `min`. A Slider from `-100` to `100` with
`startPoint={0}` fills between zero and the selected value.
A finite origin can lie between steps or beyond the rail.
Marks and dots still reflect the selected value from `min`.
Range tracks connect neighboring handles. Changing the origin
updates the drawing while the native input keeps its value and
an active gesture continues.
[React comparisons](../../../tests/reference/ant-design-slider-start-point-reference.json) ·
[Browser tests](../../../tests/browser/slider/slider-start-point.spec.ts)

A mark accepts text, a number, a Snippet, a nested read-only array
of these values, or `{ label, style }`
with any of those labels and CSS text or an object.
Both `dotStyle` and `activeDotStyle` accept these style formats or
a function of the dot value. The active layer follows the base dot style.
Marks use native buttons for Tab, Enter, and Space, and are
excluded when disabled. Mark changes normalize display and
FormData without writing to the owner or calling callbacks.
Marks with a boolean or a blank array label use their numeric
position as the accessible name. Pointer selection keeps focus on
the previously focused handle, so the next arrow key moves it.
Marks and dots use the same native preset styling as range.
A regular numeric Slider without divisions keeps its styling.

In both modes, activating a mark calls the originating `onChangeComplete` with
the requested value in the same action. It runs after `onChange` and
`onValueChange` when the value changes. A second activation at the same value
still completes. Synchronous owner updates keep the owner's replacement value
and leave the pending callbacks with the action that started them. When a range
`onChange` modifies its sorted array argument, mark completion retains the
requested handle values.
[React traces](../../../tests/reference/ant-design-slider-owner-reference.json) ·
[Browser tests](../../../tests/browser/slider/slider-owner.spec.ts)

[React mark measurements](../../../tests/browser/fixtures/ant-design-slider-mark-content-reference.json) ·
[Mark browser tests](../../../tests/browser/slider/slider-mark-content.spec.ts)

External value and bounds changes leave callbacks and owner
state untouched. Display and FormData use the normalized
number. `NaN` and `Infinity` display as `min`. User changes send
a valid number to the owner.

Arrows step the number once, Home and End select the first and
last reachable steps, and PageUp and PageDown step twice.
`keyboard={false}` disables these keys and preserves mouse
and touch. Native `onkeydown` runs first. Its `preventDefault`
cancels handling. Calling `preventDefault` in `onpointerdown`
prevents the drag. A label, FormItem, `aria-label`, or
`aria-labelledby` names the input. `aria-valuetext` can describe
units. Focus stays on the input, and its visible thumb
displays a keyboard focus ring.

`orientation` accepts `horizontal` or `vertical` and takes precedence over
`vertical`. With `orientation` omitted, `vertical={true}` selects the vertical
axis in both single and range mode. Semantic callbacks receive the supplied
`orientation` and the resolved boolean `vertical`. Set a height for a vertical
Slider, for example `style="height: 160px"`. `min`
is at the bottom by default. `reverse` changes direction.
In a horizontal RTL Slider, minimum is on the right, and
`reverse` flips it back. RTL leaves vertical direction intact.
Arrow keys follow the layout: Right moves the thumb right
and Up moves it up. In horizontal mode, Up increases the
number. It supports light and dark themes, primary colors,
compact mode, and `prefers-reduced-motion`.
[React orientation measurements](../../../tests/reference/ant-design-slider-orientation.json) ·
[Browser comparison](../../../tests/browser/slider/slider-orientation.spec.ts)

`disabled` inherits from Form, FormItem, and ConfigProvider.
`disabled=false` overrides inheritance. Disabled removes the
input from Tab and FormData. An owner, bounds, or direction
change, disabling, loss of capture, blur, or control removal
cancels the active interaction with no late
`onChangeComplete`. A new interaction is independent of the
canceled one. Listeners and pending resets are cleaned up on
removal. When `onChange` detaches the Slider during a rail press,
the native implementation stops the gesture before proceeding to capture or
focus. React 6.6.8 attempts to focus the removed handle in this case.

Single mode accepts upstream `ariaLabelForHandle`,
`ariaLabelledByForHandle`, `ariaValueTextFormatterForHandle`,
`ariaRequired`, `tabIndex`, and `autoFocus`, including the first
entry of handle prop arrays. A `disabled` array uses only the
first displayed handle. `autoFocus` is captured at mount.
`ref.focus()` and `ref.blur()` target the native input.
`tabIndex=[]` removes the control from Tab while preserving
programmatic focus on the native input. In rc-slider, a
`div` without `tabindex` lacks that focus behavior.

In Form, pass `value={form.values.volume}` and
`onValueChange={(value) => form.setFieldValue('volume', value)}`.
FormItem supplies ID, name, label, error, description, and
blur and touched handling. Form rules validate the number.
`required` accepts 0, and `min` and `max` compare numbers. A
native range always has a value. Form focuses the input on
error. Model reset restores `initialValues` and cancels any
unfinished interaction, including when resetting to the same
number.

Native FormData contains a single string number, including
`'0'`. The `form` attribute associates the control with an
external form. Any reset of that form cancels the active
interaction. Unless canceled via `preventDefault`, the binding
receives the original `defaultValue` normalized to the current
bounds and step in the next task without callbacks. A supplied
`value` continues to control the input and its FormData. A canceled
reset retains the current number.

Tooltip follows the visible thumb and opens on thumb hover,
focus, and drag. In single mode the hover boundary uses the
thumb's themed hit area. It expands while hovered and follows
owner updates even when the pointer stays in place.
`alignPoint` uses the point where the pointer enters that area.
`tooltip={{ formatter: (value) => value + '%' }}` sets the format.
The formatter can return any [Tooltip title](./tooltip.md), including
numeric zero, a Snippet, and nested arrays.
`tooltip={false}`, `tooltip={{ open: false }}`, `formatter=null`,
or a `null` formatter result hides the tooltip and description.
`open: true` keeps it visible on an enabled Slider.
Placement and arrow, including `{ pointAtCenter: true }`, and
boolean or object `autoAdjustOverflow` are also supported.
This applies to single mode, the active range tooltip, and all
pinned thumb tooltips. Default placement is `top`, or `right` for
vertical Slider and `left` for vertical RTL. Escape hides the
tooltip while preserving focus and value. The next interaction
can reopen it. Disabled hides the tooltip. Text supplements
the input's `aria-describedby` and preserves FormItem help or
error. Tooltip display does not call numeric callbacks.
[React measurements](../../../tests/browser/fixtures/ant-design-slider-formatted-tooltip-reference.json) ·
[Browser tests](../../../tests/browser/slider/slider-formatted-tooltip.spec.ts)

`tooltip.styles` accepts a slot record or a `({ props })` callback for
`root`, `container`, and `arrow`. Each slot accepts CSS text or a CSS
object and overrides the corresponding `ConfigProvider.tooltip` styles.
`tooltip.color` takes precedence for the container background. The callback
receives the handle's formatted title, open state, resolved Tooltip prefix,
placement, trigger, and delays. Root and arrow styles can update while the
popup is closed. `fresh=true` also keeps the hidden container's content and
styles current. With the default `fresh=false`, the hidden container retains
its last open content and styles.
[React measurements](../../../tests/browser/fixtures/ant-design-slider-tooltip-styles-reference.json) ·
[Browser tests](../../../tests/browser/slider/slider-tooltip-styles.spec.ts)

After mouseup or the end of a captured mouse drag, Slider clears the
tooltip's focus state on the second animation frame. The handle stays
focused. Hover and `open: true` can keep the tooltip visible. A new
focus event supersedes a close queued for the second frame. Tooltip
close actions can still request closure on an outside press. A completed touch
on the range rail uses the element hit at the start of the gesture. The rail
remains outside both pinned tooltips when the gesture moves a thumb under the
contact. A canceled rail touch leaves those tooltips open.
[Focus release comparison](../../../tests/browser/slider/slider-focus-release.spec.ts)
[Outside press comparison](../../../tests/reference/ant-design-slider-tooltip-outside-reference.json)

`tooltip.alignPoint` uses the pointer-entry position for single
and pinned range tooltips. The point stays fixed as the pointer
moves inside the control or the value changes. Another entry
updates the point for that thumb. Focus before the first entry
uses the thumb. The active range tooltip and the shared
`Tooltip.UniqueProvider` panel track the current thumb. Toggling
`alignPoint` updates the open tooltip in place. The inherited
Tooltip trigger controls pointer capture, and its semantic
callbacks receive the requested `alignPoint` value.
[Ant Design 6.6.8 observations](../../../tests/browser/fixtures/ant-design-slider-point-reference.json)

`tooltip.onOpenChange(next)` reports a Tooltip action request. The
owner can accept it by updating `tooltip.open`. Slider also opens
its tooltip on hover, focus, and drag when `open` is omitted.
`trigger`, `showAction`, `hideAction`, and the mouse and focus
delays govern requests. With delegated actions, Escape and an
enabled outside dismissal request closure. A zero-delay hover can
report both the pointer and compatibility mouse events. A delayed
request reads the current `open` and `tooltip.onOpenChange` when its
timer fires. The owner can install the listener during the delay.
[Delayed listener comparison](../../../tests/browser/popup/overlay-delay-owner.spec.ts)

Outside `mousedown` and `contextmenu` run the configured close actions.
Canceling a touch suppresses its outside request. A pinned thumb tap
runs that thumb's touch action. A rail press retains its target if it moves a
thumb underneath the pointer. Native range gestures preserve the applicable
outside requests when they consume the browser's mouse event. The Svelte
shared panel applies enabled outside close actions. The React shared
capture keeps the request log empty.
[Press comparison](../../../tests/reference/ant-design-slider-tooltip-outside-reference.json)

`tooltip.onPopupClick` receives clicks that reach a separate tooltip panel
in single, active range, and pinned range modes. [Popup click rules](./tooltip.md#popup-clicks)

`tooltip.onMouseEnter`, `onMouseLeave`, `onMouseDown`, `onClick`,
`onContextMenu`, `onTouchStart`, `onFocus`, and `onBlur` observe the
single thumb and each pinned range thumb. Their `currentTarget` is the
native range input. The active range tooltip follows the same ownership as
React, where a hidden alignment handle owns its trigger.

Hover callbacks for a single thumb use the native mouse events that cross
its rendered hit area. For pointer-generated presses, the starting point
determines whether a compatibility click belongs to the thumb. The
range drag uses the original `PointerEvent` for `onMouseDown` because
the native gesture cancels the compatibility `mousedown`. The listener
for an in-flight event survives synchronous replacement or removal of the
handle. [React event comparison](../../../tests/browser/fixtures/ant-design-slider-trigger-events-reference.json)

`tooltip.action` sets the base actions for the thumb Tooltip's visibility
requests. Slider still computes its default visibility from hover, focus,
and drag. A supplied `tooltip.open` controls the panel.
[Direct trigger actions](tooltip.md#direct-trigger-actions)

`tooltip.getPopupClassNameFromAlign` adds classes using the handle
tooltip's resolved placement. [Alignment classes](tooltip.md#classes-from-alignment)

`tooltip.stretch` uses the current handle's dimensions for a standalone
tooltip, including a pinned range tooltip. [Sizing rules](tooltip.md#size-from-the-trigger)

`tooltip.popupPlacement` and `tooltip.popupAlign` override the handle
tooltip's placement and alignment. [Direct placement and alignment](tooltip.md#direct-placement-and-alignment)

`tooltip.overlay` accepts content or a `{ render }` producer for single,
pinned range, and active range tooltips. A truthy overlay replaces the
formatted value. A formatter that returns the number `0` displays `0`.
A `null` result from a formatter lets the overlay supply the content.
The same priority applies to a closed single tooltip mounted by `forceRender`.
`fresh` updates its retained content while it is closed.
`formatter: null` keeps the panel closed even when an overlay is supplied.
It also removes the tooltip's accessible description. The overlay can
still make a focus action report an opening request.
`tooltip.popupClassName` and `tooltip.popupStyle` use the direct Tooltip
root overrides. [Root override rules](tooltip.md#direct-popup-root-overrides) ·
[React comparisons](../../../tests/browser/fixtures/ant-design-popup-surface-reference.json)

Use `tooltip.popup` to replace the entire handle tooltip body. Its content
can appear when the formatter returns an empty value. `formatter: null`
keeps the panel closed. [Direct popup body](tooltip.md#direct-popup-body)

A blur with a new focus target handles the close request during the event.
A blur without a target uses the rendered close settings and checks that the
handle is still mounted in a microtask. A removed handle drops its request.
A retained handle keeps the selected delay if the owner changes its options
in `onBlur`. The request then uses the latest callback.
[React blur measurements](../../../tests/reference/ant-design-slider-blur-lifetime.json) ·
[Browser checks](../../../tests/browser/slider/slider-blur-lifetime.spec.ts)

`tooltip.afterOpenChange(next)` runs after the actual transition
of a separate tooltip. A pinned range reports each thumb's
transition. The active range uses one tooltip, and
`Tooltip.UniqueProvider` owns the shared transition.
`tooltip.motion.motionName` selects custom CSS motion. An empty
name, disabled theme motion, or reduced motion settles the
visibility change without animation.
[Slider tooltip reference and event traces](../../../tests/browser/fixtures/ant-design-slider-tooltip-reference.json)

`tooltip.popupMotion` supplies phase callbacks and styles to the handle
tooltip. [Direct popup motion](tooltip.md#direct-popup-motion)

Inside `Tooltip.UniqueProvider`, `tooltip.uniqueContainerClassName` and
`tooltip.uniqueContainerStyle` customize the background for the active handle.
[Shared background overrides](tooltip.md#direct-shared-background-overrides)

`tooltip.destroyOnHidden` works in all three Slider tooltip
modes. Precedence and lazy SSR follow standalone Tooltip.
`tooltip.autoDestroy` overrides this setting for standalone thumb tooltips.
[Direct popup disposal](tooltip.md#direct-popup-disposal)

Content is retained by default. Inside Tooltip.UniqueProvider,
thumbs share the group's panel. `tooltip.unique=false` keeps
separate thumb tooltips. [Tooltip.UniqueProvider](tooltip.md#shared-tooltip-for-multiple-triggers)

`ConfigProvider.theme.components.Slider` applies all 18 upstream
tokens to both modes and orientations. For example,
`railSize: 6` sets a horizontal rail height or vertical rail
width of 6px. Aliases, component algorithms, zero, explicit
`undefined`, and CSS variable prefix are supported. Theme
updates preserve values, DOM, focus, and callbacks. Local
root and semantic styles retain precedence. Focus on the
native input styles the visible handle with upstream tokens.
Native-only themes and input hit areas retain their behavior.
The fixture is `?fixture=slider-theme`. [Slider tokens](../theme-context.md#slider-tokens)
· [SSR tests](../../../tests/package/slider/slider-theme.ssr.test.ts) · [Browser tests](../../../tests/browser/slider/slider-theme.spec.ts)

## Slider range

`range` enables the upstream multiple-handle API from Ant Design
6.6.8 and `@rc-component/slider` 1.1.1. The existing single-value
bindings, normalization, callbacks, native events, and reset
are preserved. [Single-value types](../../../src/lib/slider/slider.types.ts) ·
[Range types](../../../src/lib/slider/slider-range.types.ts)

```svelte
<script lang="ts">
  import { Slider, type SliderRef } from '@woodger/antd';

  let interval = $state([20, 80]);
  let slider = $state<SliderRef>();
</script>

<Slider range bind:value={interval} bind:ref={slider} name="interval"
  ariaLabelForHandle={['Start', 'End']} />
```

Values are sorted into a new copy. The external array is
left intact. Without `value` and `defaultValue`, two handles
start at `min`. `null` and `[]` leave the range empty. Clicking
the track restores two coincident handles in local mode. A
supplied empty value continues to control the range, and removing
the value resumes local control with two handles at `min`. `SliderProps`
describes single callbacks by default. `SliderProps<true>` and
`SliderRangeProps` describe the array. In a direct SSR call,
TypeScript can specify the component as `Slider<true>`.

Range uses rc-slider's alignment by step, marks, and bounds.
`step=null` leaves only marks and endpoints, including `max`.
`dots` adds divisions. Step and marks determine how a handle
position is chosen. Marks accept the same labels and styles as single
mode. The buttons provide keyboard access without submitting the form.
`included` and `track` control the tracks, and the extreme values set the
start and end of the highlight.

`allowCross` defaults to `true`. `pushable` sets a minimum gap
and pushes neighboring handles. `true` uses the step. `disabled`
accepts a boolean or array. Disabled handles stay as fixed
anchors. Any visible disabled handle disables `editable`
and `draggableTrack`. Extra entries in the disabled array are
ignored. `range.draggableTrack` moves the group while keeping
spacing and clamping to the bounds.

`range.editable` adds handles on track clicks and honors
`minCount` and `maxCount`. Delete or Backspace removes the
selected handle. Dragging it more than 130px across the
track marks it for removal. Editable takes precedence over
`draggableTrack`. With `step=null`, whole-track dragging is
disabled. Crossing preserves the dragged handle's identity.
After drag completion and keyboard crossing, focus follows
the new index.

`onChange` receives the sorted array before `bind:value` updates,
and `onValueChange` runs after it. Range calls
`onChangeComplete` on navigation key release and pointer
release with the accepted values, including when the owner
declines the change. Delete emits change
without a separate completion. Clicking a mark completes
immediately. `keyboard=false` blocks movement while retaining
the upstream keyup callback. Native input and change events
are available separately. For range pointer and keyboard
actions, they are dispatched after the DOM updates and have
`isTrusted=false`. Use component callbacks for the number
array.

Each enabled native input submits its own value under the
shared `name`. `FormData.getAll(name)` returns the range.
ID and label association apply to the first input. `form`
supports an external form owner. Native reset restores initial
`defaultValue` with current bounds and removes added handles
in a local range. Without `defaultValue`, local reset returns
to two handles at `min`. A supplied value continues to control
the inputs and their FormData.
A canceled reset retains values. Form and FormItem supply
name, ID, disabled state, description, error, and blur and
touched handling.

`ref.focus()` and `ref.blur()` work in both modes.
`bind:nativeElement` and `ref.nativeElement` give the outer
`div`. Prop changes within either mode preserve the mounted root
and Form's registered instance, including when the owner leaves
`bind:ref` unset. An active range drag keeps its pointer origin through a
synchronous owner value replacement. Later moves keep requesting
values, and release completes with the current owner value.
[React traces](../../../tests/reference/ant-design-slider-root-reference.json) ·
[Browser tests](../../../tests/browser/slider/slider-root.spec.ts)

Unmount clears pointer and touch listeners, capture,
reset timers, and the ref. SSR does not measure DOM, focus
controls, or start callbacks or timers. Light, dark, compact
modes, and the three existing primary colors are set by
ConfigProvider. Direction, reverse, and orientation retain
the upstream physical directions.

`ConfigProvider.slider` sets `class`, `style`, and semantic slots
for both modes. Classes combine. Styles apply in order with
local layers taking precedence. Slots are `root`, `tracks`,
`track`, `rail`, and `handle`. Root styles apply as provider
`styles.root`, provider `style`, local `styles.root`, and local
`style`. Callbacks see input props and resolved `disabled`.
Direct and semantic styles accept CSS text or CSS objects. A
`null` property in an object clears that inline declaration.
Check `props.range` before accessing the numeric or array
value. An explicit nested record replaces the parent settings,
and `undefined` inherits them. Root style follows theme variables
and retains priority on theme updates.

The current `SliderTooltipConfig` retains 12 placements, a
formatter, native popover, and input description. The container
resolves from `tooltip.getPopupContainer`, then
`ConfigProvider.getPopupContainer`, then
`tooltip.getTooltipContainer`. The local getters go inside
`tooltip` for both single and range modes.

A value update or an enabled navigation request resolves the
containers for the mounted thumb tooltips. This includes an unchanged
formatter result, a request at a limit, and a value declined by a
controlled owner. In pinned range mode both tooltips resolve their
containers when one thumb changes. A value completion, visibility
request, or trigger callback can move the tooltips by updating the
owner's DOM. Retargeting moves the native panels with their contents
and keeps the thumb's focus and tooltip description.
[React measurements](../../../tests/reference/ant-design-slider-tooltip-host-observation.json) ·
[Browser comparison](../../../tests/browser/slider/slider-tooltip-host.spec.ts)

The rest of `SliderTooltipProps` remains in the migration audit.
[Slider coverage](../ant-design-porting/status.md)

Local `prefixCls` changes BEM classes for both modes, tracks,
marks and dots, and handles. The empty string and `undefined`
inherit `ConfigProvider.prefixCls` (`ant-slider` by default).
A custom prefix uses a stylesheet from 54 upstream rules,
emitted during SSR. Defaults are scoped to the owner and leave
nearby Sliders unaffected. CSS variables keep the Slider
namespace, and `theme.cssVar.prefix` configures them independently
of BEM classes. Prefix changes preserve DOM, refs, values, focus,
and callbacks.

All tooltips get the original `classNames.root`
`${prefix}-tooltip` with the resolved prefix, including active
and pinned range tooltips. Custom `tooltip.prefixCls` is
independent. `tooltip.rootClassName` adds a class to the popup
alongside the Slider's tooltip class. With the default Tooltip prefix, the original
container min-width reset applies. Native disabled behavior
hides tooltips even at `open=true`, while upstream retains the
forced-open tooltip. RTL comparisons account for the inherited
DOM `dir` set by Svelte ConfigProvider.

The prefix fixture is `?fixture=slider-prefix`.
[SSR tests](../../../tests/package/slider/slider-prefix.ssr.test.ts) · [Browser tests](../../../tests/browser/slider/slider-prefix.spec.ts) ·
[UMD reference](../../../tests/browser/fixtures/ant-design-slider-prefix-reference.json)

The single-mode API fixture is `?fixture=slider-scalar`. Tests
also cover semantic configuration, ARIA, native focus, form and
reset, and the absence of callbacks on mark updates.
[SSR tests](../../../tests/package/slider/slider-scalar.ssr.test.ts) · [Browser tests](../../../tests/browser/slider/slider-scalar.spec.ts) ·
[Official UMD reference](../../../tests/browser/fixtures/ant-design-slider-scalar-reference.json)
