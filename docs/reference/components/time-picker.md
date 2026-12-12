# TimePicker

TimePicker selects a time. A nested panel inherits its owner layer. [Owner layer](../theme-context.md#layering-nested-panels)

```svelte
<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { TimePicker } from '@woodger/antd';

  let value = $state<Dayjs | null>(dayjs('2024-09-15T10:30:15'));
</script>

<label for="meeting-time">Meeting time</label>
<TimePicker id="meeting-time" name="time" {value} onChange={next => { value = next; }} />
```

Value, open, and pickerValue are controlled through props and callbacks.
DefaultValue and defaultOpen supply initial state. Releasing a controlled value
starts an empty local selection in single, range, and multiple modes.
Releasing `open` closes the panel and settles the draft according to `needConfirm`.
An empty value stays empty. The panel starts at the current day with zero time.
DefaultOpenValue sets the panel and the OK candidate and leaves input and onCalendarChange
untouched until selection. DefaultPickerValue sets panel time on open.
`pickerValue` is independent of `value`. Passing `null` as `pickerValue` or
`defaultPickerValue` uses the same panel date as omitting that option.
[Panel date rules](date-picker.md)

`autoFocus`, `tabIndex`, and `autoComplete` follow the shared picker editor
rules, including on mount and hydration. [Editor options](date-picker.md#editor-options)

Format defaults to HH:mm:ss. Use12Hours selects hh:mm:ss A. Format accepts a
string, an array, a display callback, or `{ format: 'HH:mm', type: 'mask' }`.
The first format controls display, input width, and read-only behavior.
[Shared format rules](date-picker.md#formatting-and-calendar-modes)

Typing a changed, nonempty draft in a closed time editor requests the
panel. The draft stays in the editor until it is accepted or restored.
[Manual input measurements](../../../tests/reference/ant-design-picker-input-owner-observation.json)

An invalid draft keeps its parse error while the editor retains its raw text.
When the editor displays the formatted value again after previewing a clock
unit, it clears that parse error. Selection restrictions still validate the
underlying time. [React validation measurements](../../../tests/reference/ant-design-clock-editor-validation-reference.json)

`showHour`, `showMinute`, `showSecond`, and `showMillisecond` set the columns.
Omitted flags follow rc-picker format rules.
Steps and disabledTime control units. HideDisabledOptions removes unavailable
options.

Panel selection aligns all four units, including hidden ones. MillisecondStep
defaults to 100. Alignment uses the nearest allowed value to the left or the
first allowed value. Set millisecondStep={1} for millisecond precision. Manual
entry uses strict parsing without rounding. Panel edits preserve input Dayjs
date, UTC mode, and timezone. Parser and getNow use the shared adapter.
Application serialization stays with the owner.

NeedConfirm defaults to true. Column selection updates only the calendar draft.
OK calls onOk before onChange. If onOk accepts the selected time or closes the
panel through open, the picker still reports the change and close request.
In single selection, replacing callbacks in `onOk` updates the remaining
handlers while the editor stays mounted. Removing it during `onOk` or
`onChange` completes the confirmation and close request through the
callbacks retained by the action.
[Confirmation callback measurements](../../../tests/reference/ant-design-picker-confirmation-owner-observation.json)

Selecting an option in a built-in time column retains the initiating
`onPickerValueChange` handler for the `panel` event. If `onCalendarChange`
synchronously replaces the handlers, the mounted field can report a `reset`
through the current handler before the `panel` event. The current
`pickerValue` determines whether a reset is needed. Removing the field
during `onCalendarChange` still reports the panel date through the initiating
handler.
[Direct choice callback measurements](../../../tests/reference/ant-design-picker-panel-selection-owner-observation.json)

For ranges, closing belongs to the last confirmation. Enter and Tab accept
valid input without onOk. Double click confirms the first selected option
without onOk. If autoscroll moves the target between the second down and up,
the column handles confirmation. A new double click on empty space leaves
the old selection unconfirmed. The pinned upstream can select an adjacent
hour when autoscroll moves between clicks. The port keeps the first selection.
With needConfirm={false}, onChange runs when input finishes or the panel
closes. Escape cancels the draft, and outside close also cancels it when
needConfirm=true. Now and presets apply immediately. OnCalendarChange gets
an empty info object. Complete clear gives `onChange(null, null)` and
`onCalendarChange(null, '', {})`. The final `onClear` belongs to the click
that initiated clearing, including when `onChange` removes the editor.
[Clear callback measurements](../../../tests/reference/ant-design-picker-clear-owner-observation.json) · [Double-click measurements](../../../tests/browser/fixtures/ant-design-time-column-double-click-observation.json)

A lazy preset runs without a receiver on hover and again on selection.
It is evaluated even when `previewValue={false}`.
[Preset evaluation measurements](../../../tests/reference/ant-design-picker-preset-value-reference.json)

If `onCalendarChange` replaces the format or handlers, Now and presets
use the original `onChange` and format and check the current time restrictions.
[Preset callback measurements](../../../tests/reference/ant-design-picker-preset-owner-reference.json) ·
[Now callback measurements](../../../tests/reference/ant-design-picker-current-time-owner-reference.json)

Invalid adapter values are passed to the formatter for the draft and its
calendar callback. They do not become a confirmed time.
[Invalid value measurements](../../../tests/reference/ant-design-picker-invalid-value-reference.json)

When an outside press blurs the editor, `onBlur` precedes the close request. With
`needConfirm={false}`, closing submits the last parsed draft. Returning
focus before the next frame or holding `open={true}` keeps the draft open.
The clock panel and its owned popups share the picker's focus boundary.
[Outside press and focus behavior](date-picker.md#focus-callbacks)

Disabling an open time editor uses the same confirmation and text preservation
rules. TimeRangePicker shares the range focus and close order.
[Disabled range endpoints](range-picker.md)

PreviewValue='hover' temporarily displays the hovered time, including
disabled units, without callbacks. False disables preview. ChangeOnScroll
selects the nearest allowed unit 300 ms after manual scrolling. Aligning
columns on open or after a `pickerValue` change leaves the editor and its
draft unchanged. [Alignment measurements](../../../tests/reference/ant-design-clock-alignment-observation.json)

Selection changes discard obsolete alignment work. Closing releases the time
columns' scroll listeners, animation frames, and pending scroll selections
as the panel starts to leave. The hidden panel stays mounted for reopening.

Reopening a built-in time column restores its manual scroll when the selected
time unit, template unit, and options match. A changed column with a matching
row aligns to that row. If no row matches, the manual offset is retained.
Closing captures the column's position even before the browser delivers a
scroll event. Restoring that position leaves the time value unchanged with
`changeOnScroll` enabled, including when reopening interrupts the leave.
[Reopen measurements](../../../tests/reference/ant-design-picker-reopen-scroll-reference.json) ·
[Scroll and close measurements](../../../tests/reference/ant-design-picker-close-scroll-observation.json)

Locale uses the DatePickerLocale shape with lang and timePickerLocale.placeholder
and merges with ConfigProvider.locale.datePicker. RuRU is the default, and enUS
switches to English. After merging, an empty or missing time label uses the date
label. When the time range's pair of placeholders is missing, it uses the date
labels. An explicit empty `placeholder` hides the hint.

ConfigProvider.timePicker sets variant, class, style, icons, clear, and semantic
configuration. A nested object replaces the parent.
ClassNames and styles support root, prefix, input, suffix, and popup root,
content, item, footer, and container. A local callback receives raw props with
resolved variant. Context follows both upstream TimePicker and SinglePicker
layers. Local style applies last to the root. `style` and `styles` accept CSS
text and CSS objects. Control slots merge CSS objects by property. A local
CSS object replaces its popup slot and leaves the other slots inherited.
[Measured CSS object styles](../../../tests/browser/picker/picker-style.spec.ts)

`ConfigProvider.iconPrefixCls` sets the namespace for the built-in clock and
clear icons and the range separator. [Icon measurements](../../../tests/reference/ant-design-picker-icon-prefix.json)

Prefix, suffixIcon, and allowClear.clearIcon accept text, numbers, snippets,
and nested readonly arrays. TimeRangePicker uses the shared RangePicker
separator settings. [RangePicker separator](range-picker.md)

`cellRender`, `panelRender`, and `renderExtraFooter` accept
Snippets and descriptors with a `render` method. The cell
renderer receives a number or `am` or `pm` and the unit in
`info.subType`. The panel receives the full layout Snippet.
Its footer receives the current
panel mode, which is `time` for the standard time panel.
The same argument is passed when the open panel is rendered on the server.
A renderer may omit the parameter. Both forms also work in TimeRangePicker.
[Cell renderer contract](date-picker.md#cell-rendering) ·
[Panel and extra footer contract](date-picker.md#panel-and-footer-renderers) ·
[Footer mode measurements](../../../tests/reference/ant-design-time-picker-footer-observation.json)

Preset labels in TimePicker and TimeRangePicker accept text, numbers,
snippets, and nested read-only arrays.
Cell info.originNode is the native button snippet. Bind:nativeElement exposes the root div, and
bind:this exposes focus({ cursor, preventScroll }) and blur(). Native name,
id, required, and FormItem work without a hidden ISO input. FormData contains
the display string and the form model keeps Dayjs directly. [Types](../../../src/lib/picker/time-picker.types.ts)

Authored popup controls receive native pointer focus. The standalone
`onFocus` and `onBlur` aliases report the HTML input's events.
[Custom panels](date-picker.md#custom-panels)

The selector reports `onMouseDown`, `onMouseEnter`, and `onMouseLeave` as native
events. The click callback follows focus and the open request. The `onclick`
alias on TimePicker takes precedence over `onClick` and receives the selector
as `currentTarget`.
[Selector mouse callbacks](date-picker.md#selector-mouse-callbacks)

`components.input` replaces the time editor. `components.button` gets the OK
label and normal confirmation attributes. [Editor and button context](date-picker.md#editor-and-confirmation-button)

`components.time` replaces the columns and keeps ordinary drafts and
confirmation. A panel can request a calendar mode through onModeChange.
Use TimePickerProps<DatePickerMode> for an owner with those transitions.
The default TimePickerProps mode type is 'time'. [Panel context](date-picker.md#custom-panels)

TimePicker and TimeRangePicker keep the last displayed column restrictions and
confirmation state while closed. Reopening applies the current rules.
[Retained panel content](date-picker.md#retained-panel-content)

When a replacement time panel selects a value, the `panel` date request
uses its initiating handler even if `onCalendarChange` replaces the handlers
or removes the field.
[Replacement panel measurements](../../../tests/reference/ant-design-picker-replacement-owner-reference.json)

When the replacement navigates, replacing callbacks in `onPickerValueChange`
preserves the viewed time. The following `onPanelChange` uses the current
handler while mounted and the last mounted handler if the picker was removed.

The accessibility adaptation uses native unit buttons, arrows, Home and End,
ArrowDown from input, Enter and Tab, and Escape with focus restoration.
Popup uses the library's native popover lifecycle. All four picker components
use classNames.popup.root for popup class. ShowNow controls Today and Now.
DisabledTime sets time constraints, and allowClear.clearIcon sets the clear
icon. The old popup aliases, showToday, direct disabled units, addon, onSelect,
and the second onKeyDown argument were removed. Themes, compact, RTL, status,
and size inherit current contexts.

TimePicker and TimeRangePicker accept `error`, `warning`, `success`,
`validating`, and `''` in `status`. Omission and `''` inherit the FormItem
status. [Form status and feedback](../forms.md#status-and-feedback-icons)

In the single-value editor, Enter and Tab handle confirmation before
`onKeyDown`. Escape rolls back the calendar, reports the key with the draft
text and validation still in the editor, and requests closure. When a synchronous
owner update changes the value or format, the editor displays the replacement
after the key callback. The initiating handler still receives the event if the
owner removes the editor. `onKeyDown`
also receives keys from a replacement textarea.
[Single editor Escape measurements](../../../tests/reference/ant-design-scalar-picker-escape-reference.json)

`event.preventDefault()` in `onKeyDown` can cancel the fallback opening
request when Enter starts with the panel closed. The native input's
`onkeydown` takes precedence when supplied and can cancel picker handling
before confirmation. The focusable multiple editor reports the key before
handling its own opening or confirmation. [React keyboard measurements](../../../tests/reference/ant-design-time-picker-keyboard-reference.json)

The fixture is `?fixture=time-picker`. [Engine](../../../src/lib/picker/time-picker.engine.test.ts) · [SSR](../../../src/lib/picker/time-picker.ssr.test.ts) ·
[Public package](../../../tests/package/picker/time-picker.ssr.test.ts) · [Browser](../../../tests/browser/picker/time-picker.spec.ts)

Set shared component tokens in components.DatePicker. The DatePicker reference
covers token updates while the panel is open and the adapter for custom dates.
Import `generatePicker` from `@woodger/antd` and use `generatePicker(adapter).TimePicker`
for a custom date type.
[DatePicker reference](./date-picker.md#custom-date-type)

`TimePicker multiple` takes arrays of dates in `value` and `defaultValue`.
Use `TimePickerMultipleProps` to type these options and their callbacks.
It shares the selection rules and `tagRender` forms of `DatePickerTimePicker`
and generated `Picker.TimePicker`. Standalone semantic styles use the same provider and
wrapper layers in both single and multiple mode. A named field submits the
comma-separated formatted times. Clearing reports an empty calendar selection
and calls `onChange(null, null)`. [Multiple selection](./date-picker.md#multiple-selection) · [Ant Design 6.6.8 measurements](../../../tests/browser/fixtures/ant-design-standalone-multiple-time-reference.json)

Date and time pickers share `popupAlign`, `builtinPlacements`, and
`transitionName`. TimePicker and TimeRangePicker use the custom container for
sizing, placement, and built-in slides. A panel taller than the viewport can
scroll with the page in the default document portal. Changing a time draft in
the open panel runs the configured container getter again. When the owner
keeps the picker open after a close request, the getter runs after the owner
callback. The panel follows the new host and the time editors retain their
values. Native OK retains an already focused editor.
[Panel placement](./date-picker.md#panel-placement) · [Popup motion](./date-picker.md#popup-motion) ·
[Container lookup](./date-picker.md#popup-container) ·
[Dismissal comparison](../../../tests/reference/ant-design-picker-dismiss-host-observation.json)

The panel reaches the resolved host before footer attachments run. If the
host changes during closing, the old footer cleans up in its previous host
and the next opening mounts a new footer. Closing in the same host preserves
the footer draft.
[Closing comparison](../../../tests/reference/ant-design-picker-leave-host-observation.json)

Once the panel has closed, editor focus and declined open requests run a new
lookup. The same host retains the footer draft. A new host discards the hidden
panel, and the next accepted opening mounts a fresh footer. TimeRangePicker
keeps focus on the endpoint chosen by the user.
[Reopening comparison](../../../tests/reference/ant-design-picker-reopen-host-observation.json)

Labels and time formats come from the ConfigProvider.locale dictionary.
[Locale setup](../themes.md#interface-language)

Use TimeRangePicker for a range. An overflowing 32-bit step throws RangeError
to avoid the upstream infinite loop.
