# Typography

`Typography` is a native `article` with typography styles. `component`
changes its tag. `TypographyText`, `TypographyTitle`, `TypographyParagraph`,
and `TypographyLink` correspond to Ant Design's Text, Title, Paragraph, and
Link and add text operations. [Type declarations](../../../src/lib/typography/typography.types.ts)

```svelte
<script lang="ts">
  import { TypographyTitle, TypographyParagraph, TypographyLink } from '@woodger/antd';

  let text = $state('Long article text');
  let expanded = $state(false);
</script>

<TypographyTitle level={2}>Article title</TypographyTitle>
<TypographyParagraph children={text} copyable
  editable={{ onChange: value => { text = value; } }}
  ellipsis={{ rows: 2, expandable: 'collapsible', expanded,
    onExpand: (_event, info) => { expanded = info.expanded; } }} />
<TypographyLink href="/articles" target="_blank">All articles</TypographyLink>
```

Text renders a `span`, Title an `h1` through `h5` (default `h1`),
Paragraph a `div`, and Link an `a`. For a Link with `target="_blank"` and
no `rel`, `noopener noreferrer` is added. `disabled` changes the styling.
Copy, edit, and expand buttons stay interactive, as in upstream. Decorations
wrap the text and actions together. `actions.placement` moves the action
bar to the start or end.

`copyable` accepts `text`, `format`, `icon`, `tooltips`, `tabIndex`, and
`onCopy`. Clicking calls an async producer. Empty `text` uses the upstream
children fallback. HTML is copied as `text/html` and `text/plain`. When
the Clipboard API fails, the document copy fallback is used. Success state
resets after three seconds. A copy already in progress and its callback
can finish after unmount without starting a new timer. Supply
`copyable.text` for rich content. The upstream array fallback joins the
top level and converts element nodes to `[object Object]`.

`editable.editing` controls edit mode. The owner updates children from
the callbacks. The editor receives `editable.text` or string children.
Input removes CR and LF, and saving trims whitespace. Enter calls
`onChange` and `onEnd`, Escape calls `onCancel`, and blur calls only
`onChange`. Plain Enter preserves selected text on keydown and confirms
the draft on keyup. In Ant Design React 6.6.8, the textarea replaces the
selection before confirmation. IME and Enter modifiers are taken into
account. [React measurements](../../../tests/reference/ant-design-typography-edit-confirmation-observation.json)
`triggerType`, `maxLength`, `autoSize`, `tooltip`, `icon`, and `tabIndex`
are supported. `enterIcon={null}` hides the confirmation icon. A custom
`enterIcon` Snippet receives the CSS class as its first argument in place
of React's `cloneElement`. Closing returns focus to the edit icon. The
editor is independent of an enclosing FormItem. On blur without
`relatedTarget`, the connection check runs after Svelte's `tick` so
removing a focused element discards the draft. `bind:nativeElement` is
absent while editing and cleared on unmount.

With no actions or other options, ellipsis uses native CSS. The JavaScript
path measures lines and actions, finds the boundary in UTF-16, and
preserves the suffix and full `aria-label`. It supports `rows`,
`expandable`/`collapsible`, `symbol`, `defaultExpanded`, `expanded`,
`onExpand`, `onEllipsis`, and `tooltip`. `defaultExpanded` is read once.
Text excludes `rows`, `expandable`, and `onExpand`. Set a `style` width
for responsive Text. Link accepts boolean `ellipsis`.

Tooltip measures native overflow on hover and hides over the action bar.
It inherits the trigger and hover delays from `ConfigProvider.tooltip`.
Local options take precedence, including `0` and `trigger=[]`. A nested
tooltip record replaces the parent's record in full. By default,
`trigger=hover` and both delays are 0.1s. It supports `focus`, `click`,
`contextMenu`, and arrays of events. Upstream configuration treats their
actions independently, so leaving hover can close a tooltip opened by
click or focus. Another context-menu event toggles it. An ordinary click
closes it. Local `showAction` and `hideAction` override these actions
independently. `focusDelay` and `blurDelay` are independent of the mouse
delays. The Tooltip reference covers their precedence, touch fallback, and
outside dismissal. [Tooltip](tooltip.md#tooltip)

Canceling an outside touch suppresses the hint's close request.
[Outside press comparison](../../../tests/reference/ant-design-overlay-outside-press-reference.json)

When click is a hide action, pressing the inline mask sends one close
request for a standalone hint. `maskClosable=false` blocks that dismissal.
A focus-only hint waits for blur when an outside press leaves focus on the
text. An inline mask shares the text's native focus boundary.
[React comparison](../../../tests/reference/ant-design-typography-tooltip-mask-reference.json)

A local `focus` trigger closes when focus moves from the text into its
tooltip. With `trigger: ['hover', 'focus']`, blur and pointer leave close
independently, and touchstart toggles the hint through the hover action.
[Focus and hover comparison](../../../tests/reference/ant-design-typography-tooltip-focus-reference.json)

Copy and edit tooltips inherit the same configuration. Copying, the
success title, and entering edit mode retain their normal behavior.
The ellipsis tooltip also accepts `destroyOnHidden`. Closing removes its
content while preserving text measurement and the native shell. Turning
off ellipsis, expanding it in `expandable=true` mode, or clearing the
tooltip title removes the tooltip and cancels pending triggers. Restoring
the tooltip starts from `open` or `defaultOpen` and mounts fresh content.
The Typography element and its ref stay in place. The ellipsis tooltip
accepts `{ title: { render: () => content } }` and reads the result while
the tooltip is closed. [Tooltip content](tooltip.md#tooltip)

With ellipsis enabled, `onOpenChange` reports raw visibility requests
even when the text fits. The tooltip stays hidden until text truncates.
`expandable='collapsible'` keeps the tooltip instance across toggles.
A delayed trigger uses the current visibility owner and listener when
the delay elapses.
Native CSS ellipsis first needs a hover measurement. JavaScript ellipsis
is measured independently of the Tooltip trigger.
[Lifecycle comparison](../../../tests/reference/ant-design-typography-tooltip-lifecycle-observation.json)

Removing `ellipsis.tooltip.open` resets visibility to closed and retains
prepared content according to `destroyOnHidden`. A pending focus request
still waits for `focusDelay`. `afterOpenChange` follows actual visibility
changes. React 6.6.8 also reports `afterOpenChange(false)` when an already
hidden tooltip returns to uncontrolled mode after a rejected open request
or before a pending focus request.
[Visibility and callback traces](../../../tests/reference/ant-design-typography-tooltip-lifecycle-observation.json)

The native trigger callbacks in `ellipsis.tooltip` receive the text
element as `currentTarget`. [Trigger event rules](./tooltip.md#trigger-events)

`ellipsis.tooltip.onPopupClick` receives clicks that bubble to the separate
ellipsis tooltip. [Popup click rules](./tooltip.md#popup-clicks)

Scalar children and arrays provide exact text boundaries for SSR. A
Snippet in an array remains an atomic item. A plain-text children Snippet
is detected through the DOM after mount. During JavaScript truncation and
editing, the original Snippet stays in a hidden `span` to receive updates.
Its full text stays in `textContent`, while the visible truncated text is
available through `innerText`. For precise editing on the initial server
render, use scalar children or `editable.text`. Rich Snippets are opaque
to Typography.

`ConfigProvider.typography` supplies `class`, `style`, and the semantic
`root`, `actions`, `action`, and `textarea` slots. Local layers take
precedence. A callback sees the resolved `prefixCls` and `direction` and
the actual `component`. `locale.typography` and upstream's `locale.Text`
provide action labels. `Text` takes precedence when both are used. Dark
mode, compact mode, RTL, native focus, and original heading margins are
preserved.

Every Typography variant uses a local `prefixCls` or inherits
`ConfigProvider.prefixCls`. An empty value inherits it. The prefix covers
headings, decorations, ellipsis, actions, and the separate editor root.
Changing it preserves DOM, drafts, selection, focus, and copy state. The
theme variable namespace and nested Tooltip prefix remain independent.

The built-in edit, confirm, copy, loading, and copied icons inherit
`ConfigProvider.iconPrefixCls`. An icon prefix change updates a pending
copy and an active editor in place. Authored icons keep their own classes,
and the default confirmation icon keeps its component class for positioning.
[React measurements](../../../tests/reference/ant-design-typography-icon-prefix.json)

`theme.components.Typography` applies `titleMarginTop`, `titleMarginBottom`,
alias overrides, and algorithms to regular text and the editor. Global
tokens, nested, reset, and sibling scopes, and a separate CSS variable
prefix follow upstream. Semantic and local styles keep their precedence.
Theme changes preserve the DOM, editor draft, selection, focus, and any
pending async copy. Without the upstream theme, the previous CSS defaults
apply.

Direct `style` and the `root`, `actions`, `action`, and `textarea`
slots accept CSS text and objects. A property set to `null` clears its
inline declaration, including styles from `ConfigProvider.textArea`.
Local `style` follows the semantic root styles, and multiline ellipsis
sets the line clamp on the content view.
[CSS object measurements](../../../tests/browser/fixtures/ant-design-typography-css-object-reference.json)

Tooltip uses the shared native popover inside the root in place of a
React portal to the body. It supports the 12 shared placements,
`getPopupContainer`, `getTooltipContainer`, color, local popup
`prefixCls` and `openClassName`, and semantic styles. The container
getters follow Tooltip precedence. Callbacks receive the resolved trigger,
delays, placement table, container, and the owner's input `open` value.
`classNames` and `styles` receive the authored `title` and `overlay`
separately and can run before the popup opens, including during SSR.
Provider callbacks also run for the rendered edit and copy buttons.
The popup uses the resolved overlay content and keeps its lazy mount.
[Semantic callback comparison](../../../tests/reference/ant-design-typography-tooltip-semantics.json)

A click or context-menu request can remove the text or disable ellipsis inside
`onOpenChange`. The initiating event still reaches its authored `onClick` or
`onContextMenu` afterward. [React measurements](../../../tests/reference/ant-design-typography-tooltip-owner-reference.json)

A prepared ellipsis tooltip follows container changes made in `onOpenChange`
even when the owner keeps its visibility fixed. A first rejected request can
also pick up a changed DOM marker when the internal visibility state changes.
This includes an open popup, a hidden popup prepared by `forceRender` and a
popup retained after closing. The first container lookup occurs on opening or
when `forceRender` prepares content.

The popup moves with its draft and selection. A focused field keeps focus
while its former container stays mounted.
[React measurements](../../../tests/reference/ant-design-typography-tooltip-request-host-observation.json) ·
[Browser comparison](../../../tests/browser/typography/typography-tooltip-request-host.spec.ts)

Configuration updates preserve popup DOM, input, selection, and focus.
The ellipsis tooltip uses the nearest
`Tooltip.UniqueProvider`. `ellipsis.tooltip.unique=false` keeps its own
panel. Tooltip also defines the animation and lifecycle, the limits of
`fresh` for opaque Snippets, and the behavior with CSS transforms and
scroll containers. [Tooltip contract](tooltip.md#shared-tooltip-for-multiple-triggers)

A separate Typography tooltip with a configured container uses upstream
placement within that container's scroll and clip bounds, including CSS
transforms and `zoom`. The placement applies without `onPopupAlign`.
Position updates preserve the open popup, draft, selection, and focus.
[React measurements](../../../tests/reference/ant-design-typography-portal-geometry-reference.json)
· [Browser comparison](../../../tests/browser/popup/overlay-portal-geometry.spec.ts)

`ellipsis.tooltip.getPopupClassNameFromAlign` adds classes using the
Tooltip alignment result. [Alignment classes](tooltip.md#classes-from-alignment)

`ellipsis.tooltip.stretch` measures the truncated element.
[Sizing rules](tooltip.md#size-from-the-trigger)

`ellipsis.tooltip.popupPlacement` and `popupAlign` override the ellipsis
tooltip's placement and alignment. [Direct placement and alignment](tooltip.md#direct-placement-and-alignment)

`ellipsis.tooltip.popupClassName` and `popupStyle` replace the popup root layers.
[Root override rules](tooltip.md#direct-popup-root-overrides)

`ellipsis.tooltip.popup` supplies a direct replacement for the tooltip body.
The ellipsis Tooltip still opens according to text truncation. [Direct popup body](tooltip.md#direct-popup-body)

`ellipsis.tooltip.popupMotion` configures the phases of the ellipsis tooltip.
[Direct popup motion](tooltip.md#direct-popup-motion)

`ellipsis.tooltip.autoDestroy` controls whether the standalone tooltip body
is released on close. [Direct popup disposal](tooltip.md#direct-popup-disposal)

`ellipsis.tooltip.uniqueContainerClassName` and `uniqueContainerStyle`
configure the background inside `Tooltip.UniqueProvider`.
[Shared background overrides](tooltip.md#direct-shared-background-overrides)

Upstream Ellipsis memoization overlooks prefix and semantic style changes.
Inside a nested provider, copy and edit buttons can retain old classes and lose their
styles. The prefix reference records raw live measurements and a fresh
mount with the same public props. The Svelte implementation updates
action classes with the root. The prefix fixture is
`?fixture=typography-prefix`. [Prefix reference](../../../tests/browser/fixtures/ant-design-typography-prefix-reference.json) ·
[Browser tests](../../../tests/browser/typography/typography-prefix.spec.ts) · [SSR tests](../../../tests/package/typography/typography-prefix.ssr.test.ts)

The CSS object reference records the stale action styles after a style
update. Supplying a new children array with the same text refreshes the
styles on the original React nodes. Svelte applies slot updates to the
action group and buttons directly.

Action width is checked against a DOM and CSS snapshot of Ant Design
6.6.8 in an isolated ShadowRoot. This uses the current browser's fonts
for both sides in Chromium and Headless Shell and preserves the precision
and boundaries of two-line text. [Snapshot](../../../tests/browser/fixtures/ant-design-typography-actions-reference.json)

Ellipsis Tooltip defaults, semantic callbacks, and events are compared
against official UMD scenarios. The reference uses the official UMD's
runtime CSS without static `antd.css`. Native overflow is measured under
`trigger=[]` before recording event sequences. The fixture is
`?fixture=typography-tooltip`. [23 UMD scenarios, 29 frames, and 21 event traces](../../../tests/browser/fixtures/ant-design-typography-tooltip-reference.json)
· [SSR tests](../../../tests/package/typography/typography-tooltip.ssr.test.ts) · [Browser tests](../../../tests/browser/typography/typography-tooltip.spec.ts)

The recipe reproduces 73 upstream CSS rules. [Upstream CSS](../../../src/lib/vendor/typography.css) ·
[Recipe](../../../tools/ant-design-css-recipes.json)

Icons come from `@ant-design/icons-svg` 4.6.0 under the existing MIT
license. [MIT license](../../../src/lib/vendor/LICENSE.ant-design-icons)
