# Transfer

Transfer shows two lists for moving items. The owner always sets
`targetKeys`. `onChange(nextKeys, direction, moveKeys)` proposes a move.
Update `targetKeys` in the callback to accept it. There is no local
`defaultTargetKeys`.

```svelte
<script lang="ts">
  import { Transfer, type TransferKey } from '@woodger/antd';

  const dataSource = [
    { key: 'a', title: 'Alpha' },
    { key: 'b', title: 'Beta' },
    { key: 'locked', title: 'Locked', disabled: true }
  ];
  let targetKeys = $state<TransferKey[]>(['b']);
</script>

<Transfer
  {dataSource}
  {targetKeys}
  render={record => record.title}
  onChange={next => { targetKeys = next; }}
  showSearch
/>
```

A row needs a stable string, number, or bigint key or `rowKey`. The
number `0`, the string `'0'`, and bigint keys remain distinct. Without
`rowKey`, callbacks receive the original objects. With it, they receive
copies with the calculated key. Input data is left intact. Changing only
`targetKeys` [reuses those copies](../../../tests/browser/transfer/transfer-section-renderers.spec.ts)
without calling `rowKey` again. Replacing `dataSource` or `rowKey` rebuilds
them. Svelte also tracks reactive values read during key extraction.

`dataSource` defines the source order, and `targetKeys` defines the target order.
Unknown target keys remain in `onChange` even when their rows are absent.
Moving right prepends selected enabled keys to `targetKeys`.

Selection is local until `selectedKeys` is supplied. The owner updates
controlled `selectedKeys` through
`onSelectChange(sourceKeys, targetKeys)`. Returning to `undefined`
resets to empty local selection. Disabled rows cannot be toggled or
moved. Selecting only disabled rows keeps actions disabled. A move
calls `onSelectChange` with its corresponding side cleared before
`onChange`. One-way removal reports a selection change when the target
list had selected keys, including keys hidden by search. The initiating
`onChange` receives the requested keys even if `onSelectChange` changes
the lists or removes Transfer. Item and bulk selection retain the opposite
list's current selection when updating local state after a synchronous
owner update. Removing data clears stale local selection without callbacks.

Releasing `selectedKeys` from inside `onSelectChange` starts with empty
local selection. The React 6.6.8 recording shows a `TypeError` in selection
filtering during the same release.
[React traces](../../../tests/reference/ant-design-transfer-owner-reference.json) ·
[Browser tests](../../../tests/browser/transfer/transfer-owner.spec.ts)

Native checkboxes support Tab and Space. Clicking the label or the
row padding toggles the row once. [Shift selection](../../../tests/browser/transfer/transfer-pagination.spec.ts)
spans pages and skips disabled rows. It clears the range if it is
already fully selected. Search resets the range anchor, and selected
rows outside the results stay selected. The default filter uses
case-sensitive `includes`. `showSearch` accepts `placeholder` and
`defaultValue`. `defaultValue` is read once for each list. `onSearch`,
`onScroll`, and `onChange` use the logical `left`/source and
`right`/target. `filterOption`, `footer`, and `children` receive the
physical side, which swaps in RTL.

With search enabled, both list bodies carry `ant-transfer-list-body-with-search`.
A custom `prefixCls` replaces `ant-transfer`. Hiding search removes this
class and the fields. Each list keeps filtering by its own query.

`render` remains a callback returning text or `{ label, value }`.
`label` supplies the row content. `value` supplies its `title` and
search text. In place of JSX, the callback can return a Svelte Snippet
that receives the record. For a result without metadata, the first
string or number among the result, `item.title`, and `item.key`
provides the search text. Without `render`, the visible label is blank
as in upstream.

```svelte
<script lang="ts">
  import { Transfer, type TransferKey } from '@woodger/antd';

  const dataSource = [
    { key: 'a', title: 'Anna' },
    { key: 'b', title: 'Boris' }
  ];
  let targetKeys = $state<TransferKey[]>([]);
</script>

{#snippet row(record: { key: string; title: string; })}
  <strong>{record.title}</strong>
{/snippet}

<Transfer
  {dataSource}
  {targetKeys}
  render={record => ({ label: row, value: record.title })}
  onChange={next => { targetKeys = next; }}
/>
```

Pagination uses independent pages, with `pageSize=10` and `simple=true`
by default. Normal mode, `showLessItems`, and `showSizeChanger` are
supported. An explicit `pageSize` sets the controlled page size. Select
current and invert act on the current page. Select all acts on all
enabled rows in the results. Empty results reset the page and local
page size. Temporarily disabling pagination preserves the current page.
Paging arrows and ellipses follow `ConfigProvider.iconPrefixCls`.

Each list uses the shared [Pagination](pagination.md) in its small size.
Changing the number of rows preserves a draft page number while the
current page stays the same. Filtering that moves the current page back
to the last available page also updates the editor. Non-numeric input
restores the previous draft.

`ConfigProvider.pagination` supplies root and item classes and styles.
Semantic callbacks see each list's own page, page size and filtered total.
The pager's `ul` follows the rows directly and carries the root styles.
Set `pagination.showSizeChanger` on Transfer to enable the size menu,
even when the provider enables it for standalone pagers.
[React pagination comparison](../../../tests/reference/ant-design-transfer-pagination-reference.json)

`oneWay` allows moves only to the right. Removal and remove current or
all leave disabled rows in place. `showSelectAll=false` hides header
controls while retaining the count.

`children` accepts a Svelte Snippet or `{ render(props) { ... } }`.
Both receive `dataSource`, `filteredItems`, `filteredRenderItems`,
`selectedKeys`, `direction`, `disabled`, semantic slots, and the
callbacks `onItemSelect`, `onItemSelectAll`, `onItemRemove`, and `onScroll`.
`footer` accepts a Snippet or `{ render(props, info) { ... } }` and
receives the full list props and `{ direction }`.

A Snippet reserves its layout even when empty. A `render` method can
return text, numbers, snippets, or nested arrays. Falsy results such as
`null`, `false`, `0`, and `''` restore the default body or omit the
footer. A truthy result reserves the custom area, including an empty array.
Transfer disables built-in pagination while `children` is supplied,
including when the renderer falls back to the default body.

[SSR reference](../../../tests/reference/ant-design-transfer-section-renderers-reference.json) ·
[Browser tests](../../../tests/browser/transfer/transfer-section-renderers.spec.ts)

`titles` and `locale.titles` accept nested arrays of text, numbers, and
snippets. Provide `titles` to set both list headings directly.

The first two entries in `actions` can label the built-in move buttons
with text or nested content. A direct snippet owns its control and receives
`disabled`, `direction`, `icon`, and `onClick`. For custom disabled state and callbacks, use
`{ children, disabled, onClick }`. Connect `info.disabled` and
`info.onClick` to the native control in place of React's
`cloneElement`. A custom `onClick` runs before the move.
The requested keys and `onChange` belong to the initiating action.
The selection notification uses the current `onSelectChange` and the
current selection of the other list after the custom callback runs.
`preventDefault` leaves the move intact, as in Ant Design. Additional
actions render as separate content, including entries in nested arrays.
With `oneWay`, this applies to every entry after the first.

`selectAllLabels` accepts scalars, nested arrays, and callbacks returning
composed content. The callback receives the selected and filtered counts.
`0` renders. `null`, `false`, and the empty string use the default count.
An empty array or a callback returning `null` leaves the label empty.
[React measurements](../../../tests/reference/ant-design-transfer-rich-content-reference.json) ·
[Browser comparison](../../../tests/browser/transfer/transfer-rich-content.spec.ts)

`ConfigProvider.transfer` sets `class`, `style`, semantic
`classNames` and `styles`, and `selectionsIcon`. Source and target slots
supplement the common slots. Side-specific styles take precedence over
common styles. Direct and semantic styles accept CSS strings and objects.
Local styles override the corresponding provider layers. A local
directional object replaces the provider object for that slot, and
common declarations still apply. CSS text participates in the existing
cascade. A CSS property set to `null` clears its inline declaration.
Root `style` overrides `styles.root`. `styles.section` and
`styles.actions` style the lists and actions. Locale, themes,
compact mode, RTL, and status are supported. The upstream
`InputStatus` values `success` and `validating` retain their classes
without separate styles. An empty status inherits from FormItem.
[CSS object measurements](../../../tests/browser/fixtures/ant-design-transfer-css-object-reference.json)

The built-in search, selection menu, move, and removal glyphs follow
`ConfigProvider.iconPrefixCls` independently of the Transfer `prefixCls`.
An authored glyph in an action Button receives the Transfer icon size
when it uses the active namespace. Authored glyphs supply their own
classes, and RTL mirrors the move arrows. A prefix change keeps the
focused search input, its text and selection, and the open selection menu.

The raw React trigger uses the Dropdown class and inherits the header font.
The reference applies the source header icon token to the trigger for comparison with
the Svelte button. It records the browser font on the raw React remove
button and applies the row font in the native control comparison.
[React measurements](../../../tests/reference/ant-design-transfer-icon-prefix.json) ·
[Browser scenarios](../../../tests/browser/transfer/transfer-icon-prefix.spec.ts) ·
[SSR](../../../tests/package/transfer/transfer-icon-prefix.ssr.test.ts)

Only `aria-*` and `data-*` attributes pass to the root.
`nativeElement` binds to the `div`. Internal checkboxes and search
fields receive no outer FormItem name or ID and do not serialize keys.
A native reset leaves Transfer state and the search query intact. As
with a React input, the checkbox reverts to its initial DOM checked
state until selection updates, while internal selection is preserved.
Update controlled props to reset keys. SSR makes no callbacks and does
not use the DOM. State and resources belong to each instance. The menu
uses the existing Dropdown. [React input](https://github.com/facebook/react/blob/v19.2.0/packages/react-dom-bindings/src/client/ReactDOMInput.js)

`renderEmpty` uses ConfigProvider with the original fallback and locale
precedence and selects array content by side. React-specific refs and
development warnings remain outside the port.

`prefixCls` sets the local Transfer namespace. An empty value inherits
`ConfigProvider.prefixCls`. List, state, and action classes receive
their corresponding CSS, while internal Checkbox, Input, Button, and
Pagination keep independent shared namespaces. Canonical theme
variables and semantic precedence are preserved. Prefix changes keep
fields, checkboxes, and the pager mounted and preserve the query,
text selection, focus, selected keys, and current page.

The UMD reference covers 20 configurations across normal, nested,
and reset scopes and three live transitions. Browser and SSR tests
cover these cases. The native remove button's existing font is
accounted for separately, with raw measurements unchanged.
[UMD reference](../../../tests/browser/fixtures/ant-design-transfer-prefix-reference.json) · [Browser tests](../../../tests/browser/transfer/transfer-prefix.spec.ts) ·
[SSR tests](../../../tests/package/transfer/transfer-prefix.ssr.test.ts)

`ConfigProvider.theme.components.Transfer` applies six component
tokens, alias overrides, and global and component algorithms. Numeric
and string CSS sizes, zero and undefined values, and precedence of
configuration, semantic, and local styles are preserved. Internal
header padding follows the original rule and rounds up.
`fontHeight` is calculated as `Math.round(fontSize * lineHeight)`
regardless of the alias with that name. Checkbox, Input, Button, and
Pagination use their own component themes. The internal pagination's
CSS scope is restored, including default styling without an upstream
theme.

The theme reference covers 17 themes and 136 sets across eight
independent scopes. Basic lists are tested in all scopes. `oneWay`,
pagination, empty, and custom lists are tested in normal, RTL, and
priority scopes. The existing native remove button inherits the row's
font, while the original UMD retains the browser's `13.33px` size.
The raw measurements retain the original size, and comparisons check
native inheritance against the upstream item font. The native empty
state uses a regular simple Empty without `ant-empty-small`. The
reference retains the upstream fallback and a separate measurement
with explicit `locale.notFoundContent` matching the native fallback.
That measurement is used only for the empty section's natural height
when metrics are undefined. [UMD theme reference](../../../tests/browser/fixtures/ant-design-transfer-theme-reference.json)

Theme browser tests also check drafts, selection, focus, pages, keyed
rows, and move callback order during updates. In the original UMD,
switching a nested provider to `inherit:false` in the reference
replaces the input and loses the query and focus. The raw observation
is recorded separately. Svelte preserves the field and query. For CSS
comparisons, the reference also restores the same query and focus
through the public Input. [Browser theme tests](../../../tests/browser/transfer/transfer-theme.spec.ts)

Unit tests compare declarations with the UMD. SSR creates no browser
resources. [Unit tests](../../../src/lib/theme/theme-transfer-tokens-reference.test.ts) · [SSR tests](../../../tests/package/transfer/transfer-theme.ssr.test.ts)

## Standalone components

Import `Transfer` to use its lists, search fields, and move controls in a
custom layout. The three members share their implementation with the two-list
component.

- `Transfer.List` takes `TransferListComponentProps<RecordType>`. Pass records
  with keys in `dataSource`, maintain `checkedKeys` through `onItemSelect` and
  `onItemSelectAll`, and use `handleFilter` and `handleClear` to observe its
  local search. `renderList` and `footer` accept Snippets and `render` objects.
  A falsy `renderList` result restores the default list and its pagination.
  The footer receives `TransferListProps<RecordType>` with a resolved boolean
  `disabled`. Both renderers receive resolved style values as CSS text.
  `styles.section` takes precedence over `style`. The list uses the supplied
  `prefixCls` and semantic slots. Full Transfer layout styles are scoped to the
  Transfer root, so a custom layout supplies its own container styles.
- `Transfer.Search` takes `TransferSearchProps`. `prefixCls` adds a class to
  the outer Input. The placeholder defaults to an empty string.
  `onChange` receives an `InputChangeEvent` on edits.
  Clearing calls `handleClear` and restores editor focus. Supply `value` to
  control the query, or omit it to let the search field manage the draft.
  `aria-label` can name the editor independently of its placeholder.
- `Transfer.Operation` takes `TransferOperationProps`. The first and second
  entries in `actions` move right and left. `rightActive` and `leftActive`
  enable those moves. `moveToRight` and `moveToLeft` receive the original
  mouse event. The other entries render as additional content. With `oneWay`,
  only the first entry moves items. Use `direction="rtl"` to flip the icons
  and `class` and `style` to place the action container.

```svelte
<script lang="ts">
  import { Transfer } from '@woodger/antd';

  let query = $state('');
</script>

<Transfer.Search
  aria-label="Filter records"
  value={query}
  onChange={event => { query = event.target.value; }}
  handleClear={() => { query = ''; }}
/>
```

The standalone contracts are compared with the published Ant Design 6.6.8
bundle. [Reference](../../../tests/reference/ant-design-transfer-compound-reference.json) ·
[Browser checks](../../../tests/browser/transfer/transfer-compound.spec.ts) ·
[Package SSR checks](../../../tests/package/transfer/transfer-compound.ssr.test.ts)
