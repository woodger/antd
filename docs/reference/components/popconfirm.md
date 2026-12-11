# Popconfirm

`getPopupContainer` and `getTooltipContainer` pass to Popover
with the same precedence. Changing a prop such as `title` resolves
the container again, even when the getter stays the same.
Hover entry and repeated context-menu opening gestures resolve the container
after the trigger's handlers. This includes a host mounted on the first hover.
Theme context and the action Promise survive moving the popup into the
container. Placement accounts for that portal's clipping and transforms.
When the owner keeps `open` true, a standalone card follows a new host mounted by
`onOpenChange`, `onConfirm`, `onCancel`, or an action button handler.
A declined opening request follows host changes through the same container rules
as Popover once the card has connected to its container.
[Opening gesture comparison](../../../tests/browser/popup/popup-point-container.spec.ts) ·
[Dismissal and confirmation comparison](../../../tests/browser/popup/overlay-dismiss-host.spec.ts) ·
[Controlled visibility comparison](../../../tests/browser/popup/popup-visibility-host.spec.ts)

Trigger and hover delays inherit from
`ConfigProvider.popconfirm`. Local props take precedence. The default
trigger remains `click`. `showAction`, `hideAction`, `focusDelay`, and
`blurDelay` pass to Popover with the same precedence and native limits.
Empty `hideAction` leaves confirm and cancel buttons enabled. Pending
Promise protection and the existing disabled contract are preserved.
`Popover.disabled` and `Popconfirm.disabled` have separate rules.

With the local `['hover', 'focus']` trigger, touchstart toggles the confirmation
through the hover action.
[Touch and focus comparison](../../../tests/reference/ant-design-overlay-focus-dismissal-reference.json)

`alignPoint`, `align`, `builtinPlacements`, and `onPopupAlign` pass to
the outer Popover. The callback receives its DOM. Moving it preserves the
description and buttons. `bind:ref` passes to the same Popover and uses
the shared `PopoverRef`. `forceAlign` preserves pending confirmation and
parked focus. `id`, `forceRender`, `fresh`, and `zIndex` also pass through.
Changing the ID or layer preserves the pending Promise, current content,
and parked focus. The result still follows controlled ownership and
stale-request protection. [Pointer alignment](tooltip.md#position-at-the-pointer) ·
[Nested popup layers](../theme-context.md#layering-nested-panels) · [Custom portal geometry](./tooltip.md#clipped-and-transformed-portals)

`mask`, `maskClosable`, and `maskMotion` pass to Popover. The default mask
class is `ant-popover-mask`. [Popup mask rules](tooltip.md#popup-mask)

`getPopupClassNameFromAlign` supplies classes to the outer Popover.
[Alignment classes](tooltip.md#classes-from-alignment)

`stretch` sets the outer Popover's dimensions from the confirmation trigger.
[Sizing rules](tooltip.md#size-from-the-trigger)

`destroyOnHidden` passes to Popover, including explicit `false`. Removing
the content recreates the description Snippet and buttons next time.
The confirmation controller still guards against an old Promise
settling after close or reopen. With destruction enabled, SSR content
stays lazy even with initial `open` or `defaultOpen`. The native shell,
focus, and ARIA follow the existing Popover rules.

`unique={true}` passes to Popover and joins the confirmation to the
nearest Tooltip.UniqueProvider group. Each confirmation keeps its own
Promise and pending state. If the group moved the panel to another
trigger, completing the previous action updates its owner. The current
card retains its state. [Popover](./popover.md)

Fields rendered in the confirmation body use the same popup context.
They retain the owner's Form defaults and use their own field metadata.
[Popup context](./tooltip.md)

```svelte
<script lang="ts">
  import { Button, Popconfirm } from '@woodger/antd';

  let open = $state(false);

  async function remove() {
    // Send the request and update the data after it succeeds.
  }
</script>

<Popconfirm
  title="Delete this record?"
  description="The record will be removed from the list."
  bind:open
  okText="Delete"
  okButtonProps={{ danger: true }}
  onConfirm={remove}
>
  <Button danger>Delete</Button>
</Popconfirm>
```

`title` is required. `title` and `description` accept strings, numbers,
Svelte Snippets, and nested readonly arrays. An empty title string
disables the card. The title supplies the dialog name and the
description supplies its accessible description.
[Rendering arrays and retaining content](popover.md#title-and-content)

Both properties accept `{ render: () => content }`. Popconfirm calls these
functions when the panel mounts in the browser, on first open or with
`forceRender`. The functions stay deferred during SSR. A retained hidden
panel keeps its last result by default and reads current results with
`fresh`. After `destroyOnHidden` removes the content, the next read waits
for it to mount again.

A function can return `0`, return `true` for an empty section, or omit a
section with `false`, `null`, `undefined`, or `''`. The confirmation buttons
remain available when a function omits the title.
[React measurements](../../../tests/reference/ant-design-popconfirm-producer-reference.json)

`icon` accepts decorative Button content, including nested readonly arrays
of strings, numbers, and Svelte Snippets. `undefined` renders the upstream
filled exclamation circle with the nearest `ConfigProvider.iconPrefixCls`.
The active icon class receives the themed font size, line height, and inline
end margin. Authored icons supply their own classes. The slot renders numeric
zero and hides its content from assistive technology. `null`, `false`, and the
empty string remove the slot. `children` contains one main DOM node, usually a
Button. Its attributes and handlers are preserved.
[React icon measurements](../../../tests/reference/ant-design-popconfirm-icon-prefix.json)

Popover provides click and native button Enter and Space opening,
the 12 Tooltip placements, `arrow`, and `autoAdjustOverflow`. Cancel
comes before confirm in the content. `showCancel=false` hides cancel.
Opening focuses the first accessible control, typically cancel for a
plain description. Tab follows native order. Escape closes the card
and restores focus. Modal, nested Tooltip, themes, compact mode, RTL,
and `prefers-reduced-motion` are supported. The native Popover API is
required.

With upstream ConfigProvider theme settings, aliases apply in
Tooltip, Popover, and Popconfirm order. Popconfirm prepares its own
`zIndexPopup`. A nested standalone Popover uses its own tokens without
Popconfirm aliases. Theme changes preserve a pending confirmation.

`bind:open`, `defaultOpen`, and `onOpenChange(open)` follow the Svelte
model. `defaultOpen` is read once. A supplied `open` controls visibility
while `onOpenChange` reports requests. Releasing a supplied `open` closes
the card and resumes local control. External `open` changes leave
`onOpenChange` uncalled. A pending trigger action uses the current `open`
and `onOpenChange` when its delay elapses. Only the confirm button calls
`onConfirm(event)`. Synchronous completion and a resolved Promise request
closure. Without `onConfirm`, confirmation requests closure directly.
Only the cancel button calls `onCancel(event)`. Escape, outside click,
and another trigger click change visibility through `onOpenChange`
without calling `onCancel`.

Cancel requests closure, calls `onCancel`, and then calls the
compatible `cancelButtonProps.onClick`. The action keeps its
callbacks when the closure request synchronously updates the owner.
Success uses the `onOpenChange` listener captured when confirmation
started, including after a Promise resolves for the same opening.
[React measurements](../../../tests/reference/ant-design-overlay-owner-reference.json) ·
[Chromium](../../../tests/browser/popup/overlay-owner.spec.ts)

`afterOpenChange(open)` reports completed visibility changes for the
outer Popover. `motion.motionName` overrides its default `zoom-big`.
Duration, reduced motion, and content removal order follow Tooltip.
During the measured synchronous owner update on Cancel, React can
report completion before `onCancel`. Svelte reports completion after
the DOM update and the button callbacks.
Setting `disabled` on an open Popconfirm closes the card under the
Svelte contract and calls `afterOpenChange(false)` after closing.
[Tooltip contract](tooltip.md#opening-and-closing-completion)

While the Promise is pending, confirm shows loading and both buttons
are disabled. Repeat activation, Escape, outside click, another
trigger click, and focus leaving keep the card open. External `open`
remains controlled by the owner. Closing, reopening, disabling, and
unmounting invalidate the old result. It leaves a new card and its
loading state intact and does not call `onError`. This protects
Popconfirm state. The `onConfirm` owner manages request cancellation and
data changes.

A synchronous throw or rejected Promise leaves the card open and shows
a safe message with `role=alert`. `onError(error)` receives the original
error as `unknown`. Technical details are withheld from the message.
Retrying clears it. Set the message with `locale.confirmErrorText`.

`okText` and `cancelText` accept Button content, including nested arrays.
The same applies to the icons in `okButtonProps` and `cancelButtonProps`.
With `fresh={false}`, a closed panel retains the last values of the array
entries, including nested entries. Captures inside mounted Snippets remain
reactive. With `fresh`, hidden arrays update immediately.
[React reference](../../../tests/browser/fixtures/ant-design-button-content-reference.json)

For `null` or `undefined`, labels come from
`locale.popconfirm` and then the shared locale. Empty strings and
`false` leave labels empty. `0` renders as a number. React 6.6.8 uses
the locale label for those three values. `ruRU` and `enUS` are supported,
and a partial locale inherits from ConfigProvider.

`okType="danger"` selects Button's danger palette. `okButtonProps` sets
final `type`, `danger`, `color`, and `variant` according to Button rules.
Both buttons accept size, disabled state, attributes, and handlers.
`onclick` runs before the action and can cancel it using
`preventDefault()`. Without `onclick`, the compatible `onClick` runs
after the action. It receives the event immediately after starting the
Promise or closing synchronously. The native button gets
`type="button"`, and Popconfirm controls loading.

`disabled` inherits from Form and ConfigProvider. Explicit
`disabled={false}` overrides inheritance. Disabled hides the card and
blocks its actions while retaining the owner's `open`. The original
trigger stays mounted and this prop leaves its own disabled state intact.
[React variants and callback order](../../../tests/browser/fixtures/ant-design-popconfirm-action-content-reference.json) · [Svelte tests](../../../tests/browser/popconfirm/popconfirm-action-content.spec.ts)

With `href`, an action renders a Button link and passes it `target`
and `rel`. In `onclick` and `onClick`, `event.currentTarget` is
`HTMLAnchorElement` for a link and `HTMLButtonElement` for a button.
Conditional `href` produces their union. Template types are inferred
from props. For explicit typing, use `PopconfirmProps<string>` to
specify the confirm URL in the first type parameter and the cancel
URL in the second. In programmatic SSR, the type can be supplied on
the component, for example `render(Popconfirm<string>, { props })`.
Local semantic callbacks receive their instance's action types.
`ConfigProvider.popconfirm` applies to both buttons and links, so
its callback sees both.

The browser follows a link after the original click handlers. While
pending, Popconfirm removes `href` from both links, removes them from
the Tab order, and moves focus into the card. React 6.6.8 keeps
`href` and `tabindex` on both links while pending.
[React measurements](../../../tests/browser/fixtures/ant-design-popconfirm-action-links-reference.json) · [Svelte tests](../../../tests/browser/popconfirm/popconfirm-action-links.spec.ts)

Popconfirm passes native trigger callbacks to Popover. The authored
trigger is their `currentTarget`. [Trigger event rules](tooltip.md#trigger-events)

`popupClassName` and `popupStyle` pass through to the Popover root.
[Root override rules](tooltip.md#direct-popup-root-overrides)

`popup` supplies the entire confirmation body, including any author-defined
actions. It replaces the standard heading, description, and buttons.
[Direct popup body](tooltip.md#direct-popup-body)

`popupMotion` goes to the Popover surface. [Direct popup motion](tooltip.md#direct-popup-motion)

`autoDestroy` controls disposal of the confirmation body through Popover.
[Direct popup disposal](tooltip.md#direct-popup-disposal)

`popupPlacement` and `popupAlign` pass through to Popover.
[Direct placement and alignment](tooltip.md#direct-placement-and-alignment)

`uniqueContainerClassName` and `uniqueContainerStyle` also pass through
to the shared Popover background. [Shared background overrides](tooltip.md#direct-shared-background-overrides)

`onPopupClick(event)` receives a native `MouseEvent` when it bubbles
to the panel root or a separately portaled child popup. Content handlers,
including confirm and cancel, run earlier. `event.currentTarget` is
the physical popup surface. `preventDefault()` lets it bubble and
`stopPropagation()` stops it. In a shared `Tooltip.UniqueProvider`
panel, the current owner receives the event. Ant Design React 6.6.8
loses the shared panel callback.
[React measurements](../../../tests/browser/fixtures/ant-design-popconfirm-popup-click-reference.json) ·
[Svelte tests](../../../tests/browser/popconfirm/popconfirm-popup-click.spec.ts) ·
[Owned portal tests](../../../tests/browser/popup/owned-popup-click.spec.ts)

The card has `role=dialog`, a name from `title`, and a description
from `description`. The trigger retains any `aria-describedby` and
links to the card with `aria-controls` and `aria-expanded`. While
pending, the card gets `aria-busy`. Focus from disabling buttons
stays on its content. `class` and `style` apply to the trigger
wrapper, as in Popover. Closed card content remains mounted. The
error state resets on a new open.
Popup `styles` and provider `style` accept CSS text and CSS objects,
including the confirmation title, description, and icon slots.
[Semantic slots](tooltip.md#configprovider-and-semantic-slots)

Popconfirm supports click opening and all 12 Tooltip placements,
as well as hover, focus, context menu, and independent action props.
Hovering, tapping, or selecting from a portaled list opened by its
content keeps Popconfirm open, including when `unique={true}` uses the
shared panel. A touch dismissal allowed by the configured actions
issues one close request. Canceling an outside touch suppresses the request.
[Pointer measurements](../../../tests/browser/fixtures/ant-design-overlay-owned-popup-reference.json) · [Touch measurements](../../../tests/reference/ant-design-overlay-touch-portal-observation.json)
[Outside press comparison](../../../tests/reference/ant-design-overlay-outside-press-reference.json)
