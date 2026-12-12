# RangePicker (DatePicker.RangePicker)

RangePicker selects a date and time range. Draft selection, confirmed endpoints,
and the value accepted by the owner are stored separately.

TimeRangePicker also uses RangePickerCore. ConfigProvider.rangePicker supplies
shared variant, class, style, and separator. Local props take precedence.
A nested provider object replaces the parent in full. RangePicker inherits
semantic classes and styles, the suffix icon, and clear settings from
`ConfigProvider.datePicker`. Local `prefix`, `classNames`, and `styles` follow the
shared picker rules. [DatePicker rules](date-picker.md#semantic-styling-and-provider-settings)

`separator` accepts text, numbers, snippets, and nested readonly arrays.
A null or omitted value uses `ConfigProvider.rangePicker.separator`, with
the built-in arrow as the final fallback. Zero stays visible and `false`
leaves the separator empty.

```svelte
<script lang="ts">
  import dayjs from 'dayjs';
  import { RangePicker, type RangePickerValue } from '@woodger/antd';
  let period = $state<RangePickerValue | null>([dayjs('2026-10-10'), dayjs('2026-10-20')]);
</script>
<label for="period-start">Start</label><label for="period-end">End</label>
<RangePicker id={{start:'period-start',end:'period-end'}} name="period"
  value={period} onChange={next => { period = next; }} />
```

Value and defaultValue are pairs of Dayjs, null, or undefined. Missing endpoints
are normalized to null internally. Value=null clears both ends, and undefined
uses internal state. Releasing a controlled value starts with two empty endpoints.
OnChange gets a Dayjs or null pair, or null on complete
clear. Its second argument is a pair of display strings, or null on complete
clear. This is rc-picker 1.12.2 runtime behavior, although its declaration only
lists a tuple. OnCalendarChange always gets a value pair, string pair, and
{ range: 'start' | 'end' } for the first changed endpoint. OnOk gets the
current calendar pair after each endpoint confirmation. The first confirmation
does not by itself trigger onChange.

Date uses two adjacent calendars. ShowTime shows the calendar and time for the
active endpoint. Moving to the next field, Tab, Enter, OK, Escape, and outside
dismissal follow separate upstream transitions. NeedConfirm defaults to enabled
for datetime. Unconfirmed changes are discarded. Controlled value and open
can decline proposed changes. Releasing `open` closes the panel and settles the
active endpoint by the normal close rules.

Enter requires parseable text in the editor. The complete range is checked
against the selection restrictions when it is submitted. Tab confirms the
active endpoint's last parsed draft before native focus moves, even if the
current text is unfinished. It can also confirm an endpoint that allows an
empty value. A synchronous owner update can replace the range or close the
panel during submission. The initiating `onKeyDown` still reads the text
that was in the editor when the key was pressed.

A rejected endpoint switch keeps the active field's unfinished text and
validation. Moving focus to a control in the open panel keeps that draft
as well. A completed switch restores the formatted value of an unfinished
field unless `preserveInvalidOnBlur` is enabled. Each forced focus move is requested once.
With controlled `open={false}`, Enter can request opening for both the key
and the focus move. Subsequent typing can make its own open request.
[Range keyboard measurements](../../../tests/reference/ant-design-picker-range-editor-actions-reference.json)

Keeping `open={true}` after `onOpenChange(false)` preserves the current preview.
A valid preset selection can update the range while the owner keeps the panel
open. The preview clears on actual close, revealing the selected values.
[Controlled close measurements](../../../tests/reference/ant-design-picker-open-ownership-reference.json)

Outside dismissal waits for the popup to close before settling the active
endpoint. Returning focus to the same editor within the frame keeps the
pending text, including incomplete or erased input. Submission requires
all enabled endpoints to finish.
[Outside press and focus behavior](date-picker.md#focus-callbacks)

`defaultPickerValue` and `pickerValue` take a single date for the start or a
pair for both endpoints. With a controlled start, the end can still navigate
independently. Opening the end uses its default when provided. Otherwise,
adjacent calendars retain both dates in view when they fit and put a distant
end in the second calendar. `null` is equivalent to omitting the option.
`onPickerValueChange` reports both panel dates and the affected endpoint in
`range`, along with `source` and `mode`. The panel resets its local date when
reopened, and header buttons keep focus in the editor.
[React measurements](../../../tests/reference/ant-design-picker-panel-value-reference.json)

Selecting a date retains the initiating `onPickerValueChange` handler and
the panel date and mode pairs for the `panel` event. Any `reset` uses the
current props of a mounted picker. If `onCalendarChange` removes the picker
during the final automatic submission, the value and close events finish
before the panel event.
[Range selection measurements](../../../tests/reference/ant-design-picker-range-panel-owner-observation.json)

`mode` accepts a `[start, end]` pair for the two endpoint panels.
`onPanelChange(dates, modes)` proposes a mode for the active endpoint and keeps
the other mode. Changing the active end uses its current mode. Replacing the pair
preserves the fields, entered value, selection, and focus. Removing mode returns
both panels to picker. Ant Design React 6.6.8 throws TypeError and removes the
field when the pair is removed. [React measurements](../../../tests/browser/fixtures/ant-design-date-picker-panel-mode-range-release.json.gz)

Selecting a month in controlled month mode makes two panel date requests with
the initiating handler. The following mode request uses the last mounted
handler, even when the draft callback removes the picker.
[Month selection measurements](../../../tests/reference/ant-design-picker-range-mode-owner-observation.json)

Without `mode`, entering an endpoint or reopening the picker starts its panel
at the picker level. Header interactions report the active endpoint's view
date and mode. Choosing a decade, year, or month updates that endpoint's
draft and advances one level. The range is submitted through the normal day
selection and confirmation flow.

Selecting a date in the second calendar reports the selected date in
`onCalendarChange`. The `onPickerValueChange` callback reports the first
calendar's date in the linked view. Keyboard selection keeps focus on the new
calendar level. Escape returns focus to the editor and discards the draft.
[Calendar measurements](../../../tests/reference/ant-design-range-picker-calendar-descent-reference.json) · [Browser replay](../../../tests/browser/picker/picker-calendar-descent.spec.ts)

Order=true sorts the emitted pair when both endpoints are available. Order=false
preserves positions. Disabled and allowEmpty accept a boolean or [start,end].
Clearing preserves a disabled endpoint. DisabledDate receives { type, from },
and disabledTime receives (date, 'start' | 'end', { from }). From follows field
visit order as in rc-picker. Constraints check the endpoints. A disabled date
inside the range can still be spanned. `minDate` and `maxDate` constrain selection
and navigation. With two calendars, each visible arrow checks the
destination of the calendar it belongs to. [Calendar navigation](date-picker.md#formatting-and-calendar-modes)

Presets accept a date pair or a zero-argument factory that returns the whole
pair. The factory runs without a receiver on pointer entry and again on
selection, including with `previewValue={false}`. The default
`previewValue='hover'` displays the preview in both fields. Switching to
`false` keeps the displayed pair and its calendar highlight until the popup
closes or an enabled preview event replaces or clears it. Selecting a valid
preset submits the fresh pair without `onOk`.
[Preset evaluation measurements](../../../tests/reference/ant-design-picker-preset-value-reference.json)

The pair uses the `order`, `disabled`, and `allowEmpty` options from the start
of submission. If `onCalendarChange` updates these options, the selection still
uses that pair and checks the new date and time restrictions.
[Preset callback measurements](../../../tests/reference/ant-design-picker-preset-owner-reference.json)

An adapter-invalid preset endpoint is formatted and reported in
`onCalendarChange`. An invalid value in an enabled field prevents
submission and keeps the popup open. Validation skips disabled fields,
and `allowEmpty` continues to govern missing values. Without an explicit
view date, the calendar stays usable after an invalid selection.
In read-only mode, `aria-invalid` follows each endpoint's date even if
the formatter displays an empty string for it.
[Invalid value measurements](../../../tests/reference/ant-design-picker-invalid-value-reference.json)

ShowNow defaults to off for ranges.
Enabling it confirms the current endpoint. With `showTime`, Now aligns the
current time to the configured steps and the endpoint's `disabledTime` rules,
including hidden time units. When confirming the end after the start, the
rules receive the selected start as `from`.
[Now and Today measurements](../../../tests/reference/ant-design-picker-current-time-reference.json)

While the popup closes, the calendar keeps the displayed endpoint and
its `disabledDate` context. Selecting a week number preserves `info.from`
during closing. Pressing a masked field does not revalidate the hidden
calendar before it opens.

After the final draft update, submission uses the current `onChange`
and format. If that update removes the picker, a valid pair still reports
the value and close request with the last available callbacks. Removal
during the first confirmation of two fields leaves the range unsubmitted.
[Current-time callback measurements](../../../tests/reference/ant-design-picker-current-time-owner-reference.json)

Erasing the text of an endpoint edits only the field. On blur, the
editor restores the selected date unless `preserveInvalidOnBlur` is
enabled. The clear button still clears the selected range.
[Manual input measurements](../../../tests/reference/ant-design-picker-input-owner-observation.json)

Parsed endpoints reach `onCalendarChange`. The range checks selection rules
before sending `onChange`. Escape restores the accepted date of a parsed edit.
A focused empty or unparsed field keeps its text and validation if the calendar
date still formats to the same text. `preserveInvalidOnBlur` keeps the raw text
after blur. [Typed draft measurements](../../../tests/reference/ant-design-picker-typed-draft-reference.json)

Each endpoint is validated independently. When the owner supplies a new pair,
an endpoint whose formatted date stays the same keeps its draft. Restoring or
replacing invalid text with a valid date clears its editor error. React 6.6.8
can keep that error after an endpoint switch or a controlled replacement has
restored valid text.
[React measurements](../../../tests/reference/ant-design-range-editor-validation-reference.json)

Format, showTime units, steps, and defaultOpenValue, inputReadOnly,
preserveInvalidOnBlur, size, status, variant, Compact, locale, theme, and RTL
use shared DatePicker mechanisms. ShowTime.defaultOpenValue accepts a time
date pair. `cellRender`, `panelRender`, and `renderExtraFooter`
accept Snippets and descriptors with a `render` method. The footer
receives one mode. `info.range` identifies the active endpoint for both calendars.
[Cell renderer contract](date-picker.md#cell-rendering) ·
[Panel and footer renderers](date-picker.md#panel-and-footer-renderers)

Calendar operations preserve the incoming Dayjs mode.
The application owns UTC and wire serialization. Native FormData.getAll(name)
gets both display strings under the same name. Form stores a pair of Dayjs
objects, copies the tuple in a snapshot, and restores the original dates
on reset. A string id applies to the first field, and id={{ start, end }}
sets both. Bind:nativeElement, startInput, and endInput expose DOM.
Bind:this provides focus({ index:0|1, preventScroll, cursor }) and blur().
`onFocus(event, { range })` and `onBlur(event, { range })` report the
editor's endpoint or the panel's active endpoint. Opening with a disabled
start selects the enabled end in Svelte. In that initial panel, the React
reference reports `start` until the end editor receives focus. Native
`onfocus` and `onblur` apply to the input and run first when both forms are
supplied. [Focus callbacks](date-picker.md#focus-callbacks)

When only the focused endpoint becomes disabled, the picker reports blur and
starts Form validation before requesting closure. The accepted close then
settles the draft.
Holding the panel open keeps the draft pending. When both endpoints become
disabled, the forced close settles the draft before the blur callback.
[Disabled editor measurements](../../../tests/reference/ant-design-picker-disabled-focus-reference.json)

`autoFocus` targets the first enabled editor. Both endpoints get `tabIndex`
and `autoComplete`. [Editor options](date-picker.md#editor-options)

`onKeyDown(event)` reports keys from either calendar editor. Enter and Tab can
confirm a valid endpoint before reporting the key. The initiating handler
receives that key even if confirmation replaces the handler or removes the
picker. Escape publishes the rollback, reports the key with both editors'
draft text and validation, and requests closure. After reopening on a retained
blank endpoint, Enter leaves it available for further editing.

After selecting an end date with `allowEmpty={[true, false]}`, focus moves to
the start. With no hover preview, Enter keeps the draft open and Tab confirms
it. Enter can confirm the range while a date preview is visible in the start
editor. Both confirmations pass `[null, end]` and `['', endText]` to `onChange`.
[Empty start browser scenarios](../../../tests/browser/picker/range-picker.spec.ts)

Enter can move focus to the next endpoint. That focus transfer can open a
closed range even when the handler cancels the key's browser default. When the
owner holds `open={false}`, cancellation removes the key's opening request and
preserves the separate request from a confirmed focus transfer.
[React range keyboard measurements](../../../tests/reference/ant-design-calendar-range-keyboard-reference.json)
[Range Escape validation measurements](../../../tests/reference/ant-design-range-escape-validation-reference.json)
[Editor keyboard callbacks](date-picker.md#editor-keyboard-callbacks)

Clicking the selector, including its separator or suffix, keeps the focused
endpoint. From outside, the picker focuses the first enabled editor and
requests opening once before `onClick`. Clear keeps the current focus and
reports `onClear` after the value and close events.
[Selector mouse callbacks](date-picker.md#selector-mouse-callbacks)

When `onOk` removes the picker, the action submits only if it confirmed the
last enabled endpoint. The value and close events then use the handlers held
by that action. A picker that remains mounted uses the current handlers.
Clear retains the initiating `onClear` even when `onChange` replaces handlers.
[Range action measurements](../../../tests/reference/ant-design-picker-range-owner-observation.json)

`components.input` receives `range: 'start' | 'end'` for each endpoint.
Classes, mask, and form attributes go in attributes. StartInput and endInput
bindings still expose HTMLInputElement. Connect a custom textarea through
register. Replace OK through components.button. [Editor and button context](date-picker.md#editor-and-confirmation-button)

Both range calendars use the snippet for the current mode. Range identifies the
active endpoint. The second calendar's pickerValue is shifted to the next
period, and its onPickerValueChange converts it back to the first calendar's date.
HoverRangeValue contains the preview range. If highlighting only one candidate
date, it is passed as hoverValue. [Panel context](date-picker.md#custom-panels)

Datetime columns retain manual scroll across close and reopen. The active
endpoint's selected row takes precedence when the column changes.
[Reopen measurements](../../../tests/reference/ant-design-picker-reopen-scroll-reference.json)

Authored popup controls receive pointer focus while the range stays open.
Their focus callbacks report the active endpoint in `info.range`.
[Custom panels](date-picker.md#custom-panels)

A replacement panel sends the selection's `onPickerValueChange` to the
initiating handler. A subsequent mode request uses the last mounted handler.
If `onCalendarChange` removes the range during the final automatic selection,
`onChange` and `onOpenChange(false)` finish before the panel event. Removing
a focused authored control still reports its endpoint in `onBlur`.

Navigation from the second replacement calendar reports the shared view
date to `onPickerValueChange` and the date shown in that calendar to
`onPanelChange`. The mode request uses the last mounted handler even
when the date request removes the range.
[Custom panel measurements](../../../tests/reference/ant-design-picker-replacement-owner-reference.json)

Checks cover SSR without browser APIs, input, errors, clear, focus transitions,
time confirmation, constraints and from, nullable endpoints, controlled
rejection, Form and native submission, and UTC across browser zones.
[Remaining coverage](../ant-design-porting/status.md)
