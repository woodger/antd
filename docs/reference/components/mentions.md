# Mentions

Mentions suggests mentions as the user types. Its embedded list inherits
the owner's layer. [Owner layer](../theme-context.md#layering-nested-panels)

```svelte
<script lang="ts">
  import { Mentions, getMentions } from '@woodger/antd';
  let value = $state('');
</script>
<Mentions {value} options={[{ value: 'alice', label: 'Alice' }]}
  onChange={next => { value = next; }} allowClear
  autoSize={{ minRows: 2, maxRows: 5 }} aria-label="Comment" />
<p>{getMentions(value).map(item => item.value).join(', ')}</p>
```

`value` and `defaultValue` are the full textarea string. `prefix` defaults
to `'@'` and accepts a string or an array. `split` defaults to one space.
Search uses the last prefix before `selectionStart`. Ties follow the
`prefix` array order. The default `validateSearch` checks only the literal
`split` without special handling for line breaks. The default
`filterOption` uses a case-insensitive search of `option.value`. `false`
disables filtering. A custom function receives the original option.

`value` is optional. Search and insertion treat a missing value or
`undefined` as the empty string. `onSelect` preserves the distinction
between a missing field, explicit `undefined`, and the empty string.
`label` accepts text, a number, a Snippet, an array, and empty values.
An omitted or `null` label leaves the visible text blank. The native
list takes its accessible name from `value` when supplied.

An option's `style` accepts CSS text or a CSS object. A property set to
`null` clears its inline declaration. `onSelect` receives the original
option with its authored style. [React measurements](../../../tests/browser/fixtures/ant-design-mentions-option-css-object-reference.json) · [Browser tests](../../../tests/browser/style/mentions-option-css-object.spec.ts)

CSS `prefixCls` is independent of the text trigger `prefix`. A nonempty
local value takes precedence. Empty and undefined values inherit
ConfigProvider. Editor, mirror, variants and status, clear, and
popup and menu use the resolved prefix. Private `cmp-mentions` variables
and the Form feedback selector use the shared namespace. Canonical
component tokens and markers keep their names. Local and shared prefix
changes preserve IDs, root, textarea, and popup DOM, query, focus,
selection, and FormData. Native clear, ARIA, IME, search, and selection
rules are preserved. The fixture is `?fixture=mentions-prefix`.
[UMD reference](../../../tests/browser/fixtures/ant-design-mentions-prefix-reference.json) · [Browser tests](../../../tests/browser/mentions/mentions-prefix.spec.ts) · [SSR tests](../../../tests/package/mentions/mentions-prefix.ssr.test.ts)

The existing plain `locale.emptyText` without `renderEmpty` is
preserved. The reference records the raw upstream small Empty
separately from `nativeEmpty`, a measurement with public
`notFoundContent` and the same localized text. Raw results are retained.

Search runs on keyup, as in rc-mentions. Changing `value` programmatically
does not start it. `onSearch(text,prefix)` lets the owner update
`options` or `loading`. Mentions itself performs no network requests.
Loading shows the small Spin in a disabled option in place of results.
It uses the provider's Spin theme and indicator, and the list signals its
busy state with `aria-busy`. Enter is blocked by default.
`silent` controls Enter blocking while the list is open. With
`silent={false}`, Enter closes a list of unavailable options.
A defined `notFoundContent` takes precedence over `ConfigProvider.renderEmpty` and the
localized empty state. It accepts `RenderEmptyContent`, including snippets in
nested readonly arrays. The empty row displays numeric `0` and stays visible
with blank content for `false`, `true`, or `null`. [Empty states](../render-empty.md)

Selection inserts prefix, value, and split at the caret, adds split
before the token when needed, removes a matching suffix without
regard to case, and keeps the remaining text. `onChange(nextText)`
runs before `onSelect(option,prefix)`. Focus and selection are restored
after the DOM update. Native selection offsets use UTF-16. The callback
gets original option data without React's key suffix. The separate
`getMentions(value,{prefix,split})` export corresponds to
`Mentions.getMentions`. It extracts nonempty tokens at the start of
each split segment without adding markup.

Selection matches a complete `split` on either side of the mention. An
existing separator between text segments is reused. A separator at the caret
ends the suffix comparison. Farther into the suffix, a separator can match
part of the selected value as a whole. An empty `split` still allows matching
unfinished text at the caret.
React 6.6.8 checks one character at these boundaries, which can duplicate
or damage a multi-character separator. [React selection measurements](../../../tests/reference/ant-design-mentions-split.json)

When `onChange` synchronously replaces options, prefixes, or callbacks,
the current choice completes with the original option, prefix, and
`onSelect`. The handler also runs if the owner removes the field during
the change. [Selection measurements](../../../tests/reference/ant-design-mentions-selection-owner-observation.json)

The item key comes from `key` or `value` and is compared as a string.
Click selects the first filtered item with that key. If it is disabled,
the list stays open and inserts nothing. The built-in list keeps focus
in the textarea. Enter in the textarea selects the active item by
index. Duplicate keys retain separate DOM nodes. Highlighting applies
to all matching keys, while `aria-activedescendant` points to one item.
[React measurements](../../../tests/browser/fixtures/ant-design-mentions-option-reference.json) · [Browser tests](../../../tests/browser/mentions/mentions-option.spec.ts)

Up and Down cycle through enabled options, Enter selects, and Escape
closes. When suggestions are closed, Enter calls `onPressEnter`, then
`onKeyDown`, then native `onkeydown`. This order applies in a readonly
field and when the key is canceled in capture. Handlers receive the
same `KeyboardEvent` with current `defaultPrevented`. Search uses the
text and caret at `keyup` before calling `onKeyUp` and `onkeyup`.
Validation uses the initiating `split` and `validateSearch`, and a valid
query reaches the original `onSearch` even if a key or validation callback
synchronously replaces the listeners or removes the field. A field that
stays mounted uses its current options to render the suggestions.
[Query callback measurements](../../../tests/reference/ant-design-mentions-query-owner-reference.json)

Enter completes the highlighted choice and calls the original listeners
when `onKeyDown` replaces the suggestions or removes the editor. If the
editor is removed, Svelte uses the caret position at the start of the key
event. The React 6.6.8 removal trace repeats the typed `@` at the end of
the inserted text.
[React measurements](../../../tests/reference/ant-design-mentions-key-owner-reference.json)

If Enter is canceled by a handler or pressed during IME composition,
Svelte keeps the list open without selecting. Ant Design 6.6.8 selects
an option in these cases. With suggestions closed during composition,
the normal key handler runs.
[React measurements](../../../tests/browser/fixtures/ant-design-mentions-keyboard-reference.json) · [Keyboard tests](../../../tests/browser/mentions/mentions-keyboard.spec.ts)

`onFocus` and `onBlur` account for focus moving into the popup. Pending
blur is cleared on unmount. `readonly` and `disabled` retain native
field behavior.

The popup aligns after the prefix and follows textarea wrapping and
scrolling. Top and bottom placement, RTL, and viewport adjustment
are supported, with the upstream 4px gap. `direction` selects the
prefix anchor edge and takes precedence over provider direction for
placement. Native `dir` sets text direction. The native popover keeps
textarea focus. The textarea, listbox, option, and
`aria-activedescendant` replace React's DropdownMenu based on rc-menu.
The mirror is hidden from the accessibility tree. Shared popup logic
retains the existing default gap for other components. AutoComplete
uses the upstream 4px, as in SelectTrigger.

`transitionName` uses custom CSS for `appear-prepare`, `appear-start`,
and `appear-active` on each opening. An omitted or empty name uses
normal opening. `theme.token.motion=false` retains only position
preparation. Named appear ends on a CSS animation or transition event.
The consumer defines `prefers-reduced-motion` rules for this CSS.
Closing removes the named panel immediately and cancels pending
frames. After appear ends, a changed name applies on the next open.
[Browser comparison](../../../tests/browser/mentions/mentions-lifecycle.spec.ts)

Local `getPopupContainer` selects an `HTMLElement` or `ShadowRoot`.
As in Ant Design, Mentions is independent of
`ConfigProvider.getPopupContainer`. The getter type requires no
parameters. On open, a parameterless function receives `undefined`
first, then the prefix `span` inside `ant-mentions-measure`. A function
with a parameter waits for that DOM ref, as in rc-trigger. Without a
getter, native placement applies. SSR does not call it. The consumer
provides ShadowRoot styles.

Popup attachments run in the resolved container. A parameterless
getter can return `body` before the owner mounts the custom host during
search. When the prefix resolves the custom host, the content is
mounted there again. A getter that waits for the prefix mounts directly
in the custom host. [First mount comparison](../../../tests/browser/popup/popup-mount-host.spec.ts)

Updating options while suggestions are open resolves their container again.
If the target changes, the popup is recreated and the textarea keeps its
value, caret and focus.
[React 6.6.8 measurements](../../../tests/reference/ant-design-popup-owner-update-observation.json) ·
[Browser comparison](../../../tests/browser/popup/popup-owner-update.spec.ts)

Custom portals align the menu to the full prefix rectangle. A nearby
container edge can flip the menu to the opposite side or the other
edge of the prefix. Container clipping, transforms, zoom and relative
popup sizes affect the result. Scrolling the portal or changing its
transform repositions the open menu while keeping the editor and its
selection. With an enabled custom `transitionName`, the menu uses
viewport positioning so the consumer's CSS can control its transform.
[React measurements](../../../tests/reference/ant-design-mentions-portal-reference.json) · [Browser tests](../../../tests/browser/mentions/mentions-portal.spec.ts)

`popupRender` receives the built-in `menu` Snippet and
`{ prefixCls, options, opened }`. `options` contains the filtered
options with their original keys. During loading it contains one
disabled spinner option. The existing one-argument Snippet calling
`menu()` remains supported.

Use `{ render(menu, info) { ... } }` to compute the popup contents.
Return the original `menu` to retain its behavior, or include it among
strings, numbers, Snippets, and nested arrays. `0` renders as text.
Returning `null`, `undefined`, a boolean, or an empty string or array
leaves the popup empty. The textarea still uses the original filtered
options for keyboard selection. The renderer runs while the popup is
open, including when the options update, and is deferred during SSR.
[React measurements](../../../tests/reference/ant-design-mentions-computed-popup-reference.json)

Calling `menu({ options, prefixCls, opened })` overrides the built-in
list's parameters. `prefixCls` sets the list and item class prefixes.
`opened` becomes `true` after positioning and completion of appear.
`opened: false` disables active-item autoscroll while leaving the menu
visible. A click selects from the rendered options, including during
loading. Textarea keyboard interaction uses the original options and
retains `silent` handling for Enter. An empty list shows
`notFoundContent`.

Each call to `menu()` gets its own DOM IDs. `aria-controls` lists
mounted menus. `aria-activedescendant` points to the active item
in the first connected list containing it. The editor updates these
references when a list is removed. If moved into a separate
`ShadowRoot`, physical DOM boundaries still limit ID reference
resolution.

Tab uses the textarea as the entry point to the list. If focus is
already on an item, Enter and Space activate the native button.
Escape closes the list and restores editor focus with the previous
selection. Clicking outside focuses the clicked target. In React
6.6.8 measurements, Enter on a focused item inserted a newline after
selection, Space did nothing, and Escape left the menu open.
[React measurements](../../../tests/browser/fixtures/ant-design-mentions-menu-focus-reference.json) · [Multiple menus and focus](../../../tests/browser/mentions/mentions-menu-focus.spec.ts)

Custom content retains theme and locale. FormItem status and feedback
and SpaceCompact contexts are isolated as in the upstream
ContextIsolator. Focus inside the built-in list keeps suggestions
open. Moving into an outside field closes them on blur. Closing and
changing the DOM container recreate `popupRender`. Replacing a getter
with one returning the same container preserves DOM, state, text,
focus, and textarea selection.

Mentions resolves the container again when the internal text, measured
query, or active suggestion changes. An initial rejected edit can update
the container while the controlled value stays fixed. A repeated edit or
query follows a host change made by the owner's callback. Keyboard and
scroll callbacks also resolve any host changes after the owner updates its
DOM. A stable container preserves the popup draft and scroll position.
Moving to a different host recreates the list and keeps the textarea,
its focus, and its selection. [React measurements](../../../tests/reference/ant-design-mentions-request-host-observation.json) ·
[Browser comparison](../../../tests/browser/mentions/mentions-request-host.spec.ts)

```svelte
<script lang="ts">
  import { Mentions, type MentionsPopupMenu, type MentionsPopupRenderInfo } from '@woodger/antd';
</script>
{#snippet popup(menu: MentionsPopupMenu, info: MentionsPopupRenderInfo)}
  <strong>Members</strong>
  {@render menu({ options: info.options.filter(option => !option.disabled) })}
{/snippet}
<Mentions options={[{ value: 'alice', label: 'Alice' }]} popupRender={popup}
  getPopupContainer={() => document.body} aria-label="Comment" />
```

[React measurements](../../../tests/browser/fixtures/ant-design-mentions-menu-reference.json) · [Browser tests](../../../tests/browser/mentions/mentions-menu.spec.ts) ·
[SSR and type tests](../../../tests/package/mentions/mentions-popup.ssr.test.ts)

`autoSize` accepts a boolean or `{ minRows, maxRows }` and measures
content with the textarea's font, padding, and box sizing. Unmount
removes the shadow node, ResizeObserver, frames, and listeners.
`onResize` receives `{ width, height }`. `rows` defaults to 1.

`count.max` sets a soft limit, and `maxLength` limits native input.
`maxLength` takes precedence over `maxlength`. When `count.max` is
omitted, the counter uses the native limit. `count.max: 0` disables the
soft limit. The counter measures UTF-16 length by default.
`count.strategy` replaces the count, and `count.show` accepts a flag or
formatter. The formatter can return text, numbers, snippets, and nested
readonly arrays. Every snippet receives the current `{ value, count, maxLength }`.
[React comparison and hydration](../../../tests/browser/input/input-count-content.spec.ts)

`count.exceedFormatter` transforms user input beyond `count.max`.
IME keeps intermediate text until `compositionend`. After truncation,
selection positions are restored in the resulting value. Mention
insertion and clearing operate on the full string.
`onCompositionStart` and `onCompositionEnd` receive native events as
`oncompositionstart` and `oncompositionend` do. Without `count`,
composition completion retains the normal `onChange` order of input
events.

A multiline insertion reports `onChange` once for the resulting text.
Every native input still reaches `oninput`. An owner can reject the value
and receive the same proposed edit again on the next attempt.

With `count.show`, the editor and counter sit inside
`rc-textarea-affix-wrapper`. Toggling the counter replaces the textarea
and preserves its value. Replacement closes suggestions and removes
the previous caret anchor. In Ant Design 6.6.8, the list stays open
after textarea replacement. React's wrapper with `allowClear` loses
provider direction. To compare counter width in RTL, the React fixture
also sets `dir="rtl"` on the outer container.

Hydration preserves the textarea and its focus. If the text matches
the initial value, selection endpoints and direction are preserved
in the document, in open or closed shadow roots, and in detached
containers. When a field with nonempty initial text has been edited,
hydration restores the initial value. With the default reset behavior,
an initially empty field retains its draft at hydration. The first edit
uses that draft and selection when the editor already has focus. A new
focus passes the draft to `onFocus` before restoring the empty value.
A native attribute update such as a new placeholder also restores the
configured text. The server preserves a leading line break and renders
markup characters as textarea text.

On client mount, the caret starts before the initial text when that
text also supplies the browser reset value. A native `form.reset()`
uses the current accepted text and updates `FormData` in the same call.
An explicit `defaultvalue` supplies a separate reset value. The reset
leaves change callbacks idle. [React editor measurements](../../../tests/browser/fixtures/ant-design-mentions-hydration-reference.json) ·
[Selection tests](../../../tests/browser/mentions/mentions-hydration.spec.ts)

[React measurements](../../../tests/browser/fixtures/ant-design-mentions-count-reference.json) · [Browser and hydration tests](../../../tests/browser/mentions/mentions-count.spec.ts)
· [SSR and type tests](../../../tests/package/mentions/mentions.ssr.test.ts)

`allowClear` accepts a boolean or `{ clearIcon, disabled }`. The icon can
contain text, numbers, snippets, and nested readonly arrays. Clearing
calls change with `''` and then `onClear`. The built-in clear glyph uses
`ConfigProvider.iconPrefixCls`. Updating the namespace keeps the focused
editor, caret, and open loading row. [React measurements](../../../tests/reference/ant-design-mentions-loading.json)

Size, status, variant, native `name`, `required`, `maxlength`, FormItem,
validation, reset, Form and
ConfigProvider disabled state, locale, themes, compact density, and RTL
are supported. Focus, blur, and `bind:nativeElement` are the current ref
API. Get the field with `nativeElement.querySelector('textarea')`.
The deprecated textarea ref is removed. `autoFocus` uses native
autofocus, and explicit `autofocus` takes precedence. The `mentions`
recipe extracts 102 CSS rules. The fixture is `?fixture=mentions`.
SSR does not measure the DOM or schedule timers. The container and
`popupRender` fixture uses 24 official UMD references at
`?fixture=mentions-popup`. [Popup reference](../../../tests/browser/mentions/mentions-popup.spec.ts)

`ConfigProvider.theme.components.Mentions` applies shared Input tokens,
list metrics, aliases, and algorithms to the textarea and popup.
It prepares 22 upstream CSS defaults, including internal
`lineWidthFocus` and `itemPaddingVertical`. The public token list
remains in the upstream types. Input and Select themes are independent
of Mentions. Local `style` takes precedence. Updates preserve the open
popup, draft, focus, caret, and active option. The native button reset
preserves upstream hover and active colors. With zero
`inputFontSize`, suggestions remain anchored at the zero-sized prefix,
as upstream. The theme fixture uses 16 official UMD themes at
`?fixture=mentions-theme`. SSR preserves native form text without a
measuring popup or timers. [Theme reference](../../../tests/browser/mentions/mentions-theme.spec.ts) ·
[SSR tests](../../../tests/package/mentions/mentions-theme.ssr.test.ts)

`classNames` and `styles` accept a map of `root`, `textarea`, `popup`,
and `suffix` slots or a function of `{ props }` with resolved
`disabled` and `status`. Provider and instance classes accumulate.
`style` and `styles` accept CSS text and CSS objects. CSS
objects merge by property and keep explicit zero values.
Root style order is `ConfigProvider.mentions.styles.root`, then
`ConfigProvider.mentions.style`, then instance `styles.root` and
`style`. `rootClassName` styles the root and the list. The `popup` slot
keeps its styles in custom containers, including `z-index:0`.
The `textarea` slot updates caret and autoSize measurement.

`ConfigProvider.mentions` supplies `class`, `style`, `classNames`,
`styles`, `variant`, and `allowClear`. A nested object replaces its
parent in full. Local `allowClear={false}` disables clear, and a
local icon takes precedence over the provider icon.

In Ant Design 6.6.8 with RcMentions 1.12.0, a suffix wrapper loses
root styles, and the suffix receives classes without the supplied
`styles.suffix`. Svelte applies declarations to both slots.
The extended menu API remains pending.
[Measurements and tests](../../../tests/browser/mentions/mentions-semantics.spec.ts)
