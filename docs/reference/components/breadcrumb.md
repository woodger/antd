# Breadcrumb

Pass `items` in order from the top-level section to the current page. Give
the last item just a title.

```svelte
<script lang="ts">
  import { Breadcrumb } from '@woodger/antd';

  const items = [
    { title: 'Projects', href: '/projects' },
    { title: 'Team', href: '/projects/team' },
    { title: 'Members' }
  ];
</script>

<Breadcrumb {items} />
```

Breadcrumb uses `nav`, `ol`, and `li` elements and accepts items shaped as
`{ key?, title?, href?, path?, menu? }`. `title`, `separator`, and
`dropdownIcon` accept strings, numbers, booleans, null, Snippets, and nested
read-only arrays. Keep a title
Snippet passive. Use `itemRender` for custom interactive elements. With the
default renderer, `title=0` renders as `"0"`, and `true` becomes `"true"`
after the upstream string conversion. `null`, `undefined`, `false`, and the
empty string skip items without a menu. Native props, `class`,
`rootClassName`, `style`, and `bind:nativeElement` apply to the `nav`.
Name the landmark with `aria-label` or `aria-labelledby`.

`path` removes one leading slash, substitutes each `params[key]` once, and
appends the segment to preceding paths as `href="#/" + paths.join('/')`.
Empty segments are preserved and URLs are left unencoded. `path` overrides
`href` only on the item that supplies it. An item with just `href` adds no
segment. A scalar `title` substitutes all `:key` matches, leaving the original text
for a falsy parameter. An array or Snippet renders its authored content directly.
This behavior comes from `getPath` and
`getBreadcrumbName` in 6.6.8. The `items` array replaces the React children
syntax for `Breadcrumb.Item` and `Breadcrumb.Separator`.

The separator resolves from the local prop, then
`ConfigProvider.breadcrumb.separator`, then `"/"`. `null` and `undefined`
fall through, while `false` and `""` disable automatic separators.
`{ type:'separator', separator? }` creates a separate `aria-hidden` list
item even when automatic separators are off. Its default is also `"/"`.
As in the source, the last visible item may retain a separator if followed
by empty items. The final `href` is retained. The default renderer passes
the item's `role`, `aria-*`, `data-*`, and classes to its `a`, `span`, or
`button`. For example, `aria-description` on an item describes just that
item. The same prop on Breadcrumb describes the navigation landmark.
`onClick` without `href` uses a native `type=button` button in place of
the clickable span in upstream.
[React comparison](../../../tests/reference/ant-design-aria-fields-reference.json)

`itemRender` accepts `Snippet<[route, params, items, paths]>` or an object
with a `render(route, params, items, paths)` method. It supplies the item
contents and receives the original route and items. `paths` contains the
cumulative prefix for that item. Title substitution belongs to the
standard renderer.

For items without a menu, `null` and `undefined` from `render` remove the
item and its own automatic separator. `0` renders as text, while a boolean,
an empty string, or an empty array leaves an empty item. An empty Snippet
also leaves the item in place.

A menu keeps its trigger when the renderer returns an empty value. A
scalar or an array of text and scalars supplies a native menu button.
Snippets can supply their own native control. Menu command paths still
resolve from the item's accumulated path, independently of an authored
trigger link. [React measurements](../../../tests/reference/ant-design-breadcrumb-renderer-reference.json) ·
[Browser and hydration checks](../../../tests/browser/breadcrumb/breadcrumb-renderer.spec.ts)

`classNames` and `styles` support `root`, `item`, and `separator`, as an
object or a callback receiving `{ props }`. `ConfigProvider.breadcrumb`
provides shared `class`, `style`, and semantic defaults. Classes accumulate.
`style` and the semantic styles accept CSS text or CSS objects.
Object styles merge by property. An empty property clears an earlier
declaration. Root styles apply after component variables in this order: context
semantic, context plain, local semantic, and local plain. Item and separator
styles apply to the `li`. Callbacks receive the resolved separator and the
existing native defaults of the other props, including `params={}` when it
is omitted. The original callback behavior with absent `params` is captured
separately. [Raw reference](../../../tests/browser/fixtures/ant-design-breadcrumb-config-reference.json) · [CSS object measurements](../../../tests/browser/fixtures/ant-design-breadcrumb-css-object-reference.json)

The concrete type of `params` and `itemRender` is preserved. Configuration
accepts the same semantic callbacks as the local props. The pinned
`BreadcrumbItem.tsx` leaves `item.style` unused, and Svelte preserves that
behavior. Use `styles.item` or `itemRender` for item styles.

`menu` takes `BreadcrumbMenuProps` and forwards the supported Dropdown
menu settings, including selected keys, `selectable`, `multiple`,
`onSelect`, and `triggerSubMenuAction`. `menu.items` accepts commands,
submenus, groups, and dividers. Commands support the Menu row options,
including `icon`, `extra`, `class`, and `onClick`.

Top-level commands, submenus, and groups use `title` when `label` is
nullish. Both accept structured content. A string submenu `title` also
sets its native hint. An omitted key uses the entry's index.
Selection callbacks receive the resolved command label value in
`itemData.label`, including `0` and `false`.

A truthy command `path` is appended to the resolved parent href without
adding a slash. The native link carries that href and its label stays in
`itemData.label`.
A top-level `href` without a `path` keeps the command unlinked, as in
upstream. Nested items use the Dropdown menu entry contract.
Omitted or undefined `menu.items` gives `dropdownProps.popupRender` an
undefined origin. An explicit empty array supplies an empty menu.
`dropdownProps` passes to Svelte Dropdown with `placement=bottom` by
default. `dropdownIcon` resolves from the local prop, then
`ConfigProvider.breadcrumb.dropdownIcon`, then the standard arrow.
`null` and `undefined` fall through, `false` hides it, and `0` renders.
With a click trigger, the arrow toggles the menu on its own. The
title link handles navigation and the title control runs `onClick`.
The `-overlay-link` class covers the full trigger. Dropdown aligns
to that area and returns focus to the title control when Escape
closes the menu.
Native links support Enter, Space, callbacks, typeahead, and disabled
state. Selection, `preventDefault`, and popup behavior follow
Dropdown. Theme, compact mode, and RTL come from ConfigProvider.
[Structured content tests](../../../tests/browser/breadcrumb/breadcrumb-content.spec.ts)
[Dropdown menu](dropdown.md) ·
[React reference](../../../tests/reference/ant-design-breadcrumb-menu-reference.json) ·
[Menu option traces](../../../tests/reference/ant-design-breadcrumb-menu-options-reference.json) ·
[React trigger traces](../../../tests/reference/ant-design-breadcrumb-trigger-reference.json) ·
[Browser checks](../../../tests/browser/breadcrumb/breadcrumb-menu.spec.ts)

The standard arrow follows `ConfigProvider.iconPrefixCls` and uses the global
`fontSizeIcon` token. A title icon with the active class uses Breadcrumb's
`iconFontSize` and adds `marginXXS` before a following `span` or `a`. Changing
the namespace keeps the menu open and retains the focused command. In
zero-runtime mode, supply prebuilt rules for authored icons in a custom
namespace. The standard arrow keeps its size, spacing, and configured classes.
[React reference](../../../tests/reference/ant-design-breadcrumb-icon-prefix.json) · [Browser tests](../../../tests/browser/breadcrumb/breadcrumb-icon-prefix.spec.ts)

`undefined` inherits the parent configuration record. An explicit object,
including `{}`, replaces it in full. Updating styles, separator, icon, or
items preserves key DOM nodes, native `href`, focus, and callbacks. Icons and
separators may be Snippets. The existing native Dropdown wrapper stays in
place.

The Dropdown wrapper inside a Breadcrumb item aligns with the text baseline
of neighboring links, spans, and buttons, including when the trail wraps or
uses a custom `itemRender`. This rule is scoped to Breadcrumb. Standalone
Dropdown typography and alignment are unaffected.

Breadcrumb links use `linkDecoration`, `linkHoverDecoration`, and
`linkFocusDecoration` in every theme mode, all defaulting to `none`. The
reset is scoped to the component. Inline link styles take precedence and
external links retain their styling. With a custom `itemRender` in a menu
item, the outer wrapper adds no Tab stop. Escape restores focus to the first
accessible native control in the item.

With an upstream theme configuration, `components.Breadcrumb` receives
seven upstream defaults covering item, link, final item, and separator
colors, icon size, and separator spacing. It supports aliases, component
algorithms, CSS prefixes and hashes, zero values, and `undefined`. The menu
arrow inherits its color from the item. Link text has a separate color.
A custom `dropdownIcon` and semantic styles preserve this order. Semantic
root styles and plain `style` take precedence after the component tokens.
The popup uses its own Dropdown and Menu scopes. Theme updates preserve
native links, focus, navigation, callbacks, and native-only styling.

Fixtures are `?fixture=breadcrumb`, `?fixture=breadcrumb-theme`, and
`?fixture=breadcrumb-config`. Unit, SSR, and Chromium tests cover routes,
parameters, separators, Snippets, styles, menus, canceled navigation, and
production hydration. The `breadcrumb` recipe extracts 21 rules without
keyframes. The full Menu API remains in the migration scope.

`prefixCls` sets the root, item, link, overlay, and separator classes.
`undefined` and the empty string inherit `ConfigProvider.prefixCls`
(`ant-breadcrumb` by default). The local prefix takes precedence. Semantic
callbacks receive the original local value. Changing the prefix preserves the
DOM of links and the open menu, focus, callbacks, and navigation. The canonical
theme marker, native Dropdown wrapper and baseline, and link decoration
states are preserved. Dropdown and Menu settings belong to their own
component families. The `breadcrumb-prefix` CSS recipe reproduces the same
21 rules as a module template.

In 6.6.8, BreadcrumbSeparator ignores the local owner prefix. With
`prefixCls="trail"` inside a provider using `prefixCls="suite"`, its class
remains `suite-breadcrumb-separator` and its side margins become `0px`
instead of `8px`. Svelte also passes the owner prefix to the separators. The
reference captures the raw classes and geometry and the `matchedSeparators`
case, where upstream receives the owner class through the public
`classNames.separator` prop without changing the UMD bundle. The fixture is
`?fixture=breadcrumb-prefix`. [Reference](../../../tests/browser/fixtures/ant-design-breadcrumb-prefix-reference.json) ·
[Browser tests](../../../tests/browser/breadcrumb/breadcrumb-prefix.spec.ts) · [SSR tests](../../../tests/package/breadcrumb/breadcrumb-prefix.ssr.test.ts)

The raw reference preserves the full upstream `textContent`. Text
comparisons use visible trigger and separator fragments because the closed
native Dropdown stays in the DOM and whitespace between Svelte elements
leaves item contents intact.
