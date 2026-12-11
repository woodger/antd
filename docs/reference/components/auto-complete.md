# AutoComplete

AutoComplete accepts free text and offers suggestions from a list.

```svelte
<script lang="ts">
  import { AutoComplete } from '@woodger/antd';
  let value = $state('');
  let search = $state('');
  let options = $derived(search ? [{ value: `${search}@example.com` }] : []);
</script>
<AutoComplete {value} {options} allowClear backfill
  onChange={next => { value = next ?? ''; }}
  showSearch={{ onSearch: next => { search = next; } }} aria-label="Email" />
```

Text in `value` or `defaultValue` can be any string, including one absent
from `options`. `value={null}` keeps the editor controlled and empty,
overriding `defaultValue`. Input and selection still notify the owner.
`defaultValue={null}` initializes an uncontrolled editor with empty text.
Set `value` to `undefined` to use local state.
[React measurements](../../../tests/reference/ant-design-auto-complete-null-value-reference.json)
A selection displays option.value. Label accepts a string, number, or snippet
and appears only in the list. Options also accepts { label, options } groups.
Disabled entries are skipped. OnChange(value, option) runs on input or selection
changes. OnSelect(value, option) runs on every selection. OnSearch(text) runs
on search input and is skipped on selection. A free value passes an empty
object as the second onChange argument. Clearing the value list passes undefined.
The Svelte API omits the React option.props wrapper.

`placeholder` accepts text, numbers, Snippets, and nested arrays of content.
The built-in editor shows that content while empty. Text and numbers
also supply the native attribute. A replacement editor owns its markup
and can set its own text placeholder.
[React placeholder measurements](../../../tests/reference/ant-design-select-placeholder.json)

`AutoCompleteOption.style` accepts CSS text and CSS objects. The option
style applies after `styles.popup.listItem`. A property set to `null`
clears its inline declaration. The AutoComplete wrapper forwards
`undefined` for an omitted `styles.popup.listItem`, replacing the
shared Select provider style for that slot.
[Option style measurements](../../../tests/browser/fixtures/ant-design-select-option-css-object-reference.json)

`showSearch.filterOption` defaults to `false`, matching rc-select combobox
runtime. `true` matches option values and group labels case-insensitively
and preserves whitespace and Unicode forms. A matching group keeps all its
children. Option and group labels accept `RenderEmptyContent`. A group
label contributes its scalar parts to the search, including those in nested
arrays. Snippets contribute an empty field. A custom predicate gets a
shallow copy of the raw option or group. [Search measurements](../../../tests/reference/ant-design-option-content-search.json)

When AutoComplete inherits `ConfigProvider.select.showSearch`, it uses the
provider's `optionFilterProp` and `filterSort`. A provider `searchValue` controls
the query used for filtering, sorting, and list navigation. The editor displays
its own value and reports typed text to `onChange` and `onSearch`. An empty provider
query includes all options before sorting. A local `showSearch` object or boolean
replaces the provider record as a whole.
[Provider search measurements](../../../tests/reference/ant-design-auto-complete-provider-search-reference.json)

When the owner declines an edit to a controlled `value`, the editor shows the
accepted value and the list uses the edited query. The active option and
`aria-selected` follow that query. Replacing the value or options synchronizes
the query with the editor. Clearing resets the query even if the owner declines
the value change. The provider's explicit query has priority.
[Controlled query measurements](../../../tests/reference/ant-design-auto-complete-controlled-query-reference.json)

Use classNames.popup.root for the popup class. PopupClassName has been removed.
A nested panel inherits the owner layer. PopupRender, prefix, semantic classNames
and styles, and shared ConfigProvider.select follow Select except for the
suffix, item, itemContent, and itemRemove slots, which are absent in AutoComplete.
Consumers own data loading, debounce, and stale-response protection.
[Owner layer](../theme-context.md#layering-nested-panels) · [Select reference](select.md#popup-and-semantic-styling)

`open` and `defaultOpen` request popup visibility. An empty result opens only
with truthy local `notFoundContent`. This prop accepts `RenderEmptyContent`,
including snippets in nested readonly arrays. For example, `[0, message]`
renders the number and the snippet. `true` and an empty array open a blank
listbox. `false`, `null`, `undefined`, `''`, and `0` keep an empty result closed.
AutoComplete uses local content only. SSR leaves the popup closed until mount.
`onOpenChange` reports requested changes, including a request declined by
controlled `open={false}`. Include `'focus'` in `showAction` to request opening
before `onFocus`. [Empty states](../render-empty.md) · [Focus action](select.md#list-visibility)

Disabling AutoComplete closes its local popup, including when `defaultOpen`
opened it without editor focus. Re-enabling it leaves the local popup closed
until another opening request. A controlled `open` applies again when the
editor is enabled. The editor keeps its text through both changes.
[React measurements](../../../tests/reference/ant-design-auto-complete-keyboard-observation.json)

When disabling a focused editor causes native blur, AutoComplete skips its
public `onBlur` callback and Form's blur validation. A subsequent blur while
enabled reports `onBlur` and runs any configured blur validation.
[Focused editor measurements](../../../tests/reference/ant-design-choice-disabled-focus-reference.json)

`autoFocus` and `tabIndex` follow Select. They also apply to a textarea
provided through `components.input` or a registered `children` editor.
[Editor focus and tab order](select.md#editor-focus-and-tab-order)

`onMouseEnter` and `onMouseLeave` use the selector boundary. Moving over
suggestions counts as leaving the selector. [Mouse boundary](select.md#mouse-boundary)

`onMouseDown` runs after the selector handles opening and before a popup
content press becomes a selection. Pressing the outer padding lets the editor
blur. The close request follows `onBlur` if focus stays outside the selector
and popup. `onClick` reports selector or replacement-root clicks. The popup
owns its events even when its DOM is inside the selector. Authored native
listeners follow their physical DOM path.

The standard field and its replacement inputs use the window's bubbling
`mousedown` for outside dismissal. A canceled tap or stopped mouse event
leaves the list open while the editor keeps focus. `components.root` uses
capture for `mousedown` and `contextmenu` and retains the list during presses
in owned popup portals. [Outside press comparison](../../../tests/reference/ant-design-choice-outside-press-reference.json)

A press on authored popup content keeps the suggestions and search text
when the editor blurs. Focusable controls in `popupRender` receive native
focus. When focus leaves the popup, it closes after focus settles outside
both the selector and popup.

`onSelect` uses the option record and callback from the start of the selection.
It keeps them if `onChange` synchronously removes or replaces the option or
installs a new `onSelect`. If `onChange` removes the focused field, native blur
can request close before the selection callback runs.
[Press measurements](../../../tests/reference/ant-design-auto-complete-press-events-observation.json) ·
[Popup padding measurements](../../../tests/reference/ant-design-choice-popup-padding-observation.json) ·
[Authored popup measurements](../../../tests/reference/ant-design-choice-popup-content-observation.json) ·
[Selection callback measurements](../../../tests/reference/ant-design-auto-complete-selection-owner-observation.json)

An edit keeps its original `showSearch.onSearch` when `onChange` synchronously
replaces the handler. The subsequent open request uses the visibility and
`onOpenChange` listener after the edit callbacks run. If one of them removes
the field, native blur can run during removal and the open request can still
reach the last committed listener.
[Query callback measurements](../../../tests/reference/ant-design-auto-complete-query-owner-observation.json)

`tokenSeparators` restores clipboard line breaks in the query when the array
includes `'\n'` or `'\r\n'`, or when given a function. The function receives
the full query before the change and search callbacks and an empty query on
clear. AutoComplete skips the function during IME composition and keeps a single
string. When a custom editor supplies its own paste handler, call
`control.attributes.onpaste?.(event)` after that handler. Canceling the event
or its `beforeinput` discards the clipboard text for subsequent edits. A
single-line editor restores literal text at the insertion range, and a
textarea uses its LF-normalized value.
[Clipboard measurements](../../../tests/reference/ant-design-auto-complete-multiline-paste-reference.json) · [Insertion measurements](../../../tests/reference/ant-design-select-paste-cancellation-reference.json)

`popupMatchSelectWidth` accepts a boolean or number. Omitted and undefined
values inherit `ConfigProvider.popupMatchSelectWidth`. ListHeight limits the viewport and
defaults to 256. Popup padding and border are added outside it. OnPopupScroll
passes the inner holder's native scroll event. CurrentTarget and this point to
that div. The surface uses a native popover with input focus preservation,
outside and Escape dismissal, and cleanup. Virtual, listItemHeight,
showScrollBar, scrollTo, and onActive follow Select. DefaultActiveFirstOption
defaults to false. [Select list behavior](select.md#select) ·
[Scrollbar visibility](select.md#scrollbar-visibility)

`animation` and `transitionName` follow Select. Closing retains the
visited panel and the editor keeps its text and caret through the
leave phase. [Popup motion](select.md#popup-motion)

`choiceTransitionName` follows Select's inherited option. Semantic
callbacks receive the supplied value. The editor consumes the setting
before forwarding DOM attributes. [Select motion reference](select.md#popup-motion)

AutoComplete accepts Select's `maxCount`, `maxTagCount`, `maxTagTextLength`,
and `maxTagPlaceholder` options. Semantic callbacks receive these settings.
The editor keeps one complete string throughout typing and selection. In the
pinned React development build, `maxCount` produces a warning in this mode.
[Inherited limits measurements](../../../tests/reference/ant-design-auto-complete-limits-reference.json)

`getPopupContainer` receives the Select root, including with a custom input
or textarea. A local function overrides `ConfigProvider.getPopupContainer`.
`undefined` inherits it. On first mount, `popupRender` attachments see the
custom host when the getter can return it from the committed DOM.
After opening, typing runs the getter again even with a fixed
`showSearch.searchValue`. A host added or replaced by `onSearch`
is available to that lookup. Changing the active option also runs the getter.
A host mounted by `onActive` in the same update becomes available to the getter.
If `open` stays true after a close request, the popup follows the current
container. A declined opening can also move a previously opened list while it
stays hidden. An outside press that moves focus produces one close request.
Moving the popup preserves its live DOM, active option, Select tokens, text,
focus, and FormData. ShadowRoot needs its own styles.
Replacing the getter with one that returns the same container preserves
the field and list.
[Authored mount comparison](../../../tests/browser/popup/popup-mount-host.spec.ts) ·
[Search comparison](../../../tests/browser/popup/choice-search-container.spec.ts) ·
[Active option comparison](../../../tests/browser/popup/select-activation-container.spec.ts) ·
[Visibility comparison](../../../tests/browser/popup/choice-visibility-host.spec.ts)

`placement`, `direction`, `popupStyle`, `popupAlign`, and `builtinPlacements`
follow Select. A local direction overrides the provider. An explicit
placement still identifies a physical corner. [Popup alignment](select.md#popup-alignment)

`maxLength` sets the browser's typing limit on the input or textarea. A local
native `maxlength` or an editor's own attribute takes precedence. Changing
the limit preserves existing text and focus. A value supplied by the owner
may be longer than the limit.
[React editor length measurements](../../../tests/reference/ant-design-choice-editor-length-reference.json)

Arrow keys skip unavailable options. Enter or Tab selects the active option,
and IME Enter skips selection. Rc-select runtime defaults defaultActiveFirstOption to
false, although the Ant Design table says true. A nonempty query can still
activate the first prefix match. Home and End remain native input keys.
ArrowUp from an open list with no active row follows the Select option cycle.
[Select reference](select.md)

Up, Left, and Right stay in the closed default editor. Down requests opening
unless Ctrl, Alt, or Meta is held. A replacement textarea keeps native caret
movement for all four arrows while closed.
[Closed editor comparison](../../../tests/reference/ant-design-auto-complete-closed-editor-reference.json)

`backfill` previews a keyboard suggestion while the list is open. Closing
shows the query again. Reopening restores the preview when that option is
still selectable. Typing, clearing, confirming, or changing the controlled
value resets the preview. An empty option leaves the query visible until
confirmed. Confirmation uses the active option, which a pointer hover can
change independently of the keyboard preview.
[Backfill measurements](../../../tests/reference/ant-design-auto-complete-keyboard-observation.json)

On macOS, `Ctrl+N` and `Ctrl+P` move through the open suggestions and use
the same backfill as arrow navigation. `onInputKeyDown` runs at the editor.
`onKeyDown` and `onKeyUp` receive the events that bubble to the root.
[Keyboard comparison](../../../tests/reference/ant-design-select-platform-keys-observation.json)

Navigation uses the list visibility at the start of keydown. When
`onInputKeyDown` opens a closed list, the next arrow key moves through it.
When the hook replaces suggestions in an open list, navigation uses the new
options. The same event reaches the original root `onKeyDown` listener.
Removing the field during the hook ends selection and can dispatch native blur.

Holding Enter confirms at most once before keyup or editor blur. Tab can still
confirm the active suggestion and keep focus in the editor. Confirming without
an active suggestion requests close after `onKeyDown`.
[Keyboard dispatch and confirmation measurements](../../../tests/reference/ant-design-auto-complete-keyboard-observation.json)

Escape reaches the root `onKeyDown` before an open option list closes.
Escape reaches ancestors if `onInputKeyDown` opens a previously closed list.
Stopping propagation at the editor keeps the popup open. When `popupRender`
omits the option list, navigation leaves the popup open and `onActive` stays
silent. Window listeners receive events that bubble to the window, with either
the default editor or `components.input`.
[Escape comparison](../../../tests/reference/ant-design-choice-escape-events-observation.json) ·
[Synchronous opening comparison](../../../tests/reference/ant-design-choice-keyboard-owner-observation.json)

AllowClear accepts a boolean or { clearIcon, label }. For nonempty text,
rc-select calls onClear, change(undefined), change(''), and search('') in that
order. Both change notifications and search keep their original listeners
when the owner updates synchronously during clear. The empty query uses
its option record from before `onClear`. A controlled handler commonly
normalizes undefined to an empty string. OnInputKeyDown, onFocus, onBlur,
focus, and blur are available.

Provide an editor through a children(control) snippet.

```svelte
<AutoComplete options={[{ value: 'example' }]} aria-label="Suggestions">
  {#snippet children(control)}
    <textarea {...control.attributes} use:control.register rows="3"></textarea>
  {/snippet}
</AutoComplete>
```

Attributes and register connect value, ARIA, events, and the native ref.
The editor keeps its own class, style, and rows. InputElement and nativeElement
are bindable. Native name, required, disabled, and readonly, FormItem,
status, reset, size, variants, Compact, themes, and RTL are supported.
Set native constraints on the custom editor itself. The main fixture is
`?fixture=auto-complete`.

The upstream theme uses components.Select and a shared Select token scope for
option and group sizes, padding, colors, clear, and focus. A custom Input keeps
its components.Input and dimensions. The wrapper leaves its height independent
of Select controlHeight. Tokens are available in SSR. Theme changes preserve
the native editor, option content, selection, focus, FormData, and open popup
position. Native-only themes retain their appearance.

PrefixCls follows the Select namespace as in upstream AutoComplete. A nonempty
local value overrides ConfigProvider.prefixCls, and empty inherits it. Control,
content, clear, groups, options, and popup get corresponding classes and CSS.
Nested Input and TextArea keep their shared namespace. Internal Select variables
are separate from canonical theme tokens. Prefix changes preserve the editor,
popup and options, generated IDs, refs, query, text selection, focus, FormData,
and callbacks. The 28 UMD configurations cover normal, nested, and reset
scopes, custom Input and TextArea, and filled and disabled Input.
[UMD configurations](../../../tests/browser/fixtures/ant-design-auto-complete-prefix-reference.json) · [Browser](../../../tests/browser/auto-complete/auto-complete-prefix.spec.ts) · [SSR](../../../tests/package/auto-complete/auto-complete-prefix.ssr.test.ts)

FieldNames and generic AutoCompleteProps<OptionType> use the shared data layer.
Free text stays a string. Raw OptionType needs no literal value or label and
gets no added canonical fields. `optionRender` accepts a Snippet or
`{ render: (option, { index }) => content }`, as in Select. The index includes
group headings and entries outside the virtual window. The renderer changes option
content while preserving raw option, selected label, title, and filtering.
After the list has been opened, a closed list applies a new renderer to cached
options. Its next opening takes current options. SSR leaves optionRender
inactive. [Shared option data](select.md#option-data-and-fieldnames) ·
[Computed option measurements](../../../tests/reference/ant-design-select-option-producer-reference.json)

LabelRender is a pure function with Select metadata. Null and undefined fall
back to raw value. It also works in SSR. The standard editor keeps a string
value and transparent display DOM. A custom input suppresses that DOM while
the producer still runs. Title uses the current raw option's literal title or
label, then the display item. An outer title takes precedence. Both
forms of `tagRender` stay in semantic metadata. The combobox leaves
the renderer unused. [Select tag rendering](./select.md#custom-tag-rendering)

Suffix, suffixIcon, loadingIcon, showSearch.searchIcon, menuItemSelectedIcon,
and allowClear follow the shared icon rules. Components.root and
components.input follow the shared replacement API. Children(control) takes
precedence over components.input. Components.root replaces the whole field
and bypasses both editor renderers. The port uses string values.
[Icon settings](select.md#icons-and-clearing) ·
[Field replacement API](select.md#replacing-the-root-and-input)

With components.input, the editor wrapper keeps at least one text line of
height after typing and for a nonempty initial value. Set styles.content.minHeight
for a different minimum. In React 6.6.8, an absolute editor without that setting
collapsed to 0px. The reference records both the failure and
styles.content.minHeight = '1lh'. [React measurements](../../../tests/browser/fixtures/ant-design-auto-complete-editor-height-reference.json)

The complete custom-input comparison uses the React measurements with
`styles.content.minHeight = '1lh'` for the editor height and boxes in all six
recorded states. The original fixture supplies the DOM, focus, and callback expectations.
[Custom-input layout measurements](../../../tests/browser/fixtures/ant-design-select-components-editor-layout-reference.json)

The two AutoComplete textarea hydration scenarios also use this setting in
their React comparison. The measured root box is 32 px high after hydration.
The counterpart supplies the caret after filling the textarea and after
reopening through the root. The original hydration archive retains the
collapsed 10 px box and supplies the remaining expectations for DOM identity,
focus, callbacks and cleanup.
[Hydration layout measurements](../../../tests/reference/ant-design-auto-complete-hydration-layout-reference.json) ·
[SSR-to-hydration comparison](../../../tests/browser/select/select-components-hydration.spec.ts)
