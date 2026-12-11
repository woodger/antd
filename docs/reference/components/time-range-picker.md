# TimeRangePicker (TimePicker.RangePicker)

TimeRangePicker selects a time range.

```svelte
<script lang="ts">
  import dayjs from 'dayjs';
  import { TimeRangePicker, type RangePickerValue } from '@woodger/antd';

  let value = $state<RangePickerValue | null>([
    dayjs('2024-09-15T09:00:00'), dayjs('2024-09-15T18:00:00')
  ]);
</script>

<TimeRangePicker name="interval" {value} onChange={next => { value = next; }} />
```

Value and open are controlled props. DefaultValue and defaultOpen are read
at creation. Removing controlled value clears the local range. The calendar draft,
confirmed endpoints, and owner value are stored separately. Changing `prefixCls`
with the same value preserves the draft and text selection. OnCalendarChange
reports the pair and info.range in field order. OnChange receives the final
result after both endpoints finish. Order=true sorts before emitting, and
a disabled endpoint disables sorting. Comparison follows Dayjs and rc-picker,
including the calendar date.

`defaultPickerValue` and `pickerValue` accept a time for the start or a pair
for both endpoints. If only the start is controlled, the end keeps its own
panel date and can navigate independently. `null` uses the same panel date
as omitting the option. [Range panel dates](range-picker.md)

A time-column selection retains the initiating `onPickerValueChange` handler
and both panel dates and modes for the `panel` event. Any `reset` uses the
current `pickerValue` and handler of the mounted picker. A selection that
removes the picker from `onCalendarChange` still reports its panel event.
[Range selection measurements](../../../tests/reference/ant-design-picker-range-panel-owner-observation.json)

NeedConfirm defaults to true. OK confirms the active endpoint and moves focus
to the next one. OnOk runs before the transition and onChange. Enter, Tab, and
double click confirm without onOk. An unconfirmed endpoint keeps focus when
moving to the other field. Without needConfirm, column selection is still
a draft. Finishing the first endpoint moves to the second. Closing after
that choice can reopen the second panel as in upstream useFocusLock.

`onKeyDown(event)` receives one native event from the editor. Enter and Tab
process confirmation before reporting the key. The final confirmation can
emit `onChange` and request closure before the initiating key handler runs,
including when the owner replaces the handler or removes the picker.
The key handler reads the initiating editor text even if the owner changes
the accepted range or visibility synchronously. Enter requires parseable
text. Tab confirms the current clock draft before native focus moves.
Escape publishes the rollback, reports the key with both editors' draft text
and validation, and requests closure. A synchronous change to the owner can
restore one endpoint while the neighboring endpoint keeps its own error.

Calling `event.preventDefault()` in `onKeyDown` cancels the fallback open
when Enter starts with a closed panel, including when confirmation removes the
picker. Moving focus after endpoint confirmation can make its own open request.
The native input's `onkeydown` takes precedence when supplied and can cancel
the picker action itself.
Keys during composition are reported without confirming or closing the range.
[React keyboard measurements](../../../tests/reference/ant-design-time-range-keyboard-reference.json)
[Range editor measurements](../../../tests/reference/ant-design-picker-range-editor-actions-reference.json)
[Range Escape validation measurements](../../../tests/reference/ant-design-range-escape-validation-reference.json)

Outside dismissal settles a typed endpoint after the clock panel closes.
All enabled endpoints must finish before the picker submits their values.
[Outside press and focus behavior](date-picker.md#focus-callbacks)

An active preview stays visible when the owner keeps `open={true}` after a
close request. Closing the panel restores the selected time in each field.
[Controlled close measurements](../../../tests/reference/ant-design-picker-open-ownership-reference.json)

After Escape, unparsed text with unchanged calendar value persists until blur.
`preserveInvalidOnBlur` can keep that text and its parse error afterward.
When the owner changes the accepted range, each editor synchronizes when its
formatted time changes. Supplying a new array with the same values can still
restore a different calendar draft. Reformatting a field, selecting another
time, or restoring formatted text after a clock unit preview clears the old
parse error for the field whose text was replaced.
A rejected move to the other endpoint keeps the active field's raw text
and validation, including on Shift+Tab from a required empty end.
[React validation measurements](../../../tests/reference/ant-design-clock-editor-validation-reference.json)

AllowEmpty permits a null endpoint and Tab confirmation while keeping OK
disabled for an empty panel. Clearing both calls onChange(null, null).
A disabled endpoint is preserved.
Now with explicit showNow confirms only the active field without onOk.
If the final `onCalendarChange` removes the picker, Now still reports a
valid pair and the close request using the last available callbacks.
[Now callback measurements](../../../tests/reference/ant-design-picker-current-time-owner-reference.json)

Presets apply the whole pair immediately. A lazy factory runs without a
receiver on hover and selection, including while preview updates are
disabled. Switching off preview keeps the displayed pair until an enabled
preview event changes it or the popup closes.
[Preset evaluation measurements](../../../tests/reference/ant-design-picker-preset-value-reference.json)

As in RangePicker, the preset keeps the original pair and `onChange`
callback format through synchronous `onCalendarChange` updates. The current
time restrictions determine whether submission and close proceed.
[Preset callback measurements](../../../tests/reference/ant-design-picker-preset-owner-reference.json)

An enabled endpoint with an invalid time can appear in the formatted
draft and `onCalendarChange`, but prevents submission of the pair.
[Invalid value measurements](../../../tests/reference/ant-design-picker-invalid-value-reference.json)

If `onOk` removes the picker after the last enabled endpoint is confirmed,
the action still reports both values and the close request. Removing the
picker during the first confirmation of two enabled fields leaves the range
unsubmitted. Clear retains its original `onClear` when `onChange` replaces
handlers. [Range action measurements](../../../tests/reference/ant-design-picker-range-owner-observation.json)

Format, 12-hour mode, show flags, steps, disabled units, hover preview, and
changeOnScroll follow TimePicker. DefaultOpenValue supplies separate candidates
for both panels without filling inputs. A single Dayjs applies only to start.
PickerValue controls time templates independently of value. DefaultPickerValue
is restored on open and field switch. DisabledTime receives (date, partial,
{ from }). During final validation, end receives start, including null for an
allowed empty endpoint.

Built-in time columns restore their manual position when reopened on the same
endpoint. When opening on another endpoint changes the selected unit, the
column aligns to that row. [Reopen measurements](../../../tests/reference/ant-design-picker-reopen-scroll-reference.json)

Panel edits preserve the input Dayjs date, UTC mode, and timezone. The default
millisecondStep is 100 and applies even to hidden units. A step of 1 preserves
milliseconds. Manual entry uses the shared strict Day.js parser without panel
rounding or forced UTC. Time-only input preserves the saved date of the edited
endpoint, including in a masked editor. Native name produces two fields with
the display strings. The form model and onFinish get Dayjs objects without an
ISO copy.

The masked input test checks the saved endpoint date in the draft, committed
value, and validation arguments. The recorded Ant Design 6.6.8 session uses
the browser date for those typed candidates. [Mask reference notes](../../../tests/browser/fixtures/ant-design-date-picker-mask-source-notes.md)

Configuration follows upstream. ConfigProvider.timePicker supplies icons,
allowClear, and semantic classNames and styles. ConfigProvider.rangePicker
supplies variant, separator, class, and ordinary style. Single TimePicker
style, class, and variant stay off the range wrapper. A nested rangePicker
record replaces the parent. The semantic callback runs in one layer with
resolved size and disabled and the original variant. The local callback is
typed TimeRangePickerProps. Shared classNames and styles receive single, range,
or multiple-picker props. Check arrays with Array.isArray and date instances
with dayjs.isDayjs before using Dayjs methods because the factory can use
another adapter. Root style order is timePicker styles.root, rangePicker style,
local styles.root, then local style. CSS objects follow the shared TimePicker
rules for control properties and popup slots. [TimePicker](./time-picker.md)

Prefix and icons, cellRender with info.range and originNode, panelRender,
presets, and footer use Svelte snippets. Footer receives mode='time'.
Authored popup controls receive pointer focus and report the active endpoint
in focus callbacks. [Custom panels](date-picker.md#custom-panels)

Bind:nativeElement, startInput, and endInput expose native refs and clear on
unmount. Focus accepts index, cursor, and preventScroll in an object or an
index 0 or 1, defaulting to 0. Focusing alone leaves a closed panel closed.
Keyboard and native popover follow the agreed Svelte adaptation. Unmount
clears deferred focus, geometry animation frames, scroll timers, and observers.
[Types](../../../src/lib/picker/time-range-picker.types.ts)

`autoFocus` targets the first enabled editor. Both endpoints get `tabIndex`
and `autoComplete`. [Editor options](date-picker.md#editor-options)

The selector reports `onMouseDown`, `onMouseEnter`, and `onMouseLeave`.
Clicking the separator or an icon keeps the focused endpoint and opens the
panel. `onclick` takes precedence over `onClick` and runs after the open request.
[Selector mouse callbacks](date-picker.md#selector-mouse-callbacks)

`components.input` provides editors for both endpoints. `components.button`
renders OK for the active endpoint. StartInput and endInput retain
HTMLInputElement types. [Editor and button context](date-picker.md#editor-and-confirmation-button)

`components.time` replaces the active endpoint panel. Snippet actions affect
that endpoint, and OK uses normal range confirmation. Other panel modes are
reported in the onPanelChange pair. Use TimeRangePickerProps<DatePickerMode>
for those panels. [Panel context](date-picker.md#custom-panels)

After navigation, `onPanelChange` includes the active endpoint's view date
and keeps the other endpoint unchanged. If `onPickerValueChange` removes
the range, the mode callback uses the last mounted handler.
[Replacement panel measurements](../../../tests/reference/ant-design-picker-replacement-owner-reference.json)

When selection calls `onCalendarChange` and the owner replaces its handlers
or removes the range, the authored time panel still emits the pending
`onPickerValueChange` to the initiating handler.
[Selection measurements](../../../tests/reference/ant-design-picker-replacement-owner-reference.json)

The popup inherits the shared DatePicker container API. It keeps the selector's
minimum width and shifts a narrow time panel with an arrow under the active
field. Set placement through popupAlign and builtinPlacements. RTL keeps the
upstream hours, minutes, and seconds column order and changes direction inside
the columns. Theme, compact, size, locale, and status use current library
contexts. [Panel placement](./date-picker.md#panel-placement) · [Popup motion](./date-picker.md#popup-motion)

The fixture is `?fixture=time-range-picker`. [Engine](../../../src/lib/picker/time-range-picker.engine.test.ts) · [SSR](../../../src/lib/picker/time-range-picker.ssr.test.ts) ·
[Public package](../../../tests/package/picker/time-range-picker.ssr.test.ts) · [Browser](../../../tests/browser/picker/time-range-picker.spec.ts)
For a custom date type, use the DatePicker factory's RangePicker with
`picker="time"`. The full mask, trigger, and token APIs and React diagnostics
remain future work. V1-ready applies to the agreed scope. [DatePicker factory](./date-picker.md#custom-date-type)
