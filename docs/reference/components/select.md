# Select

Without `mode`, Select uses single selection and a scalar value.
In `mode="multiple"`, the value and callback use arrays. Choices come
from `options`, and selected items display remove buttons.
`SelectProps<Value>` describes the existing single API, and
`SelectProps<Value, 'multiple'>` describes multiple selection. The
component infers value and callback types from `options` and
`mode`. `SelectProps<Value, 'tags'>` accepts an array of
`Value | string`. Free text creates strings and original numeric
keys are preserved.

Changing `mode` on a mounted, uncontrolled Select keeps its choices
and the current popup state. Single mode displays the first choice
and marks only that option selected. React 6.6.8 marks all saved
options selected in the single-mode list. Switching back to
`multiple` or `tags` restores the full selection. Selecting an option
in single mode replaces the saved choices and emits a single value,
including when the first choice stays the same and other choices are removed.
[Mode change measurements](../../../tests/reference/ant-design-select-mode-observation.json) ·
[Browser tests](../../../tests/browser/select/select-mode.spec.ts)

## Option data and fieldNames

`SelectProps<Value, Mode, OptionType>` adds the source record type
as the third parameter and preserves the order of `Value` and
`Mode`. `AutoCompleteProps<OptionType>` types the raw data and
keeps the control's string value. For conditional flat and grouped
arrays, specify a common record type. If TypeScript cannot infer
a mixed value type from binding, use `Select<string | number>`.

`fieldNames` sets `value`, `label`, `options`, and `groupLabel`.
Empty names use standard fields. `groupLabel` defaults to the
resolved `label`. Grouping has one level. A nested group within
children acts as a terminal option, as upstream. Option and group
labels in typed records can contain snippets and nested content arrays.

```svelte
<script lang="ts">
  import { Select } from '@woodger/antd';
  interface Entry {
    key?: string;
    uid?: string;
    text?: string;
    heading?: string;
    nodes?: readonly Entry[];
  }
  const MappedSelect = Select<string, undefined, Entry>;
  const options: readonly Entry[] = [{ key: 'teams', heading: 'Teams', nodes: [
    { uid: 'development', text: 'Development' }
  ] }];
  let value = $state<string>();
</script>

<MappedSelect {options} bind:value
  fieldNames={{ value: 'uid', label: 'text', options: 'nodes', groupLabel: 'heading' }} />
```

Value and label come from mapped fields. Row keys independently
use literal `key`, then literal `value`, then
`rc-index-key-${index}`. Bigint, 0, and the empty key are kept.
Absolute index includes headings and follows current filter and sort.
Group metadata is separate from raw records. Option `title`,
`className`, CSS object `style`, and allowed DOM, data, and ARIA
attributes pass to the native button. Mapped fields stay out
of the DOM. The physical group heading uses only `className`,
`title`, and content. `SelectOption.style` accepts CSS text and CSS
objects. An option's own CSS properties take precedence over
`styles.popup.listItem`. A property set to `null` clears its
inline declaration. Use `class` as a native alias for `className`.
[Option style measurements](../../../tests/browser/fixtures/ant-design-select-option-css-object-reference.json)

`onChange` runs when an action requests a different selection. `onSelect`
runs on every selection, including repeated single selection.
`onDeselect` runs on removal in multiple and tags modes.
`onClear` precedes `onChange` and fires no `onDeselect`. The
second argument preserves raw fields as a shallow copy of a
selected record, or an array of copies in multiple mode. For
duplicate values the last record in the current data map wins.
Nested objects retain their identity. A free tag without a
source record passes an empty object. `onChange`, `onSelect`,
and `onDeselect` types account for this in tags mode. Checking
a required option field, for example `option.sku !== undefined`,
lets TypeScript narrow to the full option type. `bind:value`
and `onValueChange` are preserved. A removed selected option
stays cached until deselection. Without `labelInValue`, the selected
value is a string or number, or an array of those values.

An explicit `value` controls the selection and the keys submitted with the
form. If the owner keeps `value` fixed, later requests start from that
selection. Pass `null` for a controlled empty selection. Setting `value` to
`undefined` releases control. Use `defaultValue` for local selection and
`bind:value` to synchronize a Svelte model.
[Controlled value comparison](../../../tests/browser/select/select-controlled-value.spec.ts)

Each selection or removal uses the option record, label mapping,
and callback from the start of the action. Synchronous owner
updates in `onChange` can replace those settings or unmount the
field. The current `onSelect` or `onDeselect` completes with the
captured settings. Separator input uses them for all its choices.
[Selection callback measurements](../../../tests/reference/ant-design-select-selection-owner-observation.json)

Choosing from the initially open default editor completes the
close request when the owner removes Select. The request updates
`bind:open` and calls `onOpenChange(false)` once. A connected
input blur can already publish that close during removal. Without
focus, the close follows `onSelect`.
[Removal and close measurements](../../../tests/reference/ant-design-select-unmount-close-observation.json)

Select caches the label and original data before passing a
new value to the owner. The option keeps its label and
`onDeselect` data even if the owner accepts selection and
removes the option in one update. Reconciling with the
accepted `value` evicts rejected entries. In repeated React
6.6.8 measurements, the combined update lost the label or
option data depending on mode. [React measurements](../../../tests/browser/fixtures/ant-design-select-immediate-cache-reference.json)

The original scenarios, SSR, attributes, and diagnostics
are recorded independently of the implementation. The large
main reference is stored in gzip. The loader uses standard
Node.js zlib and checks the original byte SHA-256.
[40 upstream scenarios](../../../tests/browser/fixtures/ant-design-select-data-reference.json.gz) · [40 SSR renders](../../../tests/browser/fixtures/ant-design-select-data-ssr-reference.json.gz)
· [Attributes](../../../tests/browser/fixtures/ant-design-select-data-attributes-reference.json.gz) · [Diagnostics](../../../tests/browser/fixtures/ant-design-select-data-diagnostic-reference.json.gz)

Native label and NFKD search and disabled caching use separate
public upstream owners for comparison. The original ledgers
are unfiltered. [Search](../../../tests/browser/fixtures/ant-design-select-data-label-native-reference.json.gz) · [Cache](../../../tests/browser/fixtures/ant-design-select-data-cache-native-reference.json)

Virtual upstream Select loses the mapped `aria-selected`.
Svelte uses the mapped state. Multiple token lookup uses
mapped value. With the same input, upstream reads literal
`value` and loses selection. [Paired observation](../../../tests/browser/fixtures/ant-design-select-data-aria-reference.json.gz)

[Browser tests](../../../tests/browser/select/select-data.spec.ts) · [Attributes](../../../tests/browser/select/select-data-attributes.spec.ts) ·
[Diagnostic boundaries](../../../tests/browser/select/select-data-diagnostics.spec.ts) · [SSR](../../../tests/package/select/select-data.ssr.test.ts) ·
[Strict hydration](../../../tests/browser/select/select-data-hydration.spec.ts)

## Selected labels and labelInValue

`labelInValue={true}` changes `value`, `defaultValue`, and the
first callback argument to `{ value, label }`. Multiple and
tags use an array of those objects. Top-level `null` clears
selection without using `defaultValue`. The input label
can be a string, number, boolean, content array, or Svelte
Snippet. Explicit `label` takes precedence. A missing or
undefined label uses `optionLabelProp` or the mapped option label.

`SelectProps<Value, Mode, OptionType, LabelInValue>` preserves
the first three parameters. The fourth defaults to `false`,
and `boolean` gives a primitive or labeled union. With explicit
`Select<number>`, the other parameters use defaults. For a
labeled specialization, supply all four, for example
`Select<number, undefined, Entry, true>`. Without explicit
specialization, the component infers the labeled type from props.

`labelRender(info)` is a callback receiving `label`, `value`,
`key`, `disabled`, and `title` and returning content, including
a Snippet. `key` equals the raw value. A result of `null` or
`undefined` falls back to raw value. `false` or an empty
string leaves the visible label empty. Keep the callback
pure because it also runs during SSR.

```svelte
<script lang="ts">
  import { Select, type SelectLabelValue } from '@woodger/antd';
  const options = [{ value: 0, label: 'Zero', alternate: 'Number zero' }];
  let value = $state<SelectLabelValue<number> | undefined>();
</script>

{#snippet selectedLabel()}<strong>Number zero</strong>{/snippet}
<Select {options} labelInValue bind:value optionLabelProp="alternate"
  labelRender={() => selectedLabel} name="number" />
```

`onChange` receives labels from the current transformation.
`onSelect` and `onDeselect` get the source option's mapped label,
independent of `optionLabelProp` and `labelRender`. Removing a
tag via its button or Backspace passes the remaining rendered
labels through `onChange`, as upstream. Uncontrolled selection
retains the label after interaction. A controlled owner
with a raw value rereads options. Single `className`, `style`,
and `title` come from the first match in current filtered and
sorted results. The callback option comes from the last value
match. Rich labels are retained in `tagRender` and
`maxTagPlaceholder`. `maxTagTextLength` truncates only strings
and numbers. FormData still contains raw values.

The references retain independent upstream observations.
[48 upstream scenarios and 278 actions](../../../tests/browser/fixtures/ant-design-select-value-reference.json.gz) ·
[Atomic mode transitions](../../../tests/browser/fixtures/ant-design-select-value-live-reference.json.gz) · [SSR](../../../tests/browser/fixtures/ant-design-select-value-ssr-reference.json.gz) ·
[Public owner disabled cache](../../../tests/browser/fixtures/ant-design-select-value-cache-native-reference.json)

Svelte retains closed input scalar text and caret, the
owner's query, the distinction between 0 and `"0"`, and the
removed option's disabled cache. Searchable required checks
raw selection regardless of rich or empty visible labels.
Rich content remains DOM or Snippet content outside input
text. Upstream can leave the physical selected marker on
numeric 0 after reopening with string `"0"`. The observation
is retained. Svelte follows the raw value. AutoComplete
does not receive `labelInValue` or `optionLabelProp`.
[Browser tests](../../../tests/browser/select/select-value.spec.ts) · [Hydration](../../../tests/browser/select/select-value-hydration.spec.ts) ·
[SSR and types](../../../tests/package/select/select-value.ssr.test.ts) · [Label behavior](../../../tests/browser/select/select-value-opacity.spec.ts)

## Styling and state

`variant` supports `outlined`, `filled`, `borderless`, and
`underlined` in single, multiple, and tags modes. The default
is `outlined`. Explicit variant overrides Form and provider
settings. Style changes retain DOM, search text, selection,
focus, and selected form values. Browser tests compare
classes and computed styles with the official 6.6.8 UMD.
Shared variant and Select settings apply after local props.
[Browser tests](../../../tests/browser/select/select-variants.spec.ts) · [Provider and Form variants](../control-variants.md)

A nonempty `prefixCls` sets local classes for control, tags,
and popup. Empty or undefined values inherit
`ConfigProvider.prefixCls`. CSS scopes separate the owner's
prefix and shared internal variable namespace while retaining
canonical theme variables. The native wrapper, option buttons,
FormData and reset, and generated IDs are preserved. Changing
the prefix keeps the list open and retains query, selection,
focus, and keyed options, including with a local popup
container and responsive tags. The comparisons cover single,
multiple, tags, sizes, variants, status, aliases, and open
options in normal, nested, and reset scopes. The additional
native compact styling preserves outer container geometry.
[26 UMD configurations](../../../tests/browser/fixtures/ant-design-select-prefix-reference.json) · [Browser tests](../../../tests/browser/select/select-prefix.spec.ts) ·
[SSR tests](../../../tests/package/select/select-prefix.ssr.test.ts)

```svelte
<script lang="ts">
  import { Select } from '@woodger/antd';

  const options = [
    { value: 0, label: 'Engineering' },
    { value: 1, label: 'Design' },
    { value: 2, label: 'Archive', disabled: true }
  ];
  let teams = $state<number[]>([0]);
</script>

<label for="teams">Teams</label>
<Select id="teams" mode="multiple" {options} bind:value={teams} name="teams" allowClear />
```

With upstream ConfigProvider theme settings, Select applies
its own tokens and aliases to selector and dropdown.
These set tag and option metrics, padding, colors, focus
border and outline, arrow, and clear. Component algorithms,
custom CSS prefix, zero, and explicit `undefined` are supported.
Theme changes preserve field and list DOM, input, selection,
focus, and FormData. Native-only themes retain existing
styles. `style` applies to the outer wrapper.
[Theme reference](../theme-context.md#select-tokens)

`getPopupContainer` receives the inner `.ant-select` root.
The local getter overrides `ConfigProvider.getPopupContainer`,
and `undefined` inherits the provider. The list defaults to a
fixed native popover with field width, position updates,
outside and Escape dismissal, and focus retention. Without a
getter it keeps the existing DOM parent. `placement` accepts
`bottomLeft`, `bottomRight`, `topLeft`, and `topRight`. The
default is `bottomLeft` or `bottomRight` in RTL. A local
`direction` overrides the provider for the field and list. The getter
is skipped during SSR and before first opening. Authored `popupRender`
attachments see the custom host on first mount when the getter can return
it from the committed DOM, including with `components.root`. ShadowRoot
requires its own styles. Typing, option updates, and selection requests while
the list is open resolve the getter after any new container has mounted in the
same update. The lookup also runs when the owner keeps a controlled search
or selection fixed after the corresponding request.
Moving the active option with the keyboard or pointer resolves the getter.
A host mounted or replaced by `onActive` in the same update becomes available
even when the option stays active. The live list keeps its DOM, active option
and scroll position. The editor keeps focus and text selection.
Replacing the getter with one that returns the same container preserves
the list and search. Removing the getter restores the standard mount.
When the owner declines a close request, the open list follows the current
container after `onOpenChange`. A previously opened `popupRender` list can
also move during a declined opening while it stays hidden.
The default Select list unmounts after its leave phase. AutoComplete retains a
visited list. `?fixture=select-container` compares 32
official Ant Design 6.6.8 UMD scenarios for both components.
[Container tests](../../../tests/browser/select/select-container.spec.ts) ·
[Authored mount comparison](../../../tests/browser/popup/popup-mount-host.spec.ts) ·
[Option update comparison](../../../tests/browser/popup/choice-container-update.spec.ts) ·
[Search comparison](../../../tests/browser/popup/choice-search-container.spec.ts) ·
[Selection comparison](../../../tests/browser/popup/choice-selection-container.spec.ts) ·
[Active option comparison](../../../tests/browser/popup/select-activation-container.spec.ts) ·
[Visibility comparison](../../../tests/browser/popup/choice-visibility-host.spec.ts)

### Popup styles

`popupStyle` accepts a CSS object or CSS text and applies directly to the
popup root. It overrides the ordinary root declarations in `styles.popup`.
`styles.popup.root.zIndex` keeps priority, including zero. A numeric
`popupMatchSelectWidth` sets the width after the popup styles. The `list`
and `listItem` style slots keep their own scopes.
[React popup style measurements](../../../tests/reference/ant-design-choice-popup-style-reference.json)

### Popup alignment

`builtinPlacements` replaces the placement map, including when
supplied as `{}`. `popupAlign` shallowly overrides the selected
entry. Both use `SelectPopupAlign` for points, pixel and percentage
offsets, target offsets, and overflow options.

On an open panel, replacing the map can update the placement class at
the cached coordinates. A later alignment trigger, such as a window
resize, measures the new geometry. With an entry for the current
placement, an offset update also waits for the next alignment trigger.
Without an entry, changing `popupAlign` schedules a measurement.
The editor, its text and selection, and the popup node survive these updates.
[React capture](../../../tests/reference/ant-design-select-alignment-reference.json) ·
[Browser tests](../../../tests/browser/select/select-alignment.spec.ts) ·
[Hydration](../../../tests/browser/select/select-alignment-hydration.spec.ts) ·
[SSR](../../../tests/package/select/select-alignment.ssr.test.ts)

`popupMatchSelectWidth` controls list width. `true` uses the
field width, `false` sizes to content with field width as its
minimum, and a number sets pixels with the same minimum.
Omission and `undefined` inherit
`ConfigProvider.popupMatchSelectWidth`, defaulting to `true`.
Width changes preserve field, selection, focus, and selected
form values. An invalid numeric CSS width keeps the last
accepted value as in React, including after prop changes
to a closed visited popup and reopening it. Hidden measuring
DOM in AutoComplete and TreeSelect creates no such history
before the first open.

`listHeight` limits the inner list viewport and defaults to
256px. Actual padding and border are outside that height.
`listHeight=0` removes the limit. `virtual` defaults on and
inherits `ConfigProvider.virtual`. An own prop overrides the
provider. Explicit `undefined` selects the default even with
provider `false`, as upstream. `popupMatchSelectWidth=false`
disables virtualization, while numeric 0 leaves it on.
`listItemHeight` estimates unmeasured rows and defaults to
`token.controlHeight`, usually 32px. Actual heights of mounted
rows, including AutoComplete groups, are measured individually.
A zero estimate disables the window and retains the original
accessible listbox.

### Scrollbar visibility

`showScrollBar` accepts `true`, `false`, or `'optional'` in Select
and AutoComplete. The boolean settings control an overflowing virtual
list's scrollbar while the list stays open. Switching
from a boolean to `'optional'` or the default shows the bar for
three seconds. Scrolling and `scrollTo` restart that period.
Hidden scrollbars still allow list navigation and scrolling.

In Ant Design React 6.6.8, an open list retains its first boolean
setting when that setting changes. The optional mode's previous
timer can also hide the scrollbar after changing to `true`.
Svelte applies the current boolean immediately and clears the
optional timer when the setting changes to a boolean.
[React measurements](../../../tests/reference/ant-design-select-scrollbar-visibility-reference.json) ·
[Browser tests](../../../tests/browser/select/select-scrollbar-visibility.spec.ts)

`onPopupScroll` receives
the inner holder's native scroll event, with its `div` as
`currentTarget` and `this`. With `virtual=true`, the accessible
listbox includes neighbors of the active option and the
visible window contains measured rows. `virtual=false`
puts every option in the listbox.

`bind:this` exposes `SelectRef` or `AutoCompleteRef` with
`focus(FocusOptions)`, `blur()`, and `scrollTo(config)`.
`bind:nativeElement` points to `div.ant-select` and
`bind:inputElement` to the editor. A number passed to
`scrollTo` is an index. An object accepts `index` or `key`,
`align` (`'top'`, `'bottom'`, or `'auto'`), and `offset` as a
number or function of measured `getSize`. `{top,left}` sets
the scroll position. A virtual key request follows the option through
owner updates while alignment is pending. An index addresses the current
option order. `null` and `undefined` show the bar
without changing position. Before first open, scrolling
is skipped. Closed index and key requests are ignored.
A closed `{top,left}` position applies to the viewport after
opening. This keeps DOM and the virtual window consistent
where rc-select 1.10.1 can reopen with different offsets.
[Virtual key and index measurements](../../../tests/reference/ant-design-virtual-key-scroll-reference.json)

`onActive(value|null)` reports the active option.
`defaultActiveFirstOption` defaults to `true` in Select and
`false` in AutoComplete. Multiple activations in one
microtask keep only the last callback. After unmount it is
skipped. Existing native values, forms, controlled search on
close, and synchronous blur are preserved.

When an open list has no active option, ArrowUp starts one row before the
last row in the cycle and continues past group headings and disabled options.
A changed query or row count resets activation. Reordering the same number
of rows with the same query keeps the active index. Enter in a single Select
closes the list if there is no selectable active row and retains the accepted
value. After an uncontrolled search with no matches, this calls
`onOpenChange(false)`, `onSearch('')`, then `onActive(null)`.
[React keyboard measurements](../../../tests/reference/ant-design-select-active-keys-reference.json)

In an open single Select, Tab and Shift+Tab confirm the active option
and keep focus in the editor. `onKeyDown` sees the prevented key after
selection and before `onOpenChange(false)`. Once the list closes, the next
Tab moves focus. Without a selectable active row the list requests closure
and leaves focus traversal to the browser.

In `multiple` and `tags`, Tab moves focus without toggling the active
option. If an application cancels traversal and keeps focus in the editor,
the list stays open. Moving to the native clear or remove button closes
the list and keeps that button focused.

In React 6.6.8, pressing Tab repeatedly with an active
option alternates selection and deselection while keeping focus in the
editor. Svelte preserves keyboard access to the next control.
[Tab and focus measurements](../../../tests/reference/ant-design-select-tab-focus-reference.json)

Choosing a single option clears local search. Select reports activation
against the filtered rows before requesting that the parent close the list.
If the parent keeps it open and the row count changes, activation resets
on the full list. A second Enter selects the newly active option.
If the parent accepts the request, reopening targets the selected option.
[Selection and activation measurements](../../../tests/reference/ant-design-select-search-release-reference.json)

On macOS, `Ctrl+N` and `Ctrl+P` move through enabled options in an open list.
They keep focus on the editor and leave the browser's default key handling
available. The shortcuts also apply to AutoComplete and custom editors.
[Keyboard comparison](../../../tests/reference/ant-design-select-platform-keys-observation.json)

In an open list, plain Home and End move to the first and last enabled
options. With Shift, Ctrl, Alt, or Meta, the browser handles Home and End
and the active option stays in place. For example, Shift+Home selects
text from the caret back to the start of the line.
[Caret and selection measurements](../../../tests/reference/ant-design-select-held-keys-observation.json)

Search defaults off for single and on for multiple.
`showSearch` overrides those defaults. Tags always allows
search, including with `showSearch={false}`. Clicking an
option in multiple mode adds or removes it, clears search,
and preserves the open list and field focus. Display
deduplicates selected values in first-occurrence order and
keeps their types. Numeric `0` and string `"0"` are distinct.
The owner's array is left intact.

The remove button or Backspace with empty search removes an
enabled selection. Backspace uses the last available selection,
including when Ctrl, Alt, or Meta is held. After a keydown with a
nonempty query, tag removal waits for 250 ms without keydowns.
This also applies after Ctrl+Backspace erases a word or Enter
confirms an option and clears the query.
Disabled options cannot be selected or removed individually,
even if already selected. `allowClear` shows a clear button for
all values. A user change sends a new callback array. Mutating
it leaves the binding intact. External value and option updates
skip `onValueChange`. A temporarily missing selected option
retains its last known label and disabled state in single
and multiple. Its reappearance takes the current values.
An option never present uses `String(value)`. The cache holds
only current selections and clears entries on deselection.

For a standalone control, `defaultValue` accepts a readonly
array copied once. With binding, set the initial value in
the owner and omit `defaultValue`. Pass `[]` to clear.
In multiple and tags modes, native form reset closes the list and restores the
initial `defaultValue` or an empty array for a local selection. It writes that
array to a binding without callbacks. With an explicit `value`, the owner's
selection governs the reset. The `form` attribute associates an external form.
A canceled reset leaves Select intact. Form's model resets
via `resetFields`. Single mode retains its owner-managed reset.

With `name` or `FormItem.name`, each selection contributes a
FormData field of the same name. For example,
`new FormData(form).getAll('teams')` returns strings such as
`['0', '1']`. Empty selection gives `[]`, and disabled omits the
values. Search text is excluded. Native `required` in multiple
mode checks for selected values, including 0, and leaves
search text optional. `locale.removeText` labels removal and
`locale.selectRequiredText` sets the native required message.

In Form, pass `value={form.values.teams}` and
`onValueChange={(value) => form.setFieldValue('teams', value)}`.
Type the array explicitly, for example
`createForm<{ teams: number[] }>({ initialValues: { teams: [] } })`.
`required` rejects an empty array, and `min` and `max` bound the
number of elements.

## Placeholder

`placeholder` accepts text, numbers, a Snippet, or nested arrays of content.
For markup, pass a parameterless Snippet as `placeholder={hint}`.
Text and numbers also supply the native editor's placeholder attribute.
During search, the single selector hides its hint and multiple and tags
remove theirs. Selecting an option removes the hint, and clearing
restores it. With rich content, `aria-label` can name the editor and list.
[React placeholder measurements](../../../tests/reference/ant-design-select-placeholder.json)

## List visibility

`defaultOpen` sets only initial visibility. `open` controls it.
`onOpenChange` reports a request that the owner can accept or
reject. Use `bind:open` for two-way Svelte state. External `open`
changes and `defaultOpen` leave `onOpenChange` and field focus untouched.

Include `'focus'` in `showAction` to request opening before `onFocus`.
Pointer and keyboard actions retain their own triggers. A pointer press
on a closed standard selector can request opening twice, through focus
and through the press. A replacement root keeps its click toggle, which
can close a popup just opened by focus. For ordinary native blur, the default
editor reports the close before `onBlur`. Presses on the
[popup padding](#mouse-boundary) defer the close until focus settles.
An outside press that moves focus produces one close request. Blur caused by
removing the field in that request's handler belongs to the same request.
[React focus action measurements](../../../tests/reference/ant-design-choice-focus-action-reference.json)

The standard selector and `components.input` request outside dismissal when
`mousedown` bubbles to the window. An authored outside control can stop that
event. A canceled touch leaves the list open while the editor keeps focus.
Pressing an option or a selected tag in a neighboring Select reaches this
boundary even when that field keeps its own editor focused.
`components.root` handles outside `mousedown` and `contextmenu` in capture and
includes popups owned by the list, even in separate portals. A native range can
move focus on `pointerdown`, before a touch is canceled. The ordinary blur
rules still apply when it moves focus away from the editor.
[Outside press comparison](../../../tests/reference/ant-design-choice-outside-press-reference.json)

```svelte
<script lang="ts">
  import { Select } from '@woodger/antd';
  let open = $state(false);
  const options = [{ value: 'a', label: 'Alpha' }];
</script>

<Select {options} bind:open />
<!-- The owner can accept only permitted requests. -->
<Select {options} {open} onOpenChange={next => { open = next; }} />
```

`open` takes precedence over `defaultOpen`. Removing controlled
`open` returns to closed uncontrolled state as with upstream
`useControlledState`. Changing `defaultOpen` after mount does
not reopen the list. Disabled hides the popup. Uncontrolled
state closes and stays closed on re-enable. Explicit
`open=true` preserves the owner's request and shows the popup
when enabled again. These transitions produce no callbacks.
External closing in single mode clears local search. The
owner updates controlled search. Input DOM, selections, and
focus remain. External opening accounts for the selected
single value when choosing the active option. ArrowUp on
user opening keeps the existing native behavior of moving
to the last enabled option.

If the parent keeps `open=true` after Escape, the query, filtered
options and active option stay in place. Select sends no empty
`onSearch` event. With a nonempty single-mode query, the same applies
when the parent declines a close request after blur. Returning focus
to the editor synchronously during that blur cancels the request.

If the parent keeps a searchable single Select closed, the local query
stays visible in place of the placeholder or selected label. Blur and
repeated opening requests preserve the filter. When the list opens,
keyboard navigation starts in the filtered results.

In a closed searchable single field, plain Enter and Space each request
opening twice, once from the editor and once as the key event bubbles.
Inserting a space also triggers the usual input request. An inherited
search configuration with a `textarea` follows the same sequence.

Up and Down with Ctrl, Alt, or Meta stay with the closed
editor. They move the active option while the list is open.
[Closed editor comparison](../../../tests/reference/ant-design-select-closed-editor-reference.json)

With empty results, `notFoundContent=null`, `false`, or the empty
string hides the popup and retains raw `open` and input. A single
field continues to display the query, including a controlled
`searchValue`. The popup returns when options appear. Numeric 0 is visible.
Upstream Select hides it due to a falsy check.
`notFoundContent` accepts shared `RenderEmptyContent`,
including booleans and readonly arrays. The form still resets
multiple and tags without callbacks and closes `bind:open`.
Explicit controlled `open` remains with the owner.

In multiple mode, leaving the editor with Tab or blur while the empty
popup is hidden preserves the pending opening, including `bind:open`.
Blur clears the local query even with `autoClearSearchValue=false`.
The owner retains a controlled query. If clearing the filter or loading
options brings back matches, the list reappears without taking focus
or firing another `onOpenChange`. Any resulting `onActive` follows
`onBlur`.
[Empty options comparison](../../../tests/reference/ant-design-choice-empty-options-reference.json)

SSR always emits `aria-expanded=false` without a popup or
calls to `optionRender` or the getter. Current state applies
on mount. React defers closing through MessageChannel.
Svelte updates the editor and open state immediately. The panel
can still paint its [leave phase](#popup-motion).
[25 client and React SSR scenarios](../../../tests/browser/fixtures/ant-design-select-open-reference.json) ·
[Browser tests](../../../tests/browser/select/select-open.spec.ts) · [SSR and public types](../../../tests/package/select/select-open.ssr.test.ts)

### Editor focus and tab order

`autoFocus` focuses a newly mounted editor. Server markup emits the
`autofocus` attribute so the browser can handle the initial focus before
hydration. Updating `autoFocus` on a mounted field changes its attribute
without moving focus. `tabIndex` controls the editor's tab order. Use `-1`
to skip it during sequential navigation.

Native `autofocus` and `tabindex` take precedence over the inherited settings.
An editor configured with `components.input` can supply its own attributes.
A `components.root` replacement owns its focus and tab order.
[React focus settings measurements](../../../tests/reference/ant-design-choice-editor-focus-settings-observation.json)

### Mouse boundary

`onMouseEnter` and `onMouseLeave` report entering and leaving the selector.
The callback's `currentTarget` is the selector root, including a registered
`components.root` replacement. Moving into the popup leaves the selector
even when `getPopupContainer` mounts the popup inside that root. Moving
back from the popup enters it again.

The callbacks expose the boundary event type and the DOM `relatedTarget`.
`preventDefault()` applies to the original mouse movement. Lowercase
`onmouseenter` and `onmouseleave` follow the receiving element's native
DOM boundary.
[React mouse measurements](../../../tests/reference/ant-design-choice-mouse-events-observation.json)

`onMouseDown` reports a press at the standard selector after opening
logic, and inside the popover content before option selection. A selector
press that closes the menu reports the press before the close. Mouse and
touch selection preserve the current focus. An explicitly focused native
option returns focus to the standard editor on selection. Focusable content
supplied by `popupRender` can receive focus, and native editor handlers keep
their own targets and cancellation.
[Option focus reference](../../../tests/browser/fixtures/ant-design-select-option-focus-reference.json)

A press on authored popup content can blur the editor and still deliver
the content's click with the panel open. In `multiple` mode, moving focus
into an authored control clears uncontrolled search. Leaving focus from the popup
requests close on the next task. Returning focus to the selector or
popup before that task keeps it open. A popup mounted inside the selector
has its own focus boundary.

Pressing the popover's outer padding lets the editor blur. If focus stays
outside the selector and popup, `onOpenChange(false)` follows `onBlur`.
Returning focus before the pending close keeps the popup open. Only popover
content emits a popup `onMouseDown`.

`onClick` belongs to the selector or the registered replacement root,
including when `getPopupContainer` mounts the popover inside it. Authored
native handlers follow the popover's physical DOM path.
[Original gap measurements](../../../tests/reference/ant-design-select-press-events-observation.json) ·
[Affix, popup and touch measurements](../../../tests/reference/ant-design-select-press-surfaces-reference.json) ·
[Popup padding measurements](../../../tests/reference/ant-design-choice-popup-padding-observation.json) ·
[Authored popup measurements](../../../tests/reference/ant-design-choice-popup-content-observation.json)

## Option content

`optionRender` accepts either a Snippet or
`{ render: (option, { index }) => content }` for the contents of the
native option button. Both receive `(option, { index })` with
key, value, raw label, the current result record in `data`,
and `groupOption=true` for group children or `false` for flat
items. Group headings skip the renderer. Keys follow the
shared data rules. Extra data fields and mapped labels are
`unknown`, so narrow complex values in TypeScript.

```svelte
<script lang="ts">
  import { Select, type SelectFlattenOption } from '@woodger/antd';
  const options = [{ value: 'happy', label: 'Happy', emoji: '😄' }];
</script>

{#snippet optionRender(option: SelectFlattenOption<string>, info: { index: number })}
  <span aria-hidden="true">{option.data.emoji}</span> {option.label} ({info.index + 1})
{/snippet}
<Select {options} {optionRender} />
```

The index follows the current order after filtering and
sorting. Regular `data` retains the original option reference.
Filter and sort can create upstream shallow group copies.
Keys and extra fields are retained. `maxCount` affects
button availability and leaves raw `disabled` in `data` intact.
Synthetic tags and selected values outside options receive
the corresponding temporary object. Selected labels, token
matching, callbacks, and FormData use the existing data
independently of the renderer. A producer can return nested arrays,
Snippets, or `0`. Empty results leave a selectable option without content.
Native option buttons
cannot contain nested interactive controls.

Changing or removing the renderer in an open list preserves
the input, query, selection, and focus. Closed SSR does
not call `optionRender`. Native value keys and option
styling are retained. Groups, `fieldNames`, and raw option
attributes use the shared data pipeline. Semantic slots are
described below. [16 upstream cases](../../../tests/browser/fixtures/ant-design-select-option-render-reference.json) ·
[Computed option measurements](../../../tests/reference/ant-design-select-option-producer-reference.json) ·
[Browser tests](../../../tests/browser/select/select-option-render.spec.ts) · [SSR and types](../../../tests/package/select/select-option-render.ssr.test.ts)

## Popup and semantic styling

An embedded popup inherits its owner's layer.
[Owner layer](../theme-context.md#layering-nested-panels)

`popupRender` is a pure function receiving the original menu
Snippet. It can return that Snippet, a scalar or array, or a
Snippet receiving the original menu as an argument.

```svelte
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Select } from '@woodger/antd';
  const options = [{ value: 'reader', label: 'Reader' }];
</script>

{#snippet popup(originMenu: Snippet)}
  <section>
    <header>Roles</header>
    {@render originMenu()}
    <footer>Additional information</footer>
  </section>
{/snippet}

<Select {options} prefix="Role" popupRender={() => popup}
  classNames={({ props }) => ({ root: props.disabled ? 'blocked' : 'available' })}
  styles={{ input: { color: 'navy' }, popup: { root: { maxHeight: 320 } } }} />
```

The function runs even when closed, including during SSR.
A returned Snippet creates DOM after first opening and
retains state on close. Changing or clearing the renderer
on a closed, previously visited popup updates its content on
the next open. Snippets retain normal Svelte reactivity.
`null`, `undefined`, `false`, and the empty string leave a
custom popup empty. Without the original menu, arrows and
Enter do not select options and Escape leaves the popup
open. Blur and outside dismissal retain their normal
behavior. Custom popup clears FormItem status and feedback
and Compact while preserving Form disabled state, variant,
errors, and warnings.

`classNames` and `styles` take an object or pure function
`({ props }) => map`. Metadata keeps supplied props with
resolved variant, status, disabled state, and size. Functions
also run during SSR. Select metadata treats omitted `value`
or `open` the same as explicit `undefined`.

Select slots are `root`, `prefix`, `suffix`, `input`,
`placeholder`, `content`, `item`, `itemContent`, `itemRemove`,
`clear`, and `popup.root`, `popup.list`, and `popup.listItem`.
`classNames.popup` also accepts a string. `prefix` is a scalar,
array, or Snippet. A falsy scalar, including 0, leaves out the
affix.

CSS objects accept camelCase properties, numbers, and custom
properties. An own `undefined` clears a previously set property.
Changed properties update individually so shorthand and
longhand order and previous declarations follow React
behavior. In Select, object `style` and semantic root style
the control itself, while existing string `style` and
`class` apply to the outer native container. AutoComplete
has one root. `rootClassName` applies to control and popup.

In multiple and tags with semantic styling, input width
is recalculated on search text changes. Changing only
`fontSize` does not measure. As in Ant Design, measurement
clears inline `styles.input.width`. Resupplying the same
width leaves it cleared until that property's value changes.
SSR renders the supplied width without measuring.

`ConfigProvider.select` supplies shared `class`, `style`,
`classNames`, `styles`, `variant`, `showSearch`, icons, and
boolean or object `allowClear`. Local values take precedence.
An explicit nested select record replaces the parent.
AutoComplete uses the same settings and retains its
`allowClear=false` default.

## Popup motion

`transitionName` defaults to `${ConfigProvider.prefixCls}-slide-up`.
An empty string disables named motion. A nonempty `animation`
takes precedence and uses `${selectPrefix}-dropdown-${animation}`.
Custom names use consumer CSS. Set `theme.token.motion` to
`false` to prepare and position the panel without an active effect.

The inherited `choiceTransitionName` is available to semantic callbacks.
rc-select 1.10.1 consumes the setting before passing attributes to the
DOM. Changes to choices use the current immediate rendering.
[React and browser checks](../../../tests/browser/select/choice-transition.spec.ts)

The first opening uses `appear` and later openings use `enter`.
Closing updates `aria-expanded` and disables pointer interaction
as `leave` begins. Reopening during leave keeps the panel.
The default Select list unmounts after leave. Once a custom
popup has opened, Select retains it across later closes and
when switching back to the default menu. AutoComplete retains
its visited panel. Transform transitions on the fixed surface
use an animation on that same node.

Initially open Select and AutoComplete render a closed editor on
the server. The first client opening keeps the hydrated editor
and its focus. [React captures](../../../tests/reference/ant-design-select-popup-motion-reference.json) ·
[Browser tests](../../../tests/browser/select/select-popup-motion.spec.ts) ·
[Hydration](../../../tests/browser/select/select-popup-motion-hydration.spec.ts) ·
[SSR](../../../tests/package/select/select-popup-motion.ssr.test.ts)

## Icons and clearing

Select and AutoComplete support `suffix`, `suffixIcon`,
`loadingIcon`, `showSearch.searchIcon`, `menuItemSelectedIcon`,
and `allowClear={boolean | { clearIcon, label }}`. In multiple
and tags, Select also accepts `removeIcon`. Icons except
`suffix` inherit from `ConfigProvider.select`, with local
props taking precedence. A nested select record replaces
its parent in full.

`suffixIcon` changes the default icon. Without a local
value, loading uses `loadingIcon`, open search uses
`searchIcon`, and the remaining cases use provider
`suffixIcon` or the arrow. Local `suffixIcon={null}` hides
the icon and retains its wrapper for Form feedback when
present. `suffix` replaces all content including feedback.
Its `null` or `undefined` returns to default resolution.

`suffix`, `menuItemSelectedIcon`, and `removeIcon` accept a
scalar, array, or pure function returning a scalar, array,
or Snippet. For these three props, put a static Snippet in
an array or return it from the producer. A function is
treated as a producer. Other icon props take Snippets
directly.

```svelte
<script lang="ts">
  import { Select, type SelectSuffixInfo } from '@woodger/antd';
  let value = $state('a');
  const options = [{ value: 'a', label: 'Alpha' }];
</script>
{#snippet arrow()}<span aria-hidden="true">⌄</span>{/snippet}
<Select {options} bind:value suffix={(info: SelectSuffixInfo) => info.loading ? '…' : arrow}
  allowClear={{ clearIcon: '×', label: 'Clear selection' }} aria-label="Value" />
```

A suffix producer receives one new object with its own
`{ searchValue, open, focused, showSearch, loading }` fields.
Missing `loading` remains `undefined`. The function also
runs on closed controls and during SSR, so keep it pure.
In AutoComplete, `searchValue` is the main `value` without
temporary backfill. Omitted `suffixIcon` hides the default
icon, including provider defaults. Own
`suffixIcon={undefined}` enables default selection. A custom
suffix and Form feedback work independently.

A `menuItemSelectedIcon` producer gets
`{ value, disabled, isSelected }` for each leaf option.
`value` honors `fieldNames`, and `disabled` reflects row
state and `maxCount`. AutoComplete passes `isSelected=false`.
A static truthy icon is shown only on a selected option.
A producer returning `undefined` uses the upstream fallback.
A `removeIcon` producer receives a single `undefined` argument
only for a regular closable tag's remove button. Custom
`tagRender` and the summary tag do not call it. Default
SVGs, wrapper classes, and mouse handling follow Ant Design
6.6.8.

An `allowClear` object replaces the button's content and
accessible name. Falsy `clearIcon` uses `×`. `label=''` preserves
the empty string. `null` and `undefined` use `Clear`.
Boolean `true` retains the native localized name, as does the
existing AutoComplete `clearIcon` Snippet without a label.
Clearing multiple or tags at `maxCount` clears selection
and leaves the old search and `onSearch` untouched. The
owner updates controlled search. Clearing a single selection
keeps a controlled query with its owner. After close, the
retained query and its clear button are hidden.

The clear action uses the selection and callbacks present when it starts.
A synchronous reset in `onClear` still completes the value notification
for that selection. `bind:value` receives the cleared value even when
`onClear` removes the field. The search callback keeps its original listener.
If the owner removes the focused editor, native blur can close the list
during removal. The clear action discards the draft in tags mode.

In multiple and tags modes below `maxCount`, clearing calls the original
`tokenSeparators` function with `''` after the value change and before any
search notification. This also runs when the query is already empty.
Clear discards the returned tokens so the selection stays empty. The
React 6.6.8 reference can select values again when the splitter returns tokens.
[React clear measurements](../../../tests/reference/ant-design-select-token-owner-reference.json)

`onInputKeyDown` receives the input event after upstream
default prevention for arrow keys. Its `preventDefault`
leaves navigation intact, and `stopPropagation` stops it
in an open list. Native Select `onkeydown` can still cancel
handling. Custom icons retain mousedown and click and editor
focus on selection. This is also checked with standard
declarative Svelte handlers.

The key uses the opening state and the root listener present before
`onInputKeyDown`. If that hook opens the list, a later key can navigate
or confirm it. An open list uses the latest options after the hook.
Removing the field stops option handling and keeps the bubbling key's
original root listener. Backspace removes the last eligible tag seen
when the key began. A closed tags submission still completes if the
input hook removes the field during the same key event.
[Keyboard owner comparison](../../../tests/reference/ant-design-choice-keyboard-owner-observation.json)

When Escape dismisses the open list in the standard editor or `components.input`,
`onInputKeyDown` and the selector's `onKeyDown` run before `onOpenChange(false)`.
The list consumes the key at the selector, so a containing dialog stays open.
A replacement popup that omits the list leaves Escape to its parent.
[Escape comparison](../../../tests/reference/ant-design-choice-escape-events-observation.json)

The browser comparison covers 15 React owners and 195 actions,
and SSR covers 142 states. Additional checks cover closed
tags submission, `maxCount`, and keyboard hooks. Full original
records are stored losslessly in gzip. The manifest lists
hashes and independent runs, including an additional
pure-menu run. Native editor, ref, buttons, localized names,
and immediate open-state updates are preserved. A separate manifest
describes public React comparisons for plain empty content
and parent-driven closing, alongside the original corpus.
[Browser comparison](../../../tests/browser/select/select-icons.spec.ts) · [SSR](../../../tests/package/select/select-icons.ssr.test.ts) ·
[Additional checks](../../../tests/browser/select/select-icons-edges.spec.ts) · [Manifest](../../../tests/browser/fixtures/ant-design-select-icons-source-manifest.json) ·
[Public React comparisons](../../../tests/browser/fixtures/ant-design-select-icons-boundary-source-manifest.json)

## Replacing the root and input

Select and AutoComplete accept `components={{ root, input }}`.
`input` replaces the editor inside the default field. `root`
replaces the entire field, omitting the default input, content,
prefix, suffix, and clear and skipping `components.input`. Pure
`suffix` and semantic `classNames` and `styles` still run, including
in SSR. Typing in a custom root does not by itself change search
or the selected value.

A slot accepts a tag string, Snippet with `{ attributes, register }`,
`{ render, props }`, or `{ element, props, ref }` for a native
element. Attributes use Svelte DOM names such as `class`, `oninput`,
`onkeydown`, `onfocusin`, and `onfocusout`, with CSS string style.
`SelectComponents`, `SelectRootContext`, and `SelectInputContext`
are exported. DOM type parameters follow the existing parameters.
[Type declarations](../../../src/lib/select/select-components.types.ts)

```svelte
<script lang="ts">
  import { Select, type SelectInputContext } from '@woodger/antd';
  const options = [{ value: 'a', label: 'Alpha' }];
</script>
{#snippet editor({ attributes, register }: SelectInputContext<HTMLTextAreaElement>)}
  {@const { value, ...rest } = attributes}
  <textarea {...rest} {value} rows="3" {@attach register}></textarea>
{/snippet}
<Select {options} components={{ input: editor }} aria-label="Value" />
```

Apply the supplied attributes and register the actual DOM through
an attachment. `register` returns cleanup. Attachments do not run
in SSR. Composite registration accepts
`{ nativeElement, inputElement?, focus?, blur? }`.
`nativeElement` and `inputElement` remain public bindable props
and methods are available through `bind:this`. On a composite
without `focus` or `blur`, the corresponding method does nothing,
with no DOM fallback on `nativeElement`. An element descriptor's
`ref` callback gets DOM on attachment and `null` on cleanup.
It skips React composeRef's repeated detach and attach for retained
DOM.

Generated root attributes override custom `props`, and internal
callbacks run before custom ones. The root receives no generated
ID, class, style, value, disabled state, or placeholder. The
renderer supplies the replacement's attributes. For an input,
custom `props` override generated attributes, including value,
class, and style, and custom callbacks run first.
`SelectInputOwnProps` allows `style: SelectStyle` as a CSS object,
string, or `null`. `context.attributes.style` remains a CSS string
and the root's own style retains its DOM type. AutoComplete's
existing `children(control)` takes precedence over the input slot
and keeps its register action.

The reference contains 13 independently repeated owners, 138
actions, and 51 SSR states for single Select and combobox.
The separate SSR-to-hydration comparison adds six owners and 34
actions covering pre-hydration drafts and caret, `defaultValue`,
textarea and composite refs, DOM identity on hydration and
replacement, events, and cleanup. The original manifest stores
both SSR serializations and a byte-identical independent repeat.
[Reference and manifest](../../../tests/browser/fixtures/ant-design-select-components-source-manifest.json) · [SSR-to-hydration comparison](../../../tests/browser/select/select-components-hydration.spec.ts)
· [Original manifest](../../../tests/browser/fixtures/ant-design-select-components-hydration-source-manifest.json)

On input-to-root replacement, the disappearing default root's
blur stays uncalled. Full removal of a focused AutoComplete
retains the synchronous native blur while connected, before DOM
removal and `onDestroy`. Upstream does not call blur. The late
upstream `onOpenChange(false)` after removal is recorded raw.
Svelte cancels pending close and prevents late callbacks.

The separate multiple and tags reference has six owners, 72
actions, and 29 SSR states with input and textarea and function
and element slots. Svelte keeps distinct values and keys for
`1` and `'1'`. After a React key collision, canonical upstream tags
leaves a stale `Number one` row in the popup. A paired upstream run
with explicit `option.key` was captured separately, also with six
owners, 72 actions, and 29 SSR states. Its first and repeated
runs match byte for byte. That comparison is used only for popup
DOM after the exact collision check. Root, editor, layout, model,
events, and producer logs use the original upstream run. Both raw
versions are kept in full. All six upstream CSR diagnostics concern
disabled and numeric tags. [Original multiple and tags reference](../../../tests/browser/fixtures/ant-design-select-components-modes-source-manifest.json)
· [Paired run with explicit keys](../../../tests/browser/fixtures/ant-design-select-components-modes-keyed-source-manifest.json)

Width measurement depends on input value and `syncWidth`. Updating
only custom width applies CSS without measuring. CSSOM keeps
logical property history independently of width cleared by measurement.
The composite probe records a separate upstream CSR TypeError
reading `handle.style` and one successful SSR state. Two Svelte
cases measure the actual typed textarea behind a composite handle
without a style or scrollWidth shim. The AutoComplete custom-style
reference contains two owners, 20 actions, and 16 SSR states. With
`syncWidth=false`, custom width survives typing, disabling, and
clearing. Without an input slot, the existing native editor and
tag path applies. [Composite probe](../../../tests/browser/fixtures/ant-design-select-components-modes-composite-reference.json.gz) ·
[Two native safety cases](../../../tests/browser/select/select-components-modes-composite-safe.spec.ts) · [AutoComplete custom styles](../../../tests/browser/fixtures/ant-design-select-components-ac-style-source-manifest.json)

The CSS object initialization reference contains two intrinsic
editors, eight client paths, 96 actions, and two initial SSR states
with both React serializations. It covers CSR, ordinary hydration,
different server and client CSS objects, and pre-hydration DOM
style changes. CSR applies properties in source order. Hydration
preserves the actual CSSOM and initial style text until the first
style update. Client props separately establish history for later
setter updates. During CSR, intrinsic INPUT and TEXTAREA use
Svelte dynamic elements. At hydration, public Svelte
`createRawSnippet` takes the original editor directly from the
current SSR subtree and preserves DOM, focus, and selection. The
Svelte compiler still generates input and textarea SSR markup.
Existing root branches, CSS string `context.attributes.style`, and
the CSS-string API are preserved. The public ref sees initial
styles and textarea `defaultValue` before width measurement.
[CSS object initialization reference](../../../tests/browser/fixtures/ant-design-select-components-own-style-init-source-manifest.json)

CSR and hydration repeats differ only in computed custom
property order, which CSSOM leaves unspecified. All names,
values, and priorities are checked, and order stays strict for
ordinary computed properties, author inline declarations, and DOM
attributes. Both raw variants are kept. Existing native light
scheme, private token aliases, and the exclusion of deprecated seed
variables are accounted for separately. The native popup stylesheet
registers three scale properties. The editor must have their computed
initial value of `1`. The browser check also verifies the exact
`data-ant-select-popup-motion` marker in the settled popup's attribute
order. [CSSOM specification](https://drafts.csswg.org/cssom/#dom-window-getcomputedstyle)
· [Deprecated seed variable exclusion](../design-tokens.md)

Separate minified client and SSR builds of the public package
were checked on the same eight paths and 96 actions. Two SSR
states avoid DOM access. Observers, timers, frames, and ports
tracked by tests are released on removal and still clear after
1000ms. The build-mode check distinguishes fixed dev and prod
popup hash classes. Other classes and their order, CSSOM, and
geometry use the existing reference. [Build-mode check](../../../tests/package/select/select-components-own-style-popup-build-mode.test.ts)

The separate hydration ownership reference checks independent SSR
roots in one document and direct targets in open and closed
ShadowRoots without mandatory `idPrefix`. It has 12 scenarios,
16 hydrated roots, and 60 actions. The full upstream repeats match
byte for byte. Checks cover the original editor, first authored
ref, focus, value and defaultValue, selection, CSSOM, updates,
tag replacement, and independent root cleanup. React layout commit
and Svelte onMount, synthetic and native events, and the deprecated
getter for a free AutoComplete option have separate exact comparison
rules. Both raw snapshots are retained.
[Hydration ownership reference](../../../tests/browser/fixtures/ant-design-select-components-hydration-ownership-source-manifest.json)

Twenty native editor update regressions check own `undefined`
and `null`, value and defaultValue, checked and defaultChecked,
and textarea content. Initial hydration follows measured React
semantics. Later setters retain Svelte behavior, including distinct
CSR and hydration defaults. Overall family hydration coverage
remains partial. [20 native editor update regressions](../../../tests/browser/select/select-components-controlled-removal.spec.ts)

The separate upstream responsive reference includes two owners,
12 actions, and two initial SSR states. The first and repeated runs
are byte-identical. It covers direct input and a Fragment with a
live adornment. Fitting measures the entire suffix, preserving
upstream summary width cache, offset, and render cap. During SSR,
data tag wrappers are absent, the `+ 4 ...` summary is hidden, and
suffix has order 0. On initial open, the measured width of the
still-closed input is published first, then the list opens.
Native remove accessibility, inert behavior, and cleanup remain.
In CSR, the position of one generated INPUT style attribute is
treated as a Blink lazy CSSOM difference. SSR accounts separately
for Svelte hoisting a style attribute on responsive wrappers.
Two exact empty Text anchors in the CSR Snippets are checked
against compiler structure. Authored text, SSR, and hydration
are unaffected. Other attributes, declaration order and values,
CSSOM, boxes, and full raw snapshots remain strict.
[Upstream responsive reference](../../../tests/browser/fixtures/ant-design-select-components-responsive-source-manifest.json)

Custom editor scenarios compare with one React reference on
the repository's standard Chromium. For `input`, compare outer
bounds, padding, and horizontal overflow
(`scrollWidth - clientWidth`) to account for how the engine includes
padding differently in the two measurements. Computed flex
`align-items` values `flex-start` and `flow-start` represent the same
alignment. Author declarations and their order are compared
against upstream CSSOM. [Size and style tests](../../../tests/browser/select-components-layout-assertions.ts)

The custom `tagRender` and leading prefix reference adds two owners,
18 actions, 20 CSR states, and two SSR states with both React
serializations. It measures the entire Fragment tag. The leading
prefix is outside Overflow. Tests cover container, prefix, and
tag width changes, search, restoring the prefix, and actual tag
removal. The two upstream runs have matching DOM, CSSOM, and
geometry snapshots. Repeated and reordered equivalent render calls
and original raw graphs stay separate. `tagRender` arguments keep
seven own fields in upstream order. The summary has `value`, `index`,
and `onClose` with `undefined`.
[Custom tagRender and leading prefix reference](../../../tests/browser/fixtures/ant-design-select-components-responsive-tag-prefix-source-manifest.json)

With `components.input`, custom tag closing is deferred through
MessageChannel, so `onOpenChange(false)` follows removal. Both ports
close after invocation or cancellation. Unmount cancels the
pending callback. Three resource tests cover ordinary closing,
cancellation by Escape, and immediate unmount.
[Resource tests](../../../tests/browser/select/select-components-tag-close-safety.spec.ts)

A separate upstream comparison and three keyboard regressions
cover pending close cancellation on an already open menu.
ArrowDown cancels the task. ArrowUp and Ctrl+ArrowDown let it
finish. Both full upstream runs are retained. The measured
projection of key, open state, and event name matches. Render
call chronology is outside that comparison.
[Upstream comparison](../../../tests/browser/fixtures/ant-design-select-components-tag-close-key-counter-source-manifest.json) · [Three keyboard regressions](../../../tests/browser/select/select-components-tag-close-key.spec.ts)

Separate minified client and SSR builds of the public package
pass the same 18 actions, 20 CSR comparisons, and two SSR states
without DOM or resources. After both owners are removed and after
1000ms, no tracked observers, mutations, frames, timers, or open
ports remain. Callback and ref logs remain quiet. The broader
responsive matrix, disabled and stale custom callbacks, and
complex style and hydration combinations need further comparison.

The retained `onClose` reference adds two owners, 12 actions,
a callback captured separately after initial settling, and two
initial SSR states. CSR and SSR each match byte for byte between
first and repeated runs. With `components.input`, the callback
retains the display record, while removal reads current records.
A call is allowed with `closable=false`. A stale callback leaves the
model intact and sends `onDeselect` with the current option. A
separate cached-option comparison retains the previous payload
after removal from options. Ordinary native removal and its
disabled guards are preserved. The raw data retain complete
arguments, descriptors, alias identities, events, DOM, CSSOM, and
original diagnostics. [Upstream retained onClose reference](../../../tests/browser/fixtures/ant-design-select-components-tag-close-handles-source-manifest.json)

When `maxTagCount` is omitted, upstream creates an unused summary
ReactElement through `tagRender` but never mounts its body or DOM.
An unrendered Svelte Snippet does not simulate those calls. The
upstream-only summary records retain the seven fields and absence
of body and DOM. The negative checks reject missing fields,
modified aliases, and fabricated summary calls. Other callback
and renderer combinations remain partially covered.
[Browser tests](../../../tests/browser/select/select-components-tag-close-handles.spec.ts) · [SSR tests](../../../tests/package/select/select-components-tag-close-handles.ssr.test.ts) ·
[Negative checks](../../../tests/package/select/select-components-tag-close-handles-boundaries.test.ts)

Replacement DOM, events, complete attributes and producer logs,
refs, and cleanup are covered. The remaining Select and
AutoComplete callback and search features are tracked
in the registry. [Browser tests](../../../tests/browser/select/select-components.spec.ts) · [SSR tests](../../../tests/package/select/select-components.ssr.test.ts)

## Tags

```svelte
<script lang="ts">
  import { Select } from '@woodger/antd';
  let tags = $state<string[]>([]);
</script>

<Select mode="tags" options={[]} bind:value={tags} name="tags" allowClear />
```

Tags mode retains multiple-selection UI, native FormData, required
validation and reset, removal, disabled state, RTL, and the selected
option cache. Omitted options use an empty array. Free strings add
temporary options. Selected values outside current results remain in
the list with their cached label and disabled state. Numeric 0 and
string `"0"` remain distinct keys. By default, tags filters by an
uppercase substring of `value`, as upstream. Set
`showSearch.optionFilterProp="label"` to search labels. A string array
matches any of the named own fields. Single and multiple without
explicit fields retain label and NFKD search. A `filterOption` predicate
overrides field selection.

`showSearch.filterSort` sorts filtered results, including missing
selected options and synthetic tags. The comparator
`(optionA, optionB, { searchValue }) => number` gets original option
objects and current search text. The result follows `Array.sort`.
Equal items keep their order, and the owner's array stays intact.
Without a comparator, prior order is preserved. Callback, option,
and query updates affect the open list while preserving input DOM
and selected values. With controlled search, the comparator receives
the owner's accepted text. Group sorting follows upstream and
recurses through literal `options`. A renamed children field is
skipped by this recursion. [Official UMD 6.6.8 sort reference](../../../tests/browser/fixtures/ant-design-select-sort-reference.json)

Enter selects the active option, including a new one. With an
uncontrolled closed list, native behavior opens and selects the first
option on the same Enter. With controlled `open`, Enter when closed
first submits nonempty trimmed input, then calls `onInputKeyDown`
and requests opening, as in upstream input submission. Selecting an
already selected active option again deselects it. Holding Enter
confirms the active option once until key release or editor blur.
The public keyboard callbacks still receive repeated keydowns.
[Keyboard reference](../../../tests/reference/ant-design-select-held-keys-observation.json)

Blur adds the trimmed string without a duplicate. Escape closes
the list and preserves input. Upstream preserves whitespace when
selecting a list option and trims it on blur, and this distinction
is retained. Whitespace-only implicit options are not created. The
raw reference records the upstream issue. A supplied option with
that value remains valid. Clear clears pending search and reports
`onSearch('')`, except when clearing at `maxCount`, and creates no tag.
The owner still controls search. React defers closing via MessageChannel.
A quick Escape and Enter can select the original option with spaces.
Enter after close completes trims input. Svelte retains immediate
updates to the open state and first-option selection in uncontrolled mode. Both React
observations are retained in the manifest and tags tests alongside
the earlier raw reference.

Disabling the focused editor keeps the pending tag in the query. The next
ordinary blur after re-enabling the editor submits it. Ant Design 6.6.8
submits the tag during the disabling blur.
[React comparison](../../../tests/reference/ant-design-choice-disabled-focus-reference.json)

In multiple mode, the closed editor hides the query by default. This
applies both after Escape and when the parent keeps `open=false` after
typing. In the latter case, `onSearch` still receives the text. Opening
before blur restores the text and filtered options. With no selection,
the placeholder returns while the query is hidden. The standard editor
keeps a supplied query in the server markup until hydration. With
`showSearch.autoClearSearchValue=false` or in tags mode, the query
stays visible after Escape.

`showSearch.autoClearSearchValue=false` preserves search on selection
in multiple and tags modes. Multiple blur clears local search without
calling `onSearch`, even if the parent keeps the popup open. Tags blur
finishes input.

## Input separators

`tokenSeparators` works in multiple and tags modes. It accepts a
readonly array of separators or
`(input: string) => readonly string[]`. A detected delimiter
commits all parts, including the last. Values extend selection
without duplicates and the popup closes. In tags, parts become
string values. In multiple, only existing options with a matching
label or explicit `showSearch.optionFilterProp` are accepted. Numeric
keys are not coerced to strings. Whitespace in nonempty parts is kept.

```svelte
<script lang="ts">
  import { Select } from '@woodger/antd';

  let tags = $state<string[]>([]);
</script>

<Select mode="tags" options={[]} bind:value={tags} tokenSeparators={[',', ';', '\n']} />
```

The function gets the full string, including restored pasted line
breaks. An empty result or a single unchanged string leaves regular
search in place. IME defers splitting to `compositionend`. After
splitting, local search clears independently of `autoClearSearchValue`.
The owner controls controlled search. `onValueChange` precedes
`onSearch('')`. The latter runs only if the previous search string
was nonempty. Split input skips intermediate `onSearch` with the
whole original string.

The current edit retains its options and change, selection, and search
listeners when a splitter synchronously updates its owner. Search reset is
reported before the close request, which uses the current `onOpenChange`.
Removing a focused editor can report close and blur during removal. The
edit completes with its original listeners, and that blur discards the
preceding draft.
[React callback measurements](../../../tests/reference/ant-design-select-token-owner-reference.json)

Native paste and composition handlers retain the input receiver and
`preventDefault`. A multiline paste restores literal text and line breaks at
the browser's insertion range. Textareas use the browser's LF-normalized value.
When `maxlength` truncates a paste, the query uses the text accepted by the
browser. Canceling paste or its `beforeinput` leaves the next edit independent.
[React clipboard measurements](../../../tests/reference/ant-design-select-paste-cancellation-reference.json)

Svelte corrects two recorded upstream cases:
multiple skips disabled options and tags skips implicit
whitespace-only values. Existing disabled selections are preserved,
and explicit whitespace options are valid. The upstream defects
remain in raw data. [Raw upstream observations](../../../tests/browser/fixtures/ant-design-select-token-separators-reference.json)

## Tag text length

`maxTagTextLength` limits only visible multiple and tags text and
appends the original `...` on truncation. Full labels and titles,
remove button names, and values are preserved. Single ignores the
limit. Length uses UTF-16 code units as in rc-select. Svelte keeps
valid surrogate pairs intact. A cut emoji half is removed while
retaining other slice behavior, including combining and ZWJ text.
Grapheme clusters can still be split.
The shared reference contains the upstream broken-pair outputs.
Changing length preserves input DOM and values without value
callbacks. [Shared Select and Cascader references](../../../tests/browser/fixtures/ant-design-select-tag-text-reference.json)

## Visible tag count

`maxTagCount` limits visible tags in multiple and tags modes to a
number or `responsive`. Other selections remain in FormData, reset,
cache, and Backspace. The summary tag defaults to `+ N ...` without
a remove button. `maxTagPlaceholder` accepts literal content, nested
arrays, a Snippet, or a descriptor with `render(omitted)`. The Snippet
and descriptor receive `SelectOmittedTag` records in selection order
with typed value and key, full label, disabled state, and title.
`null` and `undefined` props use the default. Returning either value
or a boolean from `render` leaves the summary empty. Strings and
numbers set the stock summary title. Single ignores both settings.

```svelte
<script lang="ts">
  import { Select, type SelectOmittedTag } from '@woodger/antd';
  let tags = $state<string[]>([]);
</script>

{#snippet omittedTags(omitted: SelectOmittedTag<string>[])}
  <span>Hidden: {omitted.map(tag => tag.label).join(', ')}</span>
{/snippet}
<Select mode="tags" options={[]} bind:value={tags} maxTagCount={2}
  maxTagPlaceholder={omittedTags} />
```

Use `` maxTagPlaceholder={{ render: omitted => `Hidden (${omitted.length})` }} ``
to return content as a value. The callback runs before `tagRender` for a
nonempty selection and receives an empty list when all tags fit. Its
result can include Snippets, nested arrays, and `0`.
[React measurements](../../../tests/reference/ant-design-tag-placeholder-reference.json)

Numeric limits follow upstream `Array.slice`, including fractional
and negative counts. `NaN` retains all tags where upstream hides
them. A native remove button being hidden moves focus to the input
unless the owner selected another control. The reference retains
upstream NaN and responsive observations. [References](../../../tests/browser/fixtures/ant-design-select-tag-count-reference.json)

`maxTagCount="responsive"` measures available width, tags, summary,
and current input through the ResizeObserver and frame mechanism
shared with Cascader. Hidden tags remain measurable out of flow
with `aria-hidden` and `inert`. Before browser measurement, SSR shows
all selections. The overflow producer receives the entries after the
first tag until measurement establishes how many fit. Width, text,
and search changes preserve values and input DOM. Hiding the query
returns its space to the tags until the editor shows it again. Resources are
released on leaving responsive mode or unmounting. Measurement
uses only the content's own elements.
Controls inside `maxTagPlaceholder` do not replace the search field
in width calculation. The full list is checked first. A long custom
summary leaves tags visible when they all fit. The raw reference
records the upstream exception and separate available and used
widths. [Raw geometry](../../../tests/browser/fixtures/ant-design-select-responsive-tags-reference.json)

## Custom tag rendering

`tagRender` accepts a Svelte Snippet with `SelectTagInfo` or a descriptor
with `render(info)`. A regular tag receives typed value, index, option
disabled state, `closable`, and `onClose(event?)`. A Snippet receives
`label` as a renderable Snippet. A producer receives the label content
after `maxTagTextLength` and can return text, numbers, Snippets, nested
arrays, or empty content.
The summary receives `isMaxTag=true`, `disabled=false`,
`closable=false`, and own `value`, `index`, and `onClose` fields set to
`undefined`. Its label uses `maxTagPlaceholder`, including numeric `0`.
The summary producer runs before the item producers, including during SSR
when all tags fit. Single ignores the renderer. Selected values and form
fields remain. [React producer measurements](../../../tests/reference/ant-design-tag-producer-reference.json)

```svelte
<script lang="ts">
  import { Select, Tag, type SelectTagInfo } from '@woodger/antd';
  let values = $state<string[]>(['a']);
</script>

{#snippet customTag(info: SelectTagInfo<string>)}
  <Tag closable={info.closable} disabled={info.disabled} onClose={info.onClose}
    onmousedown={event => {
      event.preventDefault();
      event.stopPropagation();
    }}>{@render info.label()}</Tag>
{/snippet}
<Select mode="tags" bind:value={values} tagRender={customTag} />
```

Mousedown on a custom wrapper toggles the popup without forcing
input focus. A child control can stop it, as shown. `onClose`
removes an enabled value and retains current focus. Native remove
buttons still return focus to the input. The renderer owns styles,
title, and accessible controls. Numeric and responsive overflow
and renderer changes after mount preserve search and input DOM.

The raw reference records an upstream disabled click sending
`onOpenChange(true)` with a closed popup. Svelte skips that request
when disabled. The existing single label remains in the input,
where React uses a separate span. [Raw metadata and events](../../../tests/browser/fixtures/ant-design-select-tag-render-reference.json)

## Selection limit

The inherited `maxLength` is available to semantic callbacks. In Select,
the native `maxlength` attribute remains the way to set a typing limit.
[AutoComplete editor length](./auto-complete.md)

`maxCount` caps selected values in multiple and tags modes.
Single ignores it. At the limit, new options are disabled, and
selected enabled options can be deselected. Remove and clear
still work. Search input at the limit leaves the query and
`onSearch` untouched. Supplied values and defaults are retained,
including values above a reduced limit. Limit changes update
the list without replacing input or resetting focus or selected
form fields.

With `tokenSeparators`, the raw parts are capped by remaining
slots before lookup, disabled checks, and deduplication, as
upstream. A duplicate or unknown option can leave a slot
unused. Zero or negative `maxCount` prevents new values. `NaN`
and `undefined` set no limit, and infinity is unlimited.

The raw measurements record bypassing `maxCount` via controlled
search on Enter or blur. Svelte blocks those over-limit tags.
The owner still updates the query. [Raw measurements](../../../tests/browser/fixtures/ant-design-select-max-count-reference.json)

## Remote search

Select accepts `loading`, `notFoundContent`, and `onPopupScroll`.
Configure search with the Ant Design 6.6.8 API
`showSearch={{ searchValue, onSearch, filterOption }}`. Deprecated
top-level props with those names are removed. Boolean `showSearch`
enables built-in search. `filterOption=false` disables local
filtering, and `true` retains label search. A
`(search, option)` callback supplies custom filtering for a
nonempty query. In the same `showSearch` object, set
`optionFilterProp` for explicit upstream fields and
`autoClearSearchValue` for selection behavior.

Switching `showSearch` to `false` during a local search makes the
single or multiple editor read-only. It hides the query and restores
the placeholder when nothing is selected. The query still filters the
options and returns to the editor when search is enabled again.
To keep the text editable while showing all options, use
`showSearch={{ filterOption: false }}`. Changing the result count
resets the active row.

An explicit search field concatenates top-level array entries and
uses commas inside nested arrays. Implicit label search in single
and multiple modes retains commas at every level, trims the query,
and compares normalized Unicode text. Both treat a snippet as an
opaque element with the source's `[object Object]` string. Pass a
text field in `optionFilterProp` or a custom predicate to search
markup-associated text. [Search measurements](../../../tests/reference/ant-design-option-content-search.json)

`searchValue` controls the query, and `onSearch` receives user
input. The owner can reject an update by keeping `searchValue`
unchanged. External text changes skip `onSearch`. Removing
`searchValue` starts local search with an empty query, including
when control comes from `ConfigProvider`. An explicit empty string
keeps the query controlled. The owner clears controlled search when
needed. Search text is excluded from FormData and leaves selected
values intact. `onSearch` has no built-in debounce.

In single mode with a nonempty local query, closing the popup with
Escape calls `onOpenChange(false)` before `onSearch('')`. A parent
that closes the popup directly clears local search silently. Selection
and reset clear local search by default, subject to the tags and
`autoClearSearchValue` rules above.
[Query and popup ownership measurements](../../../tests/reference/ant-design-select-search-release-reference.json)

An editing key that opens the list requests opening before the input
event. Inserting text into a closed single editor starts a query in
place of the displayed selection label. An input event without a keydown
reports the query before requesting opening. Erasing the query reports
the empty string and respects the resulting popup state.
[Query and clear measurements](../../../tests/reference/ant-design-select-query-owner-observation.json)

When IME composition ends, Select reads the final text from the editor,
including a textarea supplied through `components.input`. The final query
updates the options and is reported once when accepted, even if a following
`input` event repeats it. Dismissing an unchanged composition keeps the
selected label in a closed single field. Native `compositionend` handlers
can cancel the query before Select applies it.
[React composition traces](../../../tests/reference/ant-design-select-composition-reference.json)

Loading shows a spinner and `aria-busy` while existing options
remain available. Empty results default to localized loading or
empty text. `notFoundContent` replaces it with shared
`RenderEmptyContent`. `null`, `false`, and the empty string hide
the empty popup, while 0 stays visible. Without local
`notFoundContent`, Select uses
`ConfigProvider.renderEmpty('Select')`. A falsy result uses the
simple small Empty. Without that callback, the existing localized
text is used. [Shared empty-state rules](../render-empty.md)

Upstream has no separate error prop. Use `status="error"` and
`notFoundContent`, with an external alert and retry button when
needed. Focus within custom empty-content controls keeps the popup
open. Moving outside closes it. Input blur remains native. For
a button inside the popup, prevent pointerdown default if field
focus must stay in place. Provide the same action outside the
popup for sequential keyboard navigation. `onPopupScroll` receives
a native scroll event with the listbox as `currentTarget`. The
consumer chooses when to fetch the next page and merge options.

For an employee directory, send the query to your API. This
example expects `/api/members?q=…` to return an array of
`{ value: string, label: string }`. On new input or component
removal, Svelte cancels the previous request through
`getAbortSignal()`.

```svelte
<script lang="ts">
  import { getAbortSignal } from 'svelte';
  import { Select } from '@woodger/antd';

  let query = $state('');
  let options = $state<{ value: string; label: string }[]>([]);
  let loading = $state(false);
  let error = $state('');

  $effect(() => {
    const text = query.trim();
    const signal = getAbortSignal();

    options = [];
    error = '';
    loading = Boolean(text);

    if (text) {
      void search(text, signal);
    }
  });

  async function search(text: string, signal: AbortSignal) {
    try {
      const response = await fetch(`/api/members?q=${encodeURIComponent(text)}`, { signal });

      if (!response.ok) {
        throw new Error(`Search failed (HTTP ${response.status})`);
      }

      const matches = await response.json();

      if (!signal.aborted) {
        options = matches;
      }
    }
    catch (cause) {
      if (!signal.aborted) {
        error = cause instanceof Error ? cause.message : 'Could not load the list';
      }
    }
    finally {
      if (!signal.aborted) {
        loading = false;
      }
    }
  }
</script>

<Select
  {options}
  {loading}
  showSearch={{ searchValue: query, onSearch: text => { query = text; }, filterOption: false }}
  status={error ? 'error' : undefined}
  aria-label="Find an employee"
/>
{#if error}
  <p role="alert">{error}</p>
{/if}
```
