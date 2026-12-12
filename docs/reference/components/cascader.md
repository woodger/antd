# Cascader / CascaderPanel

Cascader selects a path in a hierarchy. CascaderPanel displays the same
options inline. The type declarations define the public types and
defaults. An embedded panel inherits its owner's layer.
[Type declarations](../../../src/lib/cascader/cascader.types.ts) · [Owner layer](../theme-context.md#layering-nested-panels)

```svelte
<script lang="ts">
  import { Cascader, CascaderPanel, type CascaderPath } from '@woodger/antd';

  let path = $state<CascaderPath<string>>([]);
  const options = [
    { value: 'asia', label: 'Asia', children: [
      { value: 'japan', label: 'Japan' }
    ] }
  ];
</script>

<Cascader {options} value={path} onChange={next => { path = next ?? []; }} />
<CascaderPanel {options} value={path} onChange={next => { path = next ?? []; }} />
```

`value` and `defaultValue` are full readonly paths. Cascader and both
Panel exports infer the segment type from the option's `value` field
or from a literal `fieldNames.value`. The same type reaches `onChange`.
A nullable option field admits `null` as a path segment. For example,
`[null]` can select an option with a null value.

Path identity includes the type and position of each segment. For example,
`[0]` and `['0']` can be selected independently, as can `null` and an empty
string. A string that contains the internal `__RC_CASCADER_SPLIT__` separator
keeps its full value. The pinned React release can report another option when
these paths share the same joined string. Svelte keeps the authored paths in
`onChange` and retains the existing joined string in tag Snippets.
[React and Svelte baseline measurements](../../../tests/reference/ant-design-cascader-path-identity-reference.json)

Use `CascaderProps<Option, false, 'code'>` or
`CascaderPanelProps<Option, true, 'code'>` to specify a field in a
typed configuration. `CascaderAutoProps<Option, 'code'>` and
`CascaderPanelAutoProps<Option, 'code'>` infer single and multiple
path shapes from `multiple`. `CascaderPath` without a type argument
still accepts strings and numbers. Annotating options as
`readonly CascaderOption[]` keeps this broad path type for stored
values with mixed segments. A dynamic field name also keeps the
broad type and admits null when the canonical option value is
declared nullable. When rendering a typed search Snippet on the
server, specialize the component to the Snippet's option type,
for example `render(Cascader<CascaderOption>, { props })`.
[Template fixture](../../../tests/browser/fixtures/CascaderFieldValues.svelte) ·
[Package type checks](../../../tests/package/cascader/cascader-field-values.types.ts) ·
[React value fields](../../../tests/browser/fixtures/ant-design-cascader-field-values-reference.json)

`multiple` uses a readonly array of paths. The owner controls `value` through
`onChange`. `defaultValue` is read at creation. Clearing a single
selection calls `onChange(undefined, undefined)`. Clearing in multiple
mode calls `onChange([], [])`. The second argument holds the original
options in path order and keeps `undefined` for missing nodes. Missing
paths remain visible using raw values. Selecting the same single path
again also calls `onChange`. Application-specific serialization of
paths in `FormData` is left to the owner.

Returning to single mode restores the columns and keyboard target for the
first selected path present in the options. With an empty selection,
the current branch stays open. Changing the mode alone leaves the selection intact.
[Mode change measurements](../../../tests/reference/ant-design-cascader-mode-observation.json) ·
[Browser tests](../../../tests/browser/cascader/cascader-mode.spec.ts)

In multiple mode, selection propagates through enabled checkboxes only.
`disabled` and `disableCheckbox` stop propagation. Display and
`onChange` use `SHOW_PARENT` by default or `SHOW_CHILD`. The constants
are exported as `CASCADER_SHOW_PARENT` and `CASCADER_SHOW_CHILD`.
Clicking a parent's content opens a column, while its checkbox selects
the branch. By default, single mode displays the entire path joined
by ` / `, and multiple mode displays the last label. `maxTagCount`,
responsive tags, `maxTagTextLength`, `tagRender`, and
`maxTagPlaceholder` change display while preserving selected paths.
Option labels, placeholders, icons, empty content, and tag summaries accept
nested arrays of text, numbers, and Snippets. A selected label stays mounted
while search hides it, so an authored Snippet retains its DOM and local state.
The Panel renders the same option labels and expandable and loading icons.
[Ant Design 6.6.8 measurements](../../../tests/browser/fixtures/ant-design-cascader-content-reference.json)

`maxTagTextLength` retains the original title and counts UTF-16 code
units as rc-select does. It avoids leaving a dangling half of a valid
surrogate pair when truncating. The shared reference records the
upstream Unicode defect for separate analysis. [Raw Select and Cascader measurements](../../../tests/browser/fixtures/ant-design-select-tag-text-reference.json)

`showSearch` defaults to `false`. `true` enables search by any label
in the path. An object configures controlled `searchValue` and
`onSearch`, `filter`, `sort`, `render`, `limit`,
`matchInputWidth`, `searchIcon`, and `autoClearSearchValue`. The
default limit is 50. `false` or a nonpositive number removes it.
The React development build warns even for the documented `false` value.
The development and production builds return the same search results.
[Search diagnostic measurements](../../../tests/reference/ant-design-cascader-search-diagnostics-reference.json)
Without `sort`, the limit stops traversal. With `sort`, it applies
after sorting. `changeOnSelect` and `multiple` include intermediate
paths in the results. A disabled parent disables its descendants in
the results. The default filter searches text and array entries using the
source's string conversion, with each Snippet treated as an opaque element.
Only scalar labels receive the default visual highlight. Supply a custom
`filter` to search text from an authored Snippet.

Turning off `showSearch` during a local search hides the text and restores
the placeholder or selected label. The menu keeps filtering by the hidden
query, using the default filter. It shows each matching path as plain
text without highlighting. The full path supplies the row title unless
the option defines its own. Arrow keys, Enter, and clicks still act on the matches.
The clear button remains available. Turning search back on restores the
text if the query is still present. Escape clears it in single mode.
In multiple mode, reopening before blur restores the filter.

If the owner supplies `showSearch.searchValue`, switching to `false`
removes that value and shows the full tree. Supplying the query again
restores its matches. On mount, a single Cascader with a nonempty controlled
query calls `onSearch('')` even with `defaultOpen`. The owner can keep the
query by leaving `searchValue` unchanged.
[Live search and selection measurements](../../../tests/reference/ant-design-cascader-live-options-reference.json)

`showSearch.render` accepts a Snippet or a descriptor with
`render(query, path, prefixCls, fieldNames)`. The producer receives the
original path and resolved field names, with `key` matching `value`.
It runs as each match is found, including while the popup is closed.
With sorting, producers run for all matches before the sort and limit.
The result supplies `optionRender`'s `originNode`. A string result
provides the row title when the option has no authored title.
[React measurements](../../../tests/reference/ant-design-cascader-search-producer-reference.json) ·
[Package SSR](../../../tests/package/cascader/cascader-search-producer.ssr.test.ts) ·
[Browser comparison](../../../tests/browser/cascader/cascader-search-producer.spec.ts)

Selection clears the local search without a separate `onSearch`.
Multiple mode with `autoClearSearchValue=false` retains the query
until blur. Clearing all selections and closing in single mode can
call `onSearch('')`. With controlled search, the owner decides whether
to update the query.

An editing key that opens the list requests opening before the text input.
Text insertion without a keydown reports the search before requesting open.
If the owner opens the menu synchronously in `onSearch`, the field skips
the duplicate opening request.
The search callback belongs to the input action even if a splitter replaces
it synchronously. Removing the field cancels a subsequent search opening
and a pending token close.
[Query callback measurements](../../../tests/reference/ant-design-cascader-query-owner-observation.json)

`tokenSeparators` accepts a list of delimiters or a splitter function.
A split clears the query and requests that the popup close. Selected
paths stay in place. Composition defers splitting until it ends.
Newline separators can split pasted text whose line breaks were
normalized by the editor. In single mode, a splitter also receives
the empty query during the initial client search pass and when the
popup closes. [React and Svelte measurements](../../../tests/reference/ant-design-cascader-token-search-observation.json)

Clipboard text is restored at the insertion range. Canceling paste or
its `beforeinput` leaves the next edit independent.
[Select clipboard handling](select.md#input-separators) · [React measurements](../../../tests/reference/ant-design-select-paste-cancellation-reference.json)

In `multiple` mode, `maxCount` blocks new editor input at the count of
selected paths after `showCheckedStrategy`, including missing paths.
Column selection and keyboard opening remain available at the limit. An explicit clear
resets the local query even when the selection fills the limit.

With a numeric `maxTagCount`, Cascader mounts the visible tags and a
summary for omitted paths. Responsive mode also mounts hidden tags for
measurement. `NaN` displays all selected tags.

`maxLength` and `showScrollBar` are inherited selector settings. The
editor uses its own native `maxlength` when supplied through
`components.input`, and the columns use native scrolling for all
`showScrollBar` values. The inherited `popupStyle` is available to
semantic callbacks. `styles.popup.root` sets the actual popup style.
[React measurements](../../../tests/reference/ant-design-cascader-settings-reference.json)

`loadData` receives the original options of the active path when its
last node is not a leaf. Its Promise is neither awaited nor used to
clear loading. The indicator disappears when the option has a
`children` array, is a leaf, or is removed from `options`.
An empty `children=[]` also clears it. Removing `isLeaf: false` from
a node without children makes it a leaf. Search does not trigger loading.
Explicit `isLeaf=false` stays in search results. Single mode without
`changeOnSelect` skips selection of such a node. The consumer owns
requests, errors, and option updates, as upstream.
[Loading settlement measurements](../../../tests/reference/ant-design-cascader-load-settle-reference.json)

The popup supports controlled `open` or `defaultOpen`,
`changeOnSelect`, click and hover, placement, width, and
`popupRender`. Deprecated dropdown aliases are removed. The field
retains focus on selection. Up and Down move through enabled rows.
Left and Right move between columns and swap in RTL. Backspace returns
to the parent, Enter selects, and Escape closes. With a nonempty
query, Left and Right preserve native caret and selection behavior.
When custom popup content replaces the menu, navigation and selection
wait for the original menu to mount. The built-in editor exposes menu
relationships while their targets exist.

With `notFoundContent={null}`, an empty source or a search with no
matches hides the menu. While hidden, a single field keeps its query
through blur and Tab. A multiple field clears its local query on blur,
which can reveal the menu again. Supplying new options or an empty
message restores a pending popup without firing `onOpenChange`.
If the menu is still hidden after `onSearch`, a nonempty input requests
`onOpenChange(true)` even if the next render restores matches.
The empty message uses the
disabled menu item's `-menu-item-content` class.
[Empty options comparison](../../../tests/reference/ant-design-choice-empty-options-reference.json)

When an option update removes the active child, keyboard navigation and
the editor's active descendant follow the deepest remaining node on the
path. Enter uses the usual selection rules for that node. Restoring the
child before further navigation restores its highlight. In search, a
removed result clears the active target. [Live option comparison](../../../tests/reference/ant-design-cascader-live-options-reference.json)

`popupRender` accepts a Snippet receiving the original menu or a descriptor
with `render(menu)`. The producer can return the original menu, a Snippet
receiving it, a scalar, or a nested array. A return of `0` is visible.
An empty return leaves the popup open with no menu. The producer runs
while closed, including on the server. On reopen, the popup adopts a new
producer result. Retained editor DOM keeps its native value meanwhile.
[React measurements](../../../tests/reference/ant-design-path-popup-producer-reference.json) ·
[Browser and hydration](../../../tests/browser/popup/path-popup-producer.spec.ts)

The search field retains line height and text color after hiding the
selected label. Typing again preserves the selected path. In multiple
mode, Backspace also removes the last removable tag. Clear is a native
button with keyboard activation. FormItem supplies the label and ID,
description, required state, and status. `bind:nativeElement`,
`bind:inputElement`, and focus and blur are available after mount.

`autoFocus` focuses the editor when it mounts, including a registered
`components.input` replacement. In SSR, the browser handles the
`autofocus` attribute and hydration respects the current focus.
Updating `autoFocus` changes the attribute on the existing editor.
`autoFocus={true}` and a supplied `tabIndex` take precedence over
lowercase aliases on the selector. The editor's own props can override both. Custom
`children` own their focus and tab order.

`onFocus` and `onBlur` receive DOM focus events from the selector or
the custom trigger. With `showAction={['focus']}`, an opening request
precedes `onFocus`. Moving focus from the selector into its popup
reports `onBlur`. Closing on blur is requested when focus leaves both
the selector and the popup. The editor's native `onfocus` and `onblur`
run before the corresponding trigger callback.
Tab can move focus from the editor to the clear button. If the owner
then releases a controlled query and the button disappears, the restored
menu stays open without a second `onBlur`. Tabbing out of the button
while it is still present reports its own blur.
[Mount comparison](../../../tests/reference/ant-design-dependent-select-editor-focus-observation.json) ·
[Focus and blur measurements](../../../tests/reference/ant-design-cascader-focus-events-reference.json)

`onMouseEnter` and `onMouseLeave` use the selector or custom trigger as
their boundary. Moving into the options leaves that boundary, including
for a popup mounted inside the trigger. Moving back enters it again.
Lowercase handlers follow their own element's DOM boundary.
[Mouse measurements](../../../tests/reference/ant-design-cascader-mouse-events-reference.json)

`onKeyDown` and `onKeyUp` report events at the selector after editor
processing. Escape reaches the selector's keydown callback before it
requests close. The default editor retains native key cancellation,
including prevention of caret movement on the handled opening arrow.
The lowercase key hooks continue to receive editor events.

When the list is closed, Left, Right, and Up keep their native editor
behavior. Down opens a single-line editor unless Ctrl, Alt, or Meta
is held. Typing an opening key can also open a read-only selector.
A closed textarea handles arrows as ordinary editing keys.
[Closed editor measurements](../../../tests/reference/ant-design-cascader-closed-editor-reference.json)

An in-flight key keeps its original opening state and selector callback
through synchronous updates in `onInputKeyDown`. When the hook opens the
list, navigation starts with the next key. Escape follows normal bubbling
when the input hook opens the list. An already open list uses the current
option records.
When an Enter selection requests closing, that request precedes the
selector's `onKeyDown`.
Backspace targets the path displayed at the start of the key and applies
the request through the current selection handlers. If the hook removes
the editor, native blur fires on the editor and the original keydown reaches
the selector.
[Keyboard measurements](../../../tests/reference/ant-design-choice-keyboard-owner-observation.json)

`onMouseDown` observes a standard selector press after its opening
logic and a popup content press before selection, even if the popup is mounted
inside the selector. Its popup `currentTarget` is the native popover.
Mouse and touch selection preserve editor focus. An authored control in
`popupRender` can receive focus. A press on authored content can blur the
editor while keeping the popup and its click target alive. Focus leaving
the popup requests close after focus settles outside the selector and popup.
A single press on a disabled option keeps focus and the query in the
editor. The popup handles the press through its row while the native
button stays disabled. A double click uses the row's `changeOnSelect`
closing rule. [Disabled option measurements](../../../tests/reference/ant-design-cascader-live-options-reference.json)
Stopping `mousedown` propagation in an authored button leaves its native
focus action available.
A supplied native `onclick` can still cancel selector activation, so
opening in that case waits for the click. `onClick` receives selector clicks and
activation of the clear button.

Pressing outer padding supplied by `styles.popup.root` lets the editor
blur. The close request follows `onBlur` if focus stays outside the
selector and popup.
[Popup padding measurements](../../../tests/reference/ant-design-choice-popup-padding-observation.json) ·
[Authored popup measurements](../../../tests/reference/ant-design-choice-popup-content-observation.json)

The standard selector and `components.input` request outside dismissal on
`mousedown` in the window's bubble phase. A canceled touch leaves the list
open while focus stays within the field. A custom `children` trigger uses
capture for `mousedown` and `contextmenu` and treats a popup owned by its list
as part of that list even in a separate portal.
[Outside press comparison](../../../tests/reference/ant-design-choice-outside-press-reference.json)

For custom `children`, bind the snippet's key and click handlers to
the native trigger to forward those events. `info.onClick()` can
also toggle the list programmatically without a DOM event. The
forwarded key handlers keep the trigger's existing ArrowDown and
Escape navigation. [React and Svelte measurements](../../../tests/reference/ant-design-cascader-control-events-observation.json) ·
[Browser comparisons](../../../tests/browser/cascader/cascader-control-events.spec.ts)

Each choice decides whether to close using the selection mode at its
start, even when `onChange` switches modes synchronously. When the field
stays mounted, a close request uses the current `onOpenChange`. When the
owner removes the field during selection, it uses the callback captured
at the start. [Selection measurements](../../../tests/reference/ant-design-cascader-selection-owner-observation.json)

A click on an option decides whether to select and close before
`loadData` runs. A synchronous option or mode update can change the
data and handler for `onChange`. If loading removes the field, the
selection uses the last committed option data and handler.
[Load callback measurements](../../../tests/reference/ant-design-cascader-load-owner-reference.json)

`ConfigProvider.cascader` supplies `variant`, `class`, `style`,
semantic slots, and icons. Local fields refine the configuration.
The field accepts CSS text and CSS objects in `style` and `styles`.
Control slots merge CSS objects by property. Local root `style` takes
precedence over `styles.root`. An empty property value in an object
clears the inherited declaration, and zero remains a value. A local
CSS object for `styles.popup.root`, `list`, or `listItem` replaces that
slot's inherited object. Omitted slots still inherit their styles.
CSS text retains its declaration order.
[Measured CSS objects](../../../tests/browser/cascader/cascader-style.spec.ts)

An open searchable field takes `showSearch.searchIcon` before the provider's
search icon. `undefined` inherits the icon, `null` and `false` leave an empty
suffix, and `0` renders as text. A local `suffixIcon: null` removes the suffix
when Form feedback is absent. `suffixIcon: false` reserves the suffix space.
For the loading icon, `null` inherits the provider or default spinner, and
`false` keeps an empty loading suffix. [React browser and server measurements](../../../tests/reference/ant-design-cascader-suffix-icons-reference.json)

`suffix` accepts content or a pure function receiving `searchValue`,
`open`, `focused`, `showSearch`, and `loading`. The function can return
a Svelte Snippet. A nullish prop restores the existing icon and Form
feedback. A nullish return value removes the authored suffix. The
function receives `open: false` on the server and the effective open
state after mount. A pointer press on the authored suffix uses selector
opening rules and keeps focus on the editor.

`allowClear=true` inherits `ConfigProvider.cascader.clearIcon` and
defaults to the standard Ant icon. The object form supplies its own
`clearIcon`, with `×` as the fallback for a missing or falsy icon.
`allowClear.label` names the clear button. `null` and `undefined` use
the locale's clear label, while an explicit empty string is retained.
Activating the button calls `onClear`, restores editor focus, publishes the
cleared value, and resets search. The cleared value uses the mode and
`onChange` handler after `onClear`. Activation in single mode also requests
closing the list. The query reset uses the splitter and search listener from
the start of the action.
[React measurements](../../../tests/reference/ant-design-cascader-affix-reference.json) ·
[Browser checks](../../../tests/browser/cascader/cascader-affixes.spec.ts)

Semantic callbacks receive the original props and resolved `disabled`, `size`, `variant`,
and `status`. Omitted props stay absent and an explicitly supplied
`multiple` retains its value, including `undefined` and `false`.
Local `classNames` and `styles` infer the option type, mapped value
field, selection mode, and editor type from the Cascader props. Use
`CascaderSemanticInfo` to type a reusable local callback.
`ConfigProvider.cascader` callbacks keep the shared `CascaderSemantic`
contract because a provider can serve several option types.
[React observations](../../../tests/reference/ant-design-cascader-semantic-reference.json) ·
[Package type checks](../../../tests/package/cascader/cascader-semantic.types.ts)

Panel inherits disabled state, direction, and expand and loading icons. Cascader's root
`class` and `style` and popup semantic configuration do not apply to
Panel. Themes and compact mode use the library's current tokens, and
the locale comes from the shared ConfigProvider.

With an upstream theme, the field and dropdown combine
`components.Select` and `components.Cascader` in the upstream order.
Cascader controls field and column widths, dropdown height, padding,
and selected row styling. Component algorithms, zero and undefined
values, and a custom CSS prefix are supported. `components.Checkbox`
leaves internal checkboxes independent. Standalone Panel receives
only Cascader tokens, inherits the provider's font and color, and
keeps its transparent background. Theme changes preserve DOM, search,
selection, focus, and popup position. Semantic popup styles retain
precedence. Native-only themes retain their behavior.
[Theme reference](../theme-context.md)

`optionRender` accepts a Snippet or a descriptor with
`render(option, info)` in Cascader and Panel. Both receive the original
option and info with `path`, `searchValue`, and `originNode`. A producer can
return `originNode` to keep the search highlights or combine it with other
content. React puts search markup on a copy of the option. Svelte supplies
that markup separately and keeps the original label. An empty return keeps
the row available for selection. An authored option title still applies.

`displayRender` accepts a Snippet or a descriptor with
`render(labels, selectedOptions)`. The arrays cover the entire path in
both modes. A missing option is `undefined`. The producer returns the label
used for the field or tag. Text and numbers supply the full title, and
`maxTagTextLength` only shortens the visible tag text. The overflow summary
receives the full return value, including `0` or an empty value.

`tagRender` accepts a Snippet or a descriptor with `render(info)`. Both
receive the path key as `value`, the tag index, `closable`, and `onClose`.
The Snippet form receives a label Snippet. The producer receives the
display label after truncation and can compose it into the returned tag
body. A `displayRender` Snippet supplies a bound label Snippet.
The `maxTagCount` summary has `isMaxTag=true` and leaves `value`, `index`,
and `onClose` undefined. It calls the producer before ordinary tags.
The `maxTagPlaceholder` Snippet receives the untruncated labels and the
original labels and options for hidden paths. A descriptor with
`render(omitted)` receives `CascaderOmittedValue` records. Each has the
untruncated display label, joined path in `value` and `key`, original
path segments in `valueCells`, and the last option's disabled state.
With a `displayRender` Snippet, the label is a bound Snippet.

The callback runs before `tagRender` for a nonempty multiple selection,
including when all tags fit. Responsive mode starts with the entries
after the first path until measurement. A string or number result sets
the stock summary title. A boolean or nullish result leaves it empty.
[React tag measurements](../../../tests/reference/ant-design-tag-producer-reference.json) ·
[React overflow measurements](../../../tests/reference/ant-design-tag-placeholder-reference.json)

`removeIcon` accepts content, a Snippet, or a descriptor with `render(info)`.
A defined local value overrides `ConfigProvider.cascader.removeIcon`.
The producer receives `undefined` for each removable standard tag. Returning
`undefined` renders `×` in the fallback span. Returning `null` or `false`
leaves the glyph empty. A literal `removeIcon={null}` renders `×` directly.
The native button keeps its localized accessible name.
[React browser and server measurements](../../../tests/reference/ant-design-path-remove-icons-reference.json)

Svelte renders rows on the server for Panel and an initially open popup.
React renders popup rows after mount.
[React measurements](../../../tests/reference/ant-design-cascader-producers-reference.json) ·
[Package SSR](../../../tests/package/cascader/cascader-producers.ssr.test.ts) ·
[Browser and hydration](../../../tests/browser/cascader/cascader-producers.spec.ts)

Custom `children` receives handlers and ARIA attributes for a native
trigger, replacing React's `cloneElement`. `inputElement` is absent when
it is used.

The inherited `components.root` option is accepted. The trigger is the
standard field or the element supplied through `children`, following the
pinned Cascader wrapper.
`components.input` replaces the editor inside the standard control. It
accepts an HTML tag, a descriptor with its own props and ref, or a
Snippet receiving `SelectInputContext`. Apply the context's attributes
to the editor and use its `register` callback as an attachment. A handle
can provide focus and blur for a composite editor. For a typed textarea,
specialize the component as `Cascader<Place, false, 'value', HTMLTextAreaElement>`.
`bind:inputElement` follows the registered editor and returns to an input
when the replacement is removed. Descriptor props override generated
attributes, and descriptor input and key handlers run before the field's
handlers. A physical ref is released when its node is detached.

A textarea retains the browser's arrow-key caret movement. When the menu
is open, Up and Down also move through the rows. In a closed single-line
editor, Down opens the menu. Open changes fire once per transition,
including when pressing Enter or Space.

With `multiple`, measuring a new search value can clear the authored
inline width, as in rc-select. Single selection keeps that width. Custom
`children` still replace the entire control. Ant Design also uses
`children` as its root override, so `components.root` has no effect in
Cascader.
[React browser capture](../../../tests/browser/fixtures/ant-design-cascader-editor-reference.json) ·
[React SSR capture](../../../tests/reference/ant-design-cascader-editor-ssr-reference.json) ·
[Browser and hydration](../../../tests/browser/cascader/cascader-editor.spec.ts) ·
[Package SSR](../../../tests/package/cascader/cascader-editor.ssr.test.ts)

`getPopupContainer` receives the `.ant-select` root or, with custom
`children`, the DOM trigger from the Snippet. `nativeElement` continues
to refer to the wrapper `div`. The local getter overrides
`ConfigProvider.getPopupContainer`, and `undefined` inherits the
provider. The getter runs in the browser after the first open.
On first mount or hydration, `popupRender` attachments see the custom
host when the getter can return it from the committed DOM.
Typing, updating options, or toggling a choice while the popup is open resolves
the getter again after any new container has mounted in the same update.
The lookup also runs when the owner keeps the search or selection value fixed
after the corresponding action.
A declined close resolves the current container, including a host mounted by
`onOpenChange`. A declined opening can move a previously opened list while it
stays hidden. An outside press that moves focus produces one close request.
The live panel moves to the resolved container and the editor keeps
focus. ShadowRoot requires its own styles. Replacing the getter with one
returning the same container preserves panel state, search, focus, and
selection. The default gap to the trigger is 4px. CascaderPanel stays
inline and bypasses the shared getter.
[Authored mount and hydration](../../../tests/browser/popup/popup-mount-host.spec.ts) ·
[Option update comparison](../../../tests/browser/popup/choice-container-update.spec.ts) ·
[Search comparison](../../../tests/browser/popup/choice-search-container.spec.ts) ·
[Selection comparison](../../../tests/browser/popup/choice-selection-container.spec.ts) ·
[Visibility comparison](../../../tests/browser/popup/choice-visibility-host.spec.ts)

`builtinPlacements` replaces the default placement map, including when
supplied as `{}`. `popupAlign` shallowly overrides the selected entry.
Both accept `CascaderPopupAlign` settings, including points, pixel and
percentage offsets, target offsets, and overflow options. When the map
changes on an open popup, the placement class can change at the current
coordinates. The next alignment trigger, such as a window resize, applies
the new map to the geometry. If the map has no entry for the active
placement, changing `popupAlign` schedules an immediate realignment.
Search text, caret, focus, and popup identity survive these updates.
[React capture](../../../tests/reference/ant-design-cascader-alignment-reference.json) ·
[Browser](../../../tests/browser/cascader/cascader-alignment.spec.ts) ·
[SSR](../../../tests/package/cascader/cascader-alignment.ssr.test.ts)

`animation` and `transitionName` set the popup's CSS motion name. A nonempty
`animation` takes precedence and uses `${selectPrefix}-dropdown-${animation}`.
Omitting `transitionName` uses `${ConfigProvider.prefixCls}-slide-up`.
An empty `transitionName` disables that default. Custom names use consumer CSS.
The bundled slide and move styles are shared with TreeSelect. A custom local
prefix names the popup and an inherited prefix names the default motion.

The inherited `choiceTransitionName` is available to semantic callbacks.
The Select control consumes it before forwarding DOM attributes. Changes
to choices use the current immediate rendering.
[React and browser checks](../../../tests/browser/select/choice-transition.spec.ts)

The popup runs appear, enter, and leave phases. Closing updates `aria-expanded`
and disables pointer interaction immediately. The panel stays visible through
leave and then becomes hidden. Reopening during leave keeps the same panel
and draft. End events from descendants leave the current phase running.
With `theme.token.motion=false` before opening, the panel prepares its alignment
and opens without an active animation. Closing when the trigger has no layout
settles the hidden panel. Restoring the trigger keeps it closed.

The fixed popover projects the measured CSS position onto the top layer. A
transform transition on an axis owned by that projection uses a Web Animations
API `Animation` on the same node. Initially open SSR renders a hidden shell for
strict hydration. The React server capture records `aria-expanded=false` and
an absent popup. The Svelte server exposes the configured open state and keeps
the editor and shell through hydration.
[React capture](../../../tests/reference/ant-design-cascader-motion-reference.json) ·
[Browser](../../../tests/browser/cascader/cascader-motion.spec.ts) ·
[SSR](../../../tests/package/cascader/cascader-motion.ssr.test.ts) ·
[Hydration](../../../tests/browser/cascader/cascader-motion-hydration.spec.ts)

Standalone Panel uses native row buttons with keyboard focus between
them. This adapts the original pointer-only panel for accessibility.
SSR avoids DOM access and `loadData` calls.
React development diagnostics are tracked in the porting registry.

A nonempty `prefixCls` sets the namespace for the Select control and
Cascader columns or Panel. An empty value inherits independent shared
prefixes. CSS retains canonical tokens and passes the resolved Cascader
prefix to the search render callback. Input width, refs, IDs, selected
paths, search, caret, focus, callbacks, and Panel keyboard behavior
persist when the prefix changes. Thirty UMD configurations in normal,
nested, and reset scopes cover single and multiple selection, Panel,
search, empty and RTL, sizes, variants, status, and aliases.
[UMD configurations](../../../tests/browser/fixtures/ant-design-cascader-prefix-reference.json) · [Browser tests](../../../tests/browser/cascader/cascader-prefix.spec.ts) ·
[SSR tests](../../../tests/package/cascader/cascader-prefix.ssr.test.ts)

In Ant Design 6.6.8, a local prefix changes the Select popup class, while
the Cascader padding reset still looks for the shared Select class.
The raw local case retains 4px instead of 0px. Svelte preserves its
existing `padding:0`. A separate comparison applies
`styles.popup.root.padding:0` through public props to match the popup and
the column width that depends on padding, while the control is compared
as originally rendered. Panel also keeps the existing native
`dir=rtl` on its root. Upstream applies RTL to the columns and leaves
the root LTR. The raw root direction and a separate public equivalent
with an ordinary `dir="rtl"` HTML wrapper are recorded separately.
Upstream Panel itself does not pass `dir` to its root. The comparison
does not assert identical DOM.
