# Input

Input is a text field with a value binding, prefix, suffix, and clear control.
`Input.Search`, `Input.TextArea`, `Input.Password`, and `Input.OTP` expose
the same components as the named imports `InputSearch`, `TextArea`,
`InputPassword`, and `InputOTP`.

```svelte
<script lang="ts">
  import { Input } from '@woodger/antd';
  let value = $state('example');
</script>
<Input bind:value prefix="https://" suffix=".org" allowClear
  count={{ show: true, max: 24 }} variant="filled" aria-label="Address" />
```

The string bind:value and defaultValue, onValueChange, native oninput, onchange,
and onblur, attributes, and FormItem associations keep their contracts. External
updates leave change callbacks untouched. DefaultValue is captured on creation.
Removing a previously supplied `value` clears the editor, including in TextArea,
Input.Password, and Input.Search.
[React measurements](../../../tests/reference/ant-design-input-value-release-reference.json)

With an omitted value, the draft survives parent updates to props supplied
through spreads. Function bindings follow the value accepted by their setter.
Native name, required, maxlength, and readonly stay on the actual input. Class,
style, and hidden apply to the outermost element. ReadOnly, maxLength, autoComplete,
and autoFocus are additional camel-case aliases. Lowercase native attributes
remain available. Size accepts medium, and htmlSize sets native size separately.

`status` accepts `success`, `validating`, `warning`, `error`, and an
empty string. Omit it to inherit FormItem. An empty status on Input,
Password, Search, or TextArea clears its visual status class while keeping
FormItem's error accessibility. OTP resolves an empty status from FormItem.
[Pinned status comparison](../../../tests/browser/form/form-status.spec.ts)

In a native form, Input and Input.Search use the current text as the browser's
reset value. `form.reset()` keeps that text available to `FormData` in the same
call. When a number input has focus, reset uses the last committed default.
Blurring the number input records its displayed value for subsequent resets.
The Svelte `defaultvalue` prop sets an explicit browser reset value.
A hidden password removes its value attribute, so native reset clears the
displayed password. These resets leave change and clear callbacks idle.
[React and package comparison](../../../tests/browser/input/input-native-reset.spec.ts)

Prefix and suffix accept text, numbers, snippets, and nested readonly arrays.
Without affixes, clear, and count, Input renders one input. Prefix, suffix,
clear, and count add ant-input-affix-wrapper.
The suffix order is clear, count, then suffix content. Count and clear follow the
upstream useCount and resolveOnChange rules in input-count.engine.ts and
input-event.dom.ts. Root classes and semantic root styles stay on the outer
element. The affix wrapper focuses the input after its descendants' click
handlers when the click reaches the mounted wrapper. Use SpaceCompact or
SpaceAddon for external composition.

AllowClear accepts a boolean or { disabled, clearIcon }. Omitted fields inherit
ConfigProvider.input.allowClear. Explicit false disables the control. The default
icon is the close-circle SVG. `clearIcon` accepts the same content as an affix.
An explicit falsy icon uses '✖'. Upstream line-height:0 is sized for SVG. Set dimensions and
line height on a text icon. The clear button stays mounted with a hidden class for
empty, readonly, or disabled values. Mousedown prevents blur. Clearing focuses
the field and calls onValueChange(''), onChange(click), and onClear without
dispatching an artificial native input event.
[React comparison and hydration](../../../tests/browser/input/input-affix-content.spec.ts)

ShowCount and count use UTF-16 length by default and accept a custom strategy.
Count.show overrides showCount. MaxLength is a native hard limit. Count.max is
a soft limit that marks out-of-range values, with 0 disabling it. Only
count.exceedFormatter truncates user input after IME completion, preserving
selection. External values are kept intact. The formatter receives
`{ value, count, maxLength }`. It can return text, a number, a
`Snippet<[InputCountInfo]>`, or a nested readonly array. Each snippet receives
the current formatter data. Boolean, null, and undefined entries render empty.
The counter adds no live region.
[React comparison and hydration](../../../tests/browser/input/input-count-content.spec.ts)

OnChange receives a native Event proxy with a stable cloned input in target and
currentTarget and the nativeEvent. An input event uses type=change, and clearing
uses click. Selection setters delegate to the actual input. Email and other
types without selection avoid unsupported setters. OnChange runs after
onValueChange and before oninput. Native onchange still runs on native commit.
An unchanged compositionend leaves onChange untouched. If exceedFormatter
changed the result, the change has type=compositionend. OnCompositionStart and
onCompositionEnd are available alongside native callbacks.

Input keeps the mounted editor when the owner replaces spread props. An
edit, clear click, or Enter key uses the callbacks that started the action.
An exceedFormatter that removes the editor ends the edit before a value
request. If focusing the editor during clear removes it before a change can
be reported, the original onClear still runs.
[React measurements](../../../tests/reference/ant-design-input-owner-reference.json) ·
[Browser tests](../../../tests/browser/input/input-owner.spec.ts)

OnPressEnter runs once before keyup, is blocked by isComposing, and resets on
blur or disabled. OnKeyDown and onKeyUp extend the native handlers. For
type=password, as upstream, the value attribute is removed asynchronously on
mount, change, focus, and blur. The value property stays intact. Timers clear
on unmount.

Variant supports outlined, filled, borderless, and underlined. The priority is
explicit variant, Form.variant, ConfigProvider.input.variant, ConfigProvider.variant,
then outlined. ClassNames and styles support root, input, prefix, suffix, clear,
and count as objects or a callback({ props }) with size and disabled resolved
from context. Root priority is provider styles.root, provider style, local
styles.root, then local style. Without a wrapper, root styles follow styles.input.
`style` and each slot in `styles` accept `InputStyle`, which covers CSS text
and camel-case CSS objects. Numeric lengths use pixels. Properties such as
`fontWeight`, `lineHeight`, and `opacity` retain unitless numbers. CSS objects
merge by property, and an explicit `null` or `undefined` clears the preceding
declaration for that property. CSS text keeps declaration order, fallbacks,
and `!important` priority.
Each update applies the current declarations in order. When `padding` changes
and an unchanged `paddingLeft` follows it, the left padding keeps the authored
`paddingLeft`. Ant Design 6.6.8 on React applies that left padding on mount
and overwrites it with the shorthand on update.
ConfigProvider.input sets allowClear, autoComplete, variant, class, style,
classNames, and styles. A nested provider inherits or explicitly replaces the
entire record. Form and FormItem disabled, errors and reset, Compact, themes and
compact density, RTL, locale, and reduced motion keep their contracts.

Bind:inputElement exposes HTMLInputElement and bind:nativeElement exposes the outer
input or span, like upstream nativeElement. Bind:this exposes
focus({ cursor: 'start' | 'end' | 'all', preventScroll }), blur(), select(), and
setSelectionRange(start, end, direction). Refs clear on unmount. SSR leaves
callbacks and password timers inactive. As in the full 6.6.8 CSS, native hidden
stays on the root, where authored inline-block or inline-flex overrides the
UA display:none. Input adds no separate hiding override.

The `?fixture=input-features` fixture extends the existing Input and Select
integration. Unit, SSR, and browser tests cover count and IME, focus and Enter,
clear and event order, refs, FormData, FormItem, Compact, variants, semantic
styles, themes, and RTL.

TextArea keeps its editor and Form root through repeated props spreads with
the same wrapper. Edit, Enter, and composition callbacks retain the handlers
that started the event. `compositionend` also reports an unchanged value, and
an `exceedFormatter` that removes the field still completes the change with
the clipped value. If focusing during clear removes the field, the original
`onClear` completes the click. Native blur still reaches the handlers in
place when a focused editor is removed.

A multiline insertion reports one `onChange` for the resulting text. While
the editor is mounted, each native input drives `bind:value`, `onValueChange`,
and `oninput`. `onResize` observes the final size for that frame, so a callback
can replace props, turn off `autoSize`, or remove the field. If a formatter
replaces props while clipping, TextArea keeps the native selection within the
clipped text. The pinned React run reset the caret to the start for that case.
[React measurements](../../../tests/reference/ant-design-textarea-owner-reference.json) ·
[Browser tests](../../../tests/browser/input/textarea-owner.spec.ts)

Input and TextArea share the base prefixCls. A nonempty local prefix takes
precedence. Empty and undefined values inherit ConfigProvider. The root, affix,
sizes, variants, clear and count, and Compact use the chosen prefix. Canonical
token variables and markers stay in place. A prefix change preserves the leaf,
wrapper, value, refs, selection, focus, and FormData. TextArea keeps vertical
resize, autoSize, and the existing semantic style precedence. Compare with the
official UMD at `?fixture=input-prefix`. [Browser](../../../tests/browser/input/input-prefix.spec.ts) · [SSR](../../../tests/package/input/input-prefix.ssr.test.ts)

Input.Password, Input.Search, and Input.OTP are available as InputPassword,
InputSearch, and InputOTP. Local and shared prefixCls and component tokens apply
to all five exports. SpaceCompact and the variant prop cover the deprecated
Group, addon, and bordered patterns.

The v1 audit spans native editing and reset, Form and Compact, focus,
clear/count and IME, resizing, password visibility, search, and OTP. The
reviewed Svelte contract uses a string bind:value where available, native DOM
events, and named bindings. The registry records remaining React-specific
value, event, and ref conventions.
[Porting coverage](../ant-design-porting/status.md)
