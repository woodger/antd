# Dropdown

```svelte
<script lang="ts">
  import { Button, Dropdown } from '@woodger/antd';

  let open = $state(false);
  let lastAction = $state('');
</script>

<Dropdown
  bind:open
  trigger={['click']}
  menu={{
    items: [
      { key: 'details', label: 'View details' },
      { key: 'export', label: 'Export', disabled: true },
      { key: 'divider', type: 'divider' },
      { key: 'archive', label: 'Move to archive', danger: true }
    ],
    onClick: ({ key }) => { lastAction = key; }
  }}
>
  <Button>Actions</Button>
</Dropdown>
<output>{lastAction}</output>
```

`menu` uses Menu in vertical mode. `menu.items` accepts commands, groups,
dividers, and submenus with `children`. A command key can be a string
or number. The empty string is valid. The first occurrence of a
duplicate key at the same level wins. `label` accepts strings, numbers,
passive Snippets, and nested arrays. A command's `icon` is decorative and
can combine text, numbers, and Snippets. For a Snippet with complex
or nontext content, supply `textValue` for the command's accessible
name and search text. Keep buttons, links, and inputs out of the
label. An empty list displays `ConfigProvider.locale.emptyText`.
[Menu](menu.md)

`openKeys`, `defaultOpenKeys`, and `menu.onOpenChange` control
expansion. `triggerSubMenuAction` selects hover or click.
`menu.getPopupContainer` supplies a separate submenu container.
External submenu panels count as inside for Dropdown focus and
clicks. `menu.activeKey` highlights a row without moving focus.
Selection is off by default. With `selectable`, use `selectedKeys`,
`defaultSelectedKeys`, `onSelect`, and `onDeselect`. Combining
`selectable` and `multiple` keeps Dropdown open after selection.

For navigation, an item supports `href`, `target`, and `rel`, using
an `a` with `role=menuitem` in place of a button. This adapts the
upstream Menu link label without nesting a link in a button.
A disabled link drops `href` and receives `aria-disabled=true`.
Enter and Space activate it. `preventDefault` in a callback cancels
native navigation and menu closing. On anchor navigation, focus
follows the browser. Without `href`, the command keeps its native
button.

`open` supports `bind:open`. `defaultOpen` is read when the component
is created. When `open` is passed without binding, visibility follows
the owner's value, including rejected open or close requests. Without
an external `open`, state is stored separately from input props.
Updating a spread object preserves menu visibility, command DOM,
and focus without callbacks. Updating `defaultOpen` after mount does
not reset state. Removing external `open` retains the original
fallback to the initial `defaultOpen`.

`onOpenChange(open, { source })` reports visibility requests. The
button, hover, Escape, Tab, and outside click pass
`source: 'trigger'`. A request uses the listener current when it
is issued, including when a `bind:open` setter replaces that listener
or removes Dropdown. A delayed hover, focus, or blur reads the listener
when its timer runs. Owner-driven `open` and closing due to `disabled`
do not call the callback. One Escape press sends one close request,
even when the owner rejects it.

`afterOpenChange(open)` runs when the popup has settled after its
opening or closing motion, including owner-driven changes to `open`.
The callback uses the current listener. A rejected request, an
initially closed popup, and an interrupted motion that never settles
produce no completion for that state.

When the closing callback runs, the native popup is already hidden
and its content is still mounted. `destroyOnHidden` removes it after
the callback returns unless `forceRender` keeps it mounted.
[React lifecycle measurements](../../../tests/browser/fixtures/ant-design-dropdown-open-completion-reference.json) ·
[Browser comparison](../../../tests/browser/dropdown/dropdown-open-completion.spec.ts)

`onClick` and the other native trigger callbacks use the authored trigger
as `currentTarget`. Dropdown handles context-menu opening during capture.
Its `onContextMenu` listener runs in the bubble phase after the child.
[Trigger event rules](tooltip.md#trigger-events)

`onOverlayClick(event)` receives the native `MouseEvent` after the
content handles the click. `preventDefault()` remains visible to the
listener. `stopPropagation()` prevents delivery to enclosing overlays.
The click keeps the listener captured before the content runs, including
when a command replaces that listener or removes Dropdown.

Owned popups can deliver clicks from a separate portal. The event's
`currentTarget` is the native surface where it bubbles. For example,
a Select list in a separate portal delivers its click with the list's
popup as `currentTarget`. Passive content clicks leave visibility
under the existing owner and trigger rules.
[React click measurements](../../../tests/browser/fixtures/ant-design-dropdown-overlay-click-reference.json) ·
[Browser comparison](../../../tests/browser/dropdown/dropdown-overlay-click.spec.ts)

On command selection, Dropdown reads `menu.selectable` and
`menu.multiple` after `menu.onClick`. When both are true, it keeps
the panel open. Otherwise, it reports `false` and `source: 'menu'`
before Menu selection events, even if the command callback already
closed the panel. Removing Dropdown during a command still allows
that command's callbacks to finish with the last rendered settings.

Handlers run from the item through its parent submenus, then
`menu.onClick`. `DropdownMenuClickInfo` adds `keyPath` from the item to
the root and `itemData` to the `key` and native `MouseEvent`. The click
handlers for a command receive the same object. `preventDefault`
cancels remaining command handlers, selection changes, and closing.
The owner handles asynchronous operations and errors.
[Ant Design 6.6.8 event order](../../../tests/browser/fixtures/ant-design-dropdown-menu-reference.json)
[Synchronous owner updates](../../../tests/reference/ant-design-dropdown-owner-reference.json)

`trigger` accepts `'hover'`, `'click'`, `'contextMenu'`, or an array
of these, defaulting to `['hover']`. An empty array leaves opening to
the owner. `mouseEnterDelay` defaults to 0.15 seconds and
`mouseLeaveDelay` to 0.1 seconds. With the default action lists,
`hover` closes on pointer leave and `contextMenu` switches the closing
action to `click`. A pending trigger request compares its target with
the current `open` at the deadline.
[Delayed trigger comparison](../../../tests/browser/popup/overlay-delay-owner.spec.ts)

`showAction` and `hideAction` replace the opening and closing actions
independently. Each list accepts `hover`, `click`, `contextMenu`, and
`focus`. An empty list disables that side's trigger actions. Escape
and Tab use the menu's keyboard handling. A `hover` action also handles
touch on a side that has no `click` action.

`focusDelay` and `blurDelay` set the focus opening and closing delays
in seconds, with a default of zero. A focus closing action starts when
focus leaves the trigger, including a move into the popup. If focus is
inside the popup when it closes, Dropdown returns it to the trigger.
[React measurements](../../../tests/browser/fixtures/ant-design-dropdown-trigger-actions-reference.json) ·
[Browser comparison](../../../tests/browser/dropdown/dropdown-trigger-actions.spec.ts)

With `trigger="hover"`, tapping the trigger requests the opposite of
its current visibility once, on `touchstart`. An owner can decline
either request. A tap inside an owned child popup follows the same
dismissal rules as a tap inside the panel. Mouse hover uses the
configured delays.

The click, context-menu, and hover closing actions handle outside `mousedown`
and `contextmenu`. A canceled touch leaves the menu open. With `trigger=[]`
and no closing override, or with `hideAction=[]`, an outside press can move
focus while the menu stays open. Escape and Tab remain available. Native range
sliders and neighboring Tooltip panels may consume `mousedown`. A mouse press
or a completed touch click on those surfaces still reaches the outside handler.
A range thumb can claim focus before a touch is canceled. Moving focus into the
range during that gesture leaves the menu open. A right click can report both
mouse and context-menu requests if the owner keeps the menu open.
[Outside press comparison](../../../tests/reference/ant-design-overlay-outside-press-reference.json)

An owned popup, such as a Select list opened from `popupRender`,
belongs to Dropdown's hover and click area even in a separate portal.
Hover dismissal starts when the pointer leaves the panel and its
owned popups. This also works when both surfaces share a shadow root.
Returning from the child portal to the trigger applies the leave request
before trigger entry. A zero leave delay requests closing immediately.
If the owner closes the popup, trigger entry can reopen it after
`mouseEnterDelay`. Trigger entry with a hover opening action replaces
a pending delayed close.
[Portal interaction reference](../../../tests/browser/fixtures/ant-design-dropdown-owned-popup-reference.json)

When hover is an opening action, returning to an open menu's trigger resolves
the container again. The first opening also sees a host mounted or replaced by
the trigger's hover or context-menu handler.
[Opening gesture comparison](../../../tests/browser/popup/popup-point-container.spec.ts)

`contextMenu` opens the menu on right-click or a keyboard context
menu event. Repeating an opening gesture resolves the container again,
including at the same coordinates and with `alignPoint={false}`.
A point-positioned panel follows the new point. `onOpenChange` reports
the initial opening. If the trigger handler replaces the container,
the open panel carries its draft and text selection. Removing its former
host releases focus, as in React. The default closing action is `click`.
With `contextMenu` in both action lists, a right-click toggles visibility.
With `hover` and `contextMenu` in `trigger`, a scheduled hover open
can finish after the pointer leaves.

Hover leaves current focus in place by default. `autoFocus` also
moves it into the menu on hover, context menu, and owner-driven
opening. In the built-in menu, click, Enter, Space, and ArrowDown
focus the first available command, and ArrowUp focuses the last.
Arrow keys cycle through commands, Home and End go to the
endpoints, and typing searches by prefix. Repeating a letter
cycles through matches, and a one-second pause starts a new
search. Disabled items and dividers are skipped. If there are
no available commands, the menu itself receives focus. Tab and
Shift+Tab close the menu and continue the native Tab order.
Escape and command selection restore focus to the trigger if it
was inside the menu. If the action removes the trigger, the
owner sets the new focus.

The built-in menu uses Menu's keyboard focus rules for entering
submenus, including when `menu.openKeys` is controlled.
[Menu keyboard disclosure](menu.md#keyboard-disclosure)

Pass one native focusable control in `children`, usually Button.
Dropdown connects the first child element to the menu with
`aria-haspopup="menu"`, `aria-controls`, and `aria-expanded`, preserving
the owner's original ARIA attributes. `aria-label` names the panel
and `aria-labelledby` links it to a label by ID. By default its
name comes from the trigger. `class` and `style` apply to the trigger
wrapper. `disabled` inherits from Form and ConfigProvider, and
explicit `false` overrides context. A natively disabled trigger
also leaves the menu closed.

`bind:ref` returns the trigger DOM node itself, including SVG.
It is available after mount, updates with node replacement, and
clears on unmount. After hydration, opening adds `openClassName`
to that node. It defaults to `${prefixCls}-open`. An empty string
disables the added class. `rootClassName` adds classes to the panel.

`prefixCls` is the local Dropdown CSS prefix. The empty string
inherits the shared `ConfigProvider.prefixCls`. Trigger, popup,
arrow, and internal menu classes use that namespace. The
menu appends `-menu`. `menu.prefixCls` overrides it independently.
A trigger Button keeps its own shared prefix. Canonical theme
variables, IDs, and ARIA keep their names. Changing the prefix
preserves the open popover, command DOM, focus, and label
typeahead. The 77 upstream CSS rules exclude motion and the
upstream title's `flex:auto` and are scoped to local and shared
prefixes. The native wrapper, links, reduced motion, and
`bind:open` and callback contracts are preserved. The label's
existing flex and min-width and the popup's explicit `dir`
remain. The reference distinguishes these native details from
Ant Design styles. [Raw reference and public styles.itemContent and root.direction comparisons](../../../tests/browser/fixtures/ant-design-dropdown-prefix-reference.json)

The default submenu arrow uses `ConfigProvider.iconPrefixCls`, mirrors
in RTL, and follows the submenu's disabled color. A down glyph in the
active icon namespace uses the icon size token on a direct Button trigger
with the shared Button prefix.
Changing the icon namespace preserves the focused item and open branch.
[Icon namespace measurements](../../../tests/reference/ant-design-menu-icon-prefix.json)

`classNames` and `styles` accept slot objects or a function of
the current props. `root` styles the Dropdown panel. `item`,
`itemTitle`, `itemIcon`, and `itemContent` apply at all menu levels.
Dropdown supplies these slots in place of `menu.classNames`
and `menu.styles` while preserving the `ConfigProvider.menu`
layer.

`ConfigProvider.dropdown` sets the panel's `class`, `style`,
`classNames`, and `styles`. Semantic styles and the provider's
plain style accept CSS text and CSS objects. Slot classes accumulate. The root
applies the provider's `styles.root`, then its `style`, then
local `styles.root`. Item objects merge by property and carry
explicit clears into the nested Menu. `undefined` inherits the entire setting. An object
in a nested provider replaces it. Provider callbacks get the
effective delays and `autoAdjustOverflow`. Local callbacks
receive input props. Within each layer, `classNames` and `styles` share
one `{ props }` object per merge. Svelte keeps the two layers separate
to preserve these different inputs. Ant Design 6.6.8 shares one
object across both layers.
[Callback order and arguments](../../../tests/reference/ant-design-overlay-semantic.json) ·
[Provider measurements](../../../tests/browser/fixtures/ant-design-dropdown-provider-reference.json) · [Trigger measurements](../../../tests/browser/fixtures/ant-design-dropdown-appearance-reference.json) · [CSS object measurements](../../../tests/browser/fixtures/ant-design-dropdown-css-object-reference.json)

`placement` sets side and alignment, with `top`, `topLeft`,
`topRight`, `bottom`, `bottomLeft`, `bottomRight`, `left`, `leftTop`,
`leftBottom`, `right`, `rightTop`, and `rightBottom`. The default is
`bottomLeft`, or `bottomRight` in RTL. `align` overrides anchor
points, offsets, and overflow rules for the selected placement.
`offset` and `targetOffset` accept numbers and percentages.
`autoAdjustOverflow` defaults to `true`. An object configures
each axis. `false` disables flipping and shifting.

`alignPoint` uses the pointer coordinates when available and defaults
to `true` for `contextMenu`. With click or context-menu closing, a
point-positioned popup closes on window resize or when an ancestor of the
trigger or popup scrolls. This includes its current host in a shadow root.
The menu list can scroll while open. `minOverlayWidthMatchTrigger`
sets the trigger width as the panel's minimum and defaults to
`true` for element alignment. An explicitly supplied `undefined`
disables either option. `styles.root` can set a custom minimum.
`onPopupAlign(popup, align)` receives the panel and resolved points
and offsets before the position is applied.
[React measurements](../../../tests/browser/fixtures/ant-design-dropdown-anchor-options-reference.json) ·
[Browser tests](../../../tests/browser/dropdown/dropdown-anchor-options.spec.ts)

`arrow` defaults to `false`.
`arrow={{ pointAtCenter: true }}` enables the arrow and points it
at the element center or the specified coordinate. Long lists
scroll. The surface uses a native popover, preserves theme
context, and works in Modal. A nested panel inherits its layer
from context. An integer `z-index` in `styles.root` sets it
explicitly. [Nested popup layers](../theme-context.md#layering-nested-panels)

`getPopupContainer` uses the local function or ConfigProvider
fallback. `undefined` inherits the provider. It is called after
the first opening or when preparing the hidden panel via
`forceRender`. A host can mount with the first opening, before or
after the trigger in the template. Authored `popupRender` attachments see
the custom host on first mount, including during `forceRender`, when the
getter can return that host from the committed DOM. Prop updates such as
replacing `menu.items` also resolve the container again.
[Authored mount comparison](../../../tests/browser/popup/popup-mount-host.spec.ts)

A visibility request can resolve a new host while the controlled
`open` value stays the same. This includes a rejected opening request
when `forceRender` has prepared the panel. A repeated request follows a
host mounted or replaced by its callbacks. Dropdown also resolves hosts
after clicks on its content or menu. Keyboard activation picks up changes
made by the command's handlers. A host change from a handler still takes
effect when `preventDefault` cancels the remaining command.

The live menu keeps its rows and selection when it moves. Focus stays
in the menu if its previous host remains mounted. React 6.6.8 remounts
the menu on a host change and restores its initial uncontrolled selection.
[Command and container comparison](../../../tests/reference/ant-design-dropdown-command-container-observation.json)

When the same host getter resolves a new container during a visibility
request, the native panel preserves its draft through the move and through
the next opening. The captured React frames remount it when the host changes.
[Visibility and popup click comparison](../../../tests/reference/ant-design-dropdown-visibility-host-observation.json)

Placement uses clipping boundaries along the portal's DOM ancestry.
The portal's CSS containing block determines the space available
to the menu, including wrapped items, trigger-width stretching, and
relative sizes supplied through `styles.root`. Scale, zoom, rotation,
and perspective carry through to the open panel and its built-in
slides. On scroll, an element-anchored panel follows its trigger
with its content and focus intact. An enabled custom `transitionName` controls
the live transform through native viewport positioning.
[Portal geometry measurements](../../../tests/reference/ant-design-dropdown-portal-geometry-reference.json)

### Panel content and lifecycle

`popupRender` accepts a Snippet or an object with a `render(origin)`
method. Both receive an optional `origin` Snippet. Keep the built-in
menu by rendering `{@render origin?.()}` in a Snippet or including
`origin` in the method's result. The result can contain nested arrays,
Snippets, scalars, or empty content. When `menu.items` is supplied,
including an empty array, `origin` contains the menu. A custom panel
can omit `menu`. Adding or removing `menu.items` while the panel is
open updates `origin`. Controls that the renderer keeps mounted
retain their draft and focus across the update.
A `Menu` added through `popupRender` uses the Dropdown
prefix and `ConfigProvider.menu` settings. Dropdown's item slots
apply to the built-in menu. Panel controls receive the
`Form.Item` status and icon and keep their own values and field
names.

With custom content, a click leaves focus on the trigger when
`autoFocus` is off. `autoFocus` focuses a single
focusable root or Menu. Arrow keys on the trigger move focus to
the menu or a panel element. The trigger points to the panel as
a dialog using `aria-haspopup` and `aria-controls`.

A custom panel first mounts on the client when opened. By
default, DOM and drafts survive close. `destroyOnHidden` removes
content after the exit animation. `forceRender` mounts the hidden
panel ahead of time on the client and keeps it on close, even
with `destroyOnHidden`. Removing `forceRender` before first opening
removes the prepared panel. Enabling `destroyOnHidden` on an
already closed panel also removes its content. A built-in menu without
lifecycle settings keeps its hidden SSR shell.

By default, a retained panel keeps the last renderer, produced values,
and menu items while closed. Changing `fresh` to `true` refreshes its
content while it is hidden, including when `forceRender` prepared it.
Changing `fresh` back to `false` holds the latest content until the next
open. Captures inside mounted Svelte Snippets are reactive.
[Producer comparison](../../../tests/reference/ant-design-popup-render-producer-reference.json) ·
[Optional menu comparison](../../../tests/reference/ant-design-breadcrumb-menu-options-reference.json) ·
[Cache and mounting comparison](../../../tests/browser/fixtures/ant-design-popup-content-cache-reference.json)

`mask` adds a sibling with the default class `ant-dropdown-mask` in the
popup container. `maskClosable={false}` keeps an outside press or context
menu from closing it. `maskMotion` configures the mask's CSS motion.
[Popup mask rules](tooltip.md#popup-mask)

`getPopupClassNameFromAlign` adds classes based on the popup's resolved
placement, including overflow flips. [Alignment classes](tooltip.md#classes-from-alignment)

The panel defaults to a slide animation based on the actual opening side.
`transitionName` sets the base name for the appear, enter, and leave CSS
classes. A nonempty `animation` takes precedence and appends its value to
the resolved Dropdown prefix. For example, `prefixCls="project-dropdown"`
with `animation="pulse"` uses `project-dropdown-pulse-appear-active`
for the active appear phase. Supply the CSS for custom phase names.
An empty `animation` uses `transitionName` or the standard slide when
`transitionName` is omitted. An empty `transitionName` disables motion
with an empty or omitted `animation`.

Theme motion and reduced motion settings apply. Closing removes the panel
from focus and interaction. Changing the animation or local prefix while
open keeps the editor and applies the new name to subsequent phases.
`column.filterDropdownProps` forwards the same settings.
[React comparison](../../../tests/browser/fixtures/ant-design-dropdown-animation-reference.json) ·
[Browser and hydration checks](../../../tests/browser/dropdown/dropdown-animation.spec.ts)

The following references use Ant Design 6.6.8.
[Upstream content scenarios](../../../tests/browser/fixtures/ant-design-dropdown-lifecycle-reference.json) ·
[Menu in a custom panel](../../../tests/browser/fixtures/ant-design-dropdown-replacement-reference.json) · [Animation frames](../../../tests/browser/fixtures/ant-design-dropdown-motion-reference.json)

With an upstream theme, `components.Dropdown` calculates
`paddingBlock`, `zIndexPopup`, and arrow tokens, while aliases set
font, colors, padding, and radii. The internal list has its own
Menu scope, whose aliases supplement Dropdown as upstream.
For example, `components.Menu.fontSize` changes rows and
`components.Menu.itemHeight` leaves `Dropdown.paddingBlock` in effect.
Component algorithms, CSS prefix and hash, zero and undefined
values, and CSS strings are supported. Upstream gap is global
`marginXXS` plus half `sizePopupArrow` with an arrow. Corner
placements use the original `arrowOffsetHorizontal`. Theme
updates preserve DOM, focus, and inline popup positioning.
Native-only styling and existing binding and callback contracts
are preserved.

The context menu and placement measurements cover panel and
arrow geometry, event order, RTL, delays, and dismissal.
[Context menu measurements](../../../tests/browser/fixtures/ant-design-dropdown-context-reference.json) ·
[Placement measurements](../../../tests/browser/fixtures/ant-design-dropdown-placement-reference.json)

Interaction comparisons also cover touch, delayed hover, menu
scroll, and autofocus. [Interaction comparison](../../../tests/browser/fixtures/ant-design-dropdown-interactions-reference.json)

On the first tap with zero hover delays, Ant Design React 6.6.8 opens
on a touch-generated `pointerover` and closes on `touchstart`. Svelte
uses the single request per tap observed with the default React delays.
Mouse hover can open the panel after touch closes it.
[Touch fallback observation](../../../tests/reference/ant-design-dropdown-hover-touch-observation.json)

Built-in Menu measurements cover controlled closing, multiple
selection, and styling. [Menu measurements](../../../tests/browser/fixtures/ant-design-dropdown-menu-reference.json)

Deprecated `Dropdown.Button` is outside the port. Use SpaceCompact
with Dropdown and Button.
