# Menu

Menu displays commands, groups, and submenus with keyboard support.

`prefixCls` sets the local namespace for Menu, items, groups, dividers,
and submenus. The empty string inherits `ConfigProvider.prefixCls`.
Popup and inline lists keep the same prefix. Typography selectors
use their own shared namespace. Canonical variables, the link reset,
and theme `@scope` boundaries are preserved. The templates contain
201 base rules and 77 scoped theme rules. Motion rules are provided
separately. Prefix changes preserve root, item, and title DOM,
selection and open state, refs, IDs, and focus.

The upstream dashed Divider omits its owner's local prefix. Svelte
inherits the resolved Menu prefix and retains dashed styling.
An individual Divider has no independent `prefixCls`.
[Raw measurements and public per-divider prefixCls comparisons](../../../tests/browser/fixtures/ant-design-menu-prefix-reference.json)

```svelte
<script lang="ts">
  import { Menu, type MenuItemType } from '@woodger/antd';
  let selected = $state<string[]>(['overview']);
  let opened = $state<string[]>(['guides']);
  const items: MenuItemType[] = [
    { key: 'overview', label: overview },
    { key: 'guides', label: 'Guides', children: [
      { key: 'setup', label: 'Setup' },
      { key: 'forms', label: 'Forms' }
    ] }
  ];
</script>

{#snippet overview()}<a href="/overview">Overview</a>{/snippet}
<Menu {items} mode="inline" selectedKeys={selected} openKeys={opened}
  onSelect={info => { selected = info.selectedKeys; }}
  onDeselect={info => { selected = info.selectedKeys; }}
  onOpenChange={keys => { opened = keys; }} aria-label="Navigation" />
```

`items` accepts `MenuItemType`: an ordinary item, a submenu with
`children`, `type='group'` with `label` and `children`, `type='divider'`
with `dashed`, or `null`. Items and submenus need stable keys.
Numeric keys are converted to strings for selection, expansion, and
events, and the original value stays in `itemData`. The `label` of
an item, group, or submenu accepts strings, numbers, Snippets, and
nested arrays. `null`, `undefined`, and booleans produce an empty
label. `extra` and the leading `icon` accept the same structured
content. Text, numbers, and arrays are rendered directly. A leading
Snippet receives the existing icon style slot. `extra` uses the
extra slot for zero and authored arrays, including an empty array.
Items support `disabled`, `danger`, `title`, `class`, and
`style`. Submenus also support `theme`, `popupClassName`, and
`onTitleClick`. Groups add no indentation level and are excluded
from `keyPath`. Item `data-*` attributes pass to its `li`, with
internal Menu markers taking precedence. `ConfigProvider.direction`
sets direction independently of the rc-menu `direction` prop.

A submenu's `theme` affects only its own popup. A deeper submenu
without a theme uses root Menu's theme. For native popovers, CSS
`@scope` further limits light and dark rules so the parent theme
does not spill into a nested popup. Base unscoped rules remain for
browsers without `@scope`.

## Styles and icons

`ConfigProvider.menu` supplies shared `class`, `style`,
`classNames`, `styles`, and `expandIcon`. In a nested provider,
`undefined` inherits the settings. An explicit object, including
`{}`, replaces them in full.

`classNames` and `styles` accept an object or a callback receiving
`{ props }`. `props.theme` defaults to `light`, and
`props.inlineCollapsed` accounts for LayoutSider. Both callbacks receive
the same props object. In a standalone Menu, `mode` and `selectable` are
own properties with value `undefined` when omitted. The list applies
its default mode and selection behavior after these callbacks.

Menu has the following slots.

- `root` styles the root list. Semantic root classes and
  `rootClassName` also apply to popup surfaces.
- `item`, `itemIcon`, and `itemContent` style the first-level item,
  icon, and content.
- `itemTitle` and `list` style a first-level group title and list.
- `subMenu` provides the same slots for items and groups within a
  submenu. An expandable branch's title icon uses the shared
  `itemIcon` at any depth.
- `popup.root` styles the submenu popup surface. For classes,
  `classNames={{ popup: 'navigation-popup' }}` is also accepted.

Provider and instance classes combine. `style`, `popupStyle`, and
the semantic styles accept CSS text or CSS objects. Flat slot objects
merge by property. Root styles apply in this order.
`provider.styles.root`, `provider.style`, `styles.root`, and `style`.
Local `item.style` overrides the semantic item style. Local
`subMenu.*` and `popup.root` replace the matching provider slot
in full. Surface `styles.popup.root` applies after the branch's
`popupStyle`. In a CSS object, an empty property value clears an
earlier declaration. A flat CSS object at `styles.popup` has no
effect on the popup. Use `styles.popup.root` for the surface.
[CSS object measurements](../../../tests/browser/fixtures/ant-design-menu-css-object-reference.json)

```svelte
<script lang="ts">
  import { ConfigProvider, Menu, type MenuExpandIconInfo, type MenuItemType } from '@woodger/antd';

  const items: MenuItemType[] = [
    { key: 'docs', label: 'Documentation', children: [{ key: 'api', label: 'API' }] }
  ];
</script>

{#snippet expand(info: MenuExpandIconInfo)}{info.isOpen ? '−' : '+'}{/snippet}
<ConfigProvider menu={{ classNames: { item: 'navigation-item' }, expandIcon: expand }}>
  <Menu {items} mode="inline" styles={{ subMenu: { item: 'font-weight: 600' } }}
    aria-label="Documentation sections" />
</ConfigProvider>
```

`expandIcon` accepts text, numbers, nested arrays, a Snippet, or
`{ render: (info) => content }`. The Snippet and the `render` callback
receive `MenuExpandIconInfo`, which includes branch data, `eventKey`,
`isSubMenu`, `isOpen`, and `disabled`. A branch override is inherited by
its descendants. `false` hides the icon throughout that branch.
An explicit `null` hides the current branch's icon and leaves descendants
on their inherited setting. This preserves the native behavior of `null`.
The original Ant Design delegates branch nulls to an inherited icon.

For Menu and provider settings, a local Snippet, renderer, `false`, or
`null` takes precedence. A provider setting in one of those forms takes
precedence over local direct content. With no local prop, ordinary menus
use the provider and Dropdown uses its own arrow. Direct `0`, `''`, and
`true` use the default arrow, and an empty array suppresses the arrow.
A renderer uses its return value as content, including `0` and empty
results. In horizontal mode, the first-level title has no expand icon.
[Expand icon measurements](../../../tests/browser/fixtures/ant-design-menu-expand-content-reference.json)
[State-driven icon measurements](../../../tests/reference/ant-design-menu-icon-render-reference.json)
[Ant Design 6.6.8 measurements](../../../tests/browser/fixtures/ant-design-menu-config-reference.json)

## Selection and keyboard navigation

`selectedKeys` and `openKeys` set controlled state.
`defaultSelectedKeys` and `defaultOpenKeys` are read at creation for
uncontrolled state. Selection defaults to single, with
`selectable=true` and `multiple=false`. `onClick` runs on the item,
its submenus from nearest to root, and Menu before `onSelect` or
`onDeselect`. The event info contains `key`, leaf-to-root `keyPath`,
`domEvent`, and `itemData`, a shallow copy of the original item.
Selection info adds `selectedKeys`. The deprecated React instance
`info.item` is absent. Reactivating a selected single item keeps
`[key]` and calls `onDeselect`, as in rc-menu 1.5.0. Multiple mode
removes the selected key. `selectable=false` keeps `onClick` and
popup dismissal without changing selection.

As a command reaches an attached submenu or Menu, it uses the
handlers current for that part of the path. If the owner removes
the Menu or hides its Dropdown, the running command keeps the last
rendered handlers. The root `onClick`, selection, and automatic
submenu closing use the same settings. A change made by the root
`onClick` applies to the next command while the current one finishes
with its original selection and `onOpenChange` handlers. Controlled
keys still determine the rendered selection and open submenus.
[Ant Design 6.6.8 callback traces](../../../tests/reference/ant-design-dropdown-owner-reference.json)

### Hover

`onMouseEnter` and `onMouseLeave` on an ordinary item apply to the
row. On a submenu, they apply to the entire branch, including
lists in separate popup containers. `onTitleMouseEnter` and
`onTitleMouseLeave` apply only to the title button. Disabling an
item or title disables its handlers. Branch-wide events remain
available on a disabled submenu.

The handler receives `{ key, domEvent }`. The key is always a string.
`domEvent` is a native `MouseEvent`, with `currentTarget` pointing
to the row or title button during the call. Moving from the title
to its submenu preserves branch hover, including with an open
ShadowRoot. [React 6.6.8 measurements](../../../tests/browser/fixtures/ant-design-menu-hover-portal-reference.json)

`mode` defaults to `vertical` and supports `horizontal` and
`inline`. Hover opens popup submenus. A tap toggles a hover-triggered
submenu immediately.
`triggerSubMenuAction='click'` toggles them by click. Inline
expands on click regardless of this prop. `subMenuOpenDelay` and
`subMenuCloseDelay` are in seconds and both default to 0.1 as in
rc-menu 1.5.0 at runtime. Ant Design's table lists an open delay
of 0. Mouse and pen hover use those delays after touch as well.
Moving between a submenu, its descendants, and a popup opened
from its content keeps the pointer inside the branch. Entering
an already open branch preserves the order of `openKeys`.

A click-triggered popup or a tap on a hover-triggered title requests
`openKeys` before calling `onTitleClick`, including inside Dropdown.
An inline title calls
`onTitleClick` first. Menu captures the toggle direction at the
start of that click and applies it to the latest `openKeys`. If the
handler already supplied the requested keys, Menu skips the duplicate
request. If it removed Menu, the request uses its last rendered settings.

The React 6.6.8 captures show a submenu reopening after a touch selection
closes its ancestor or Dropdown. Svelte sends one closure request and leaves
the branch closed. The captures also record React ignoring subsequent mouse
hover on a title after touch. [Touch comparison](../../../tests/reference/ant-design-menu-touch-reference.json)

### Keyboard disclosure

Keyboard disclosure updates `openKeys` without `onTitleClick`.
The `onkeydown` handler that was active when the key was pressed
receives the native event after the open request. Removing Menu
during the request cancels pending focus work. A single selection
closes all popup submenus, while multiple selection keeps them open.
Closing an inline submenu preserves descendant `openKeys`, and closing
a popup removes them.
[Ant Design 6.6.8 submenu traces](../../../tests/reference/ant-design-menu-disclosure-reference.json)

When a key opens a popup submenu, Menu looks for the first available
command after five animation frames and moves focus on the following
frame. It resolves the submenu's container before moving focus.
The owner can commit controlled `openKeys` during that window.
If the owner declines the request, focus stays on the title. Later
navigation with a focus target supersedes the pending move. A parent
arrow at the root leaves it pending.
[Ant Design 6.6.8 keyboard focus traces](../../../tests/reference/ant-design-menu-keyboard-focus-observation.json)

### Horizontal overflow

In `horizontal` mode, Menu keeps items that fit in the row. An
ellipsis button opens the rest in their original order. Changes
in width, items, or indicator size recalculate the row.
`disabledOverflow` disables this behavior. Changing it preserves
`openKeys` without emitting `onOpenChange`.

`overflowedIndicator` accepts text, numbers, Snippets, and nested arrays. An
omitted prop uses the Ant Design ellipsis in the `ConfigProvider.iconPrefixCls`
namespace. Explicit `undefined`
renders `...`, and `null` and `false` leave its button without visible
content. `overflowedIndicatorPopupClassName` styles the submenu
surface.

The overflow submenu key in `openKeys` is `rc-menu-more`. A moved
item's `keyPath` ends with that key. On collision, the user key
is kept and a hyphen is appended to the internal key until it
is free. A moved first-level item uses first-level semantic styles.

During SSR, all items stay in the row and the indicator stays
hidden until measurement. Once measured, items that do not
fit remain mounted for measurement and are excluded from
navigation. When narrowing hides a focused item, Menu moves
focus to the open submenu or its button. When space increases,
focus returns to the same item in the row. At very small positive
widths, the submenu keeps all items.
[Ant Design 6.6.8 measurements](../../../tests/browser/fixtures/ant-design-menu-overflow-reference.json)

Changing `disabledOverflow` uses the same focus rules. When the
focused ellipsis button is removed, focus moves to the first enabled
item. In React 6.6.8, disabling overflow with either a command in the
popup or the ellipsis button focused moves focus to the document body.
[Runtime toggle measurements](../../../tests/reference/ant-design-menu-overflow-toggle-reference.json)

`inlineIndent` defaults to 24px. `inlineCollapsed` changes inline
mode to vertical. If omitted, `LayoutSider.collapsed` is used.
Switching to a popup mode requests `onOpenChange([])` while the
previous mode is still rendered. The new mode and local open keys
commit together, which avoids mounting popups for discarded keys.
Returning to inline restores the local keys cached from key changes
in inline mode. Controlled `openKeys` continue to determine which
submenus are open, including when the owner rejects the reset.
A first-level item without an icon shows its first character and
retains its full accessible name.
[Ant Design 6.6.8 mode traces](../../../tests/reference/ant-design-menu-mode-reference.json)

Submenus mount on first opening. `forceSubMenuRender` mounts
them ahead of time, keeping closed popups hidden in horizontal
mode as well. Inline mode hides retained DOM through `hidden`.
Popups use a native popover and shared positioning. A side submenu
aligns to the top of its title. A horizontal popup aligns to
the bottom left, or bottom right in RTL. The surface flips or
shifts within the viewport. A mouse press or context menu
outside the branch requests dismissal. A canceled touch leaves
it open. Presses in owned popups belong to the branch, and a
disabled submenu ignores outside dismissal. Outside requests
follow the order in which popups were first mounted, with
first-level panels ahead of descendants mounted together. When
the owner accepts a parent's dismissal, its descendant keys
close with it. Escape inside a popup closes the current level
and returns focus to the parent. Unmount clears timers, listeners,
and animation frames. In React 6.6.8, a closed Dropdown can leave
controlled submenus visible in external containers. Svelte hides
those panels when Dropdown closes.
[Ant Design 6.6.8 press and hover traces](../../../tests/reference/ant-design-menu-outside-press-reference.json)

### Submenu motion

Inline lists expand with height and opacity transitions. An
initially open inline submenu occupies its full height immediately.
First-level horizontal and overflow popups use `slide-up`.
Side and nested popups use `zoom-big`. The first open of a lazy
popup goes through `appear`, and later openings use `enter`.

`motion` accepts `MenuMotion` and replaces default motion for
all submenus. The Ant Design map overrides input
`defaultMotions`. Handlers receive the surface element.
`on*Prepare` can return a Promise, while `on*Start` and
`on*Active` can return a CSS string or style object. Positioning
manages popup preparation for `appear` and `enter`.
`motionDeadline` sets a deadline from the start of the active
phase. Returning `false` from `on*End` waits for another event.
[MenuMotion type](../../../src/lib/menu/menu-motion.types.ts)

On close, the list remains in the DOM until `leave` ends and
is excluded from keyboard navigation. Mode changes preserve
the geometry of an exiting surface. `theme.token.motion=false`
and `prefers-reduced-motion: reduce` disable CSS phases. Quick
reopening and unmount invalidate pending frames and previous
preparation results.
[Ant Design 6.6.8 measurements](../../../tests/browser/fixtures/ant-design-menu-motion-reference.json) · [Browser tests](../../../tests/browser/menu/menu-motion.spec.ts)

### Tooltips in collapsed menus

Collapsed Menu shows a Tooltip on item hover. The tooltip opens
on the right in LTR and on the left in RTL. A first-level item
shows its label and `extra`. A nested item's content comes from
`title` or `tooltip.title`. `title` can contain nested content. A string
`title` also becomes the row's HTML attribute. `title={false}` removes an item's tooltip if Menu
has no shared content. `tooltip={false}` disables tooltips for all
items.

A `tooltip` object takes Tooltip settings including trigger events,
`placement`, `open`, slots, `getPopupContainer`, and
`getTooltipContainer`. The selected getter receives the `li` itself.
The Menu class is added to the tooltip's semantic
root. Semantic callbacks run during SSR and before the popup
opens. For an expanded row, they receive `title: null`,
`open: false`, and the authored `overlay`. Collapsing supplies
the row's tooltip title. [Semantic callback comparison](../../../tests/reference/ant-design-native-tooltip-semantics.json)

Inside a collapsed LayoutSider, tooltips also work with
`inlineCollapsed={false}`. [Tooltip](tooltip.md)

Expanding hides the open tooltip and cancels pending hover.
`forceRender` retains the hidden surface without a label. Click
first requests Tooltip visibility, then calls Menu handlers.
Svelte sends one close request when the pointer leaves a controlled
tooltip. React 6.6.8 sends two, via `pointerleave` and `mouseleave`.
[Basic measurements](../../../tests/browser/fixtures/ant-design-menu-tooltip-reference.json) · [Configuration measurements](../../../tests/browser/fixtures/ant-design-menu-tooltip-options-reference.json)

### Submenu popup placement

A popup submenu adds 50 to its inherited layer. `popupStyle` and
`styles.popup.root` can set a custom `z-index`.
[Nested popup layers](../theme-context.md#layering-nested-panels)

After clearing an authored `maxWidth`, the Svelte popup restores its
viewport width limit. Ant Design 6.6.8 clears the inline declaration.

`builtinPlacements` on Menu replaces built-in positions by name.
First-level horizontal submenus and overflow use `bottomLeft`.
Side and nested submenus use `rightTop`. RTL mirrors side points.
Each supplied entry replaces the position in full. It can set a
pair of `points`, `offset` and `targetOffset` in pixels or
percentages, and `overflow` rules for flipping and shifting at
the edge.

`popupOffset` on a branch supplies a pixel pair `[x, y]` and
overrides only the chosen placement's `offset`. An omitted
coordinate is zero. An empty array resets both. Explicit coordinates
from `popupStyle` or `styles.popup.root` take precedence. These
options also apply to collapsed menus. They are unused for
expanding a list within an inline tree.

With a map or offset, Menu uses Ant Design's calculation for the
dimensions of its own title and panel. When an open submenu
updates, the new map immediately selects the class from the latest
points. Coordinates are recalculated on the next geometry change,
scroll, resize, or opening. [Ant Design 6.6.8 measurements](../../../tests/browser/fixtures/ant-design-menu-popup-alignment-reference.json)

A local or inherited `getPopupContainer` supplies clipping bounds
for submenu placement. A horizontal submenu can open above the
trigger in a scroll container and move below it as the trigger
scrolls into view. In a scaled, zoomed or transformed container,
Menu measures the portal's CSS coordinate space, including the
minimum width of horizontal panels. The native popover keeps its
node and focus while the geometry changes. The default native
gap still applies without a Source theme or placement override.
The measured placement supports the built-in SlideUp and ZoomBig
animations. An enabled custom `motionName` keeps viewport
positioning so its CSS can animate the surface transform.
[Portal geometry measurements](../../../tests/reference/ant-design-menu-portal-geometry-reference.json)

### Trailing item icon

`itemIcon` supplies content after the label and `extra`. At Menu
level it applies to all items, including overflow items. On a
submenu it applies to descendants. `undefined` and `null` inherit
the parent setting. `false` disables the icon in a branch. An empty
item value, including `false` and 0, uses the branch setting.

Supply text, numbers, a nested content array, a Snippet, or
`{ render: (info) => content }`. The Snippet and the `render` callback
receive `MenuItemIconInfo`, including item data, its string `eventKey`,
and current `isSelected`. A renderer's result occupies its slot, so it
can return `0` or leave the slot empty independently of the inherited
icon. `icon` remains before the label, and `expandIcon` applies to the
submenu title.
[Ant Design 6.6.8 measurements](../../../tests/browser/fixtures/ant-design-menu-item-icon-reference.json)
[State-driven icon measurements](../../../tests/reference/ant-design-menu-icon-render-reference.json)

The structured content checks cover leading and trailing icons, extras,
collapsed titles, overflow commands, and Dropdown icons in LTR and RTL.
They also cover focus, keyboard activation, and the original values in
`itemData`. [Ant Design 6.6.8 measurements](../../../tests/browser/fixtures/ant-design-menu-content-reference.json)

Menu applies its icon size and spacing tokens to authored glyphs in the
active `ConfigProvider.iconPrefixCls` namespace, including in collapsed
menus and submenu portals. Authored glyphs supply their own classes.
[Icon namespace measurements](../../../tests/reference/ant-design-menu-icon-prefix.json)

### Submenu popup content

`popupRender` on Menu supplies popup branch content, including
overflow. It accepts a Snippet or an object with a `render(origin, info)`
method. Include `origin` in the result to retain the original list.
A branch's `popupRender` takes precedence for that branch.
Nested branches use their own setting or Menu's setting. Ordinary
inline expansion keeps the default markup. `inlineCollapsed` uses
the popup setting.

```svelte
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Menu, type MenuPopupRenderInfo } from '@woodger/antd';
</script>

{#snippet popup(origin: Snippet<[children?: Snippet]>, info: MenuPopupRenderInfo)}
  <section>
    {#if typeof info.item.label === 'string'}<strong>{info.item.label}</strong>{/if}
    {@render origin()}
  </section>
{/snippet}

<Menu popupRender={popup} items={[
  { key: 'projects', label: 'Projects', children: [{ key: 'new', label: 'New project' }] }
]} />
```

`info.keys` contains the root-to-branch path. `info.item` contains
branch data, its `eventKey`, and immediate rows in `children`. To
change row order, pass `origin(rows)` a Snippet that renders them
via `{@render info.renderItem(child)}`. A full replacement can put
those rows in its own `ul`. An empty result leaves a popup without
rows. A producer can also return text, a number, a Snippet, or a nested
array of content.

Rows retain roles, selection, event paths, and `findItem`. Submenu
entry keys, Up and Down, and Home and End follow the rendered row
order. Fields and buttons beside the list retain normal key
handling. `aria-controls` points to the custom popup surface.
Content mounts with that surface and persists after close.
`forceSubMenuRender` mounts it ahead of time.
[Upstream measurements](../../../tests/browser/fixtures/ant-design-menu-popup-render-reference.json) ·
[Producer comparison](../../../tests/reference/ant-design-popup-render-producer-reference.json)

`getPopupContainer` sets an `HTMLElement` or `ShadowRoot` for each
submenu popup. Omitting the local prop uses
`ConfigProvider.getPopupContainer`. An explicit
`getPopupContainer={undefined}` disables inheritance as in the
Ant wrapper. The getter receives the native title button. React
passes a `div`. Without a getter, native placement applies.
Ordinary inline lists skip the getter. With `forceSubMenuRender`
and a getter, hidden popup copies of inline submenus are also
created without replacing main list refs. A getter declaring a
parameter waits for the DOM title. The first popup attachments run
inside the resolved container. With forced rendering, a zero-arity
getter can first receive `undefined`. If that call returns `body`
and the trigger later resolves a different host, content mounts in
each host in order. SSR skips the getter. A new function returning
the same container preserves DOM, drafts, selection, and focus.
An open submenu resolves the container again when its items,
active item, or branch hover change, and when the branch receives
a disclosure request. This includes
requests to close a submenu the owner keeps open through `openKeys`.
Changing the open keys refreshes every mounted branch, including
siblings and retained hidden panels. Title and item hover handlers
can change those hosts in the owner's DOM update. Remounting a row
under a stationary pointer preserves its logical hover. Moving away
and returning produces the next `onMouseEnter` event.

Changes to the rendered selection refresh every open branch, including
updates to controlled `selectedKeys`. A rejected selection keeps the
existing host when the getter's result has changed independently of
Menu. Command and `onOpenChange` callbacks can also mount a new host
through an owner update while both sets of keys stay controlled.
A different container remounts the popup content as React does.
Selection stays with Menu, while drafts local to the popup start fresh.
On host change an already hidden panel drops its cached content.
`forceSubMenuRender` mounts a fresh hidden panel at the new host.
If the same update closes and moves a visible panel, Svelte retains
the newly closed panel at the destination. Ant Design React was seen
both retaining and removing the newly closed panel in repeated runs.
Moved submenus retain keyboard behavior, hover delays, callbacks,
and theme variables.
The consumer supplies styles in ShadowRoot. Comparisons include
ordinary and overflow submenus in `?fixture=menu-container`.
[First mount and hydration](../../../tests/browser/popup/popup-mount-host.spec.ts) ·
[React 6.6.8 measurements](../../../tests/reference/ant-design-popup-owner-update-observation.json) ·
[Browser comparison](../../../tests/browser/popup/popup-owner-update.spec.ts) ·
[Title and focus comparison](../../../tests/browser/menu/submenu-gesture-container.spec.ts) ·
[Selection and command comparison](../../../tests/browser/menu/submenu-selection-container.spec.ts) ·
[Open keys and host comparison](../../../tests/browser/menu/submenu-disclosure-container.spec.ts) ·
[React close timing](../../../tests/reference/ant-design-submenu-disclosure-container-timing.json)

The structure uses `ul` and `li` with `menu`, `menuitem`, `group`,
and `separator` roles. Submenu titles use native buttons, and
`a[href]` in a label stays a real link. Navigation, modifiers,
`target`, and `rel` keep native behavior. Native Enter on a link
runs its callback once through click in place of the duplicate
legacy React keydown and click. Label and group links use the
upstream reset in all modes, including inline and popup
submenus and separate popup containers, independently of
`cssVar`. `linkDecoration`, `linkHoverDecoration`,
`linkFocusDecoration`, and inline styles retain priority. The
reset is scoped to Menu links. The `menu-link-reset` recipe
extracts 14 shared rules from the pinned CSS. The fixture is
`?fixture=menu-link-decoration`. [39 UMD scenarios](../../../tests/browser/fixtures/ant-design-menu-link-decoration-reference.json) ·
[Browser tests](../../../tests/browser/menu/menu-link-decoration.spec.ts)

In inline mode, Up and Down traverse all visible enabled items,
and Enter toggles a submenu. In horizontal mode, Left and Right
move among first-level items with RTL support, and Down and
Enter enter the popup. In a popup, Up and Down traverse the
current level, and Left and Right enter or return with RTL
support. Home and End move to the bounds of the current list,
or of the visible tree in inline mode. Disabled items are skipped.
As upstream, Space does not activate items or submenus.
`ref.focus(options)` prefers a link within an item.
`findItem({key})` returns the mounted item or title element.
`bind:nativeElement` gives the root `ul`.

`theme='light'` is the default regardless of the page algorithm.
`theme='dark'` uses the Menu dark palette with a `#001529`
background. Global primary color, compact mode, and RTL inherit.
With an upstream theme, `components.Menu` receives source defaults
and aliases for item, icon, and group sizes, spacing, the active
bar, and light and dark colors. Separate component algorithms,
CSS prefix, and hash are supported. Deprecated token names are
mapped after defaults are calculated, as upstream. Explicit zeros
are preserved. Nested inline lists inherit root Menu variables.
Each popup has its own scope, with variable updates preserving
position and focus. Plain `style` takes precedence on root Menu.
The popup uses component tokens as a separate surface, as upstream.
Native-only themes retain their styling. Upstream compact mode
uses `itemHeight=35px` and `collapsedWidth=70px`. As in the Ant
wrapper, Menu uses only its own disabled state and item disabled
state. `Form.disabled` and `ConfigProvider.componentDisabled`
leave navigation available. The fixture is `?fixture=menu`.

Use `items` in place of the deprecated `Menu.Item`, `SubMenu`,
`ItemGroup`, and `Divider` children wrappers, which are outside the
port. Standalone Menu does not yet extend the existing Dropdown
contract.
