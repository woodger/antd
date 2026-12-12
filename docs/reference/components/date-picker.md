# DatePicker

DatePicker selects a date, time, date and time, week, month, quarter,
or year. The value is a Day.js object, and clearing returns `null`.
`undefined` enables local state with `defaultValue`.
`onChange(value, dateString)` receives the date object and the
displayed string.

```svelte
<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { DatePicker } from '@woodger/antd';
  let value = $state<Dayjs | null>(dayjs('2026-10-29T10:30:15'));
</script>
<label for="when">Date and time</label>
<DatePicker id="when" name="when" {value} showTime onChange={next => { value = next; }} />
```

`value`, `open`, and `pickerValue` are controlled through callbacks.
The owner can reject a change, and a supplied value remains under
the owner's control. Without `value` or `open`, DatePicker uses
`defaultValue` or `defaultOpen` and local state. `defaultPickerValue`
sets the panel's starting date on every open. `picker` selects
`date`, `time`, `week`, `month`, `quarter`, or `year`. Decade is a
navigation screen. `bind:nativeElement` points to the root `div`.
`bind:this` supplies `focus({preventScroll,cursor:'start'|'end'|'all'})`
and `blur()`.

Releasing a controlled `value` to `undefined` silently starts an empty local
selection, including when the owner changes `multiple` in the same update.
`defaultValue` supplies the initial selection on mount. A subsequent choice
updates the local selection and emits the usual callbacks.
[React value measurements](../../../tests/reference/ant-design-picker-value-ownership-reference.json)

Releasing a controlled `open` returns the picker to local visibility with the
panel closed. The draft settles by the usual `needConfirm` rules, and the next
trigger can open the panel. `defaultOpen` applies on mount.
[React open measurements](../../../tests/reference/ant-design-picker-open-ownership-reference.json)

`defaultValue={null}` starts with an empty selection. `defaultPickerValue={null}`
uses the same starting date as an omitted default. Set `pickerValue={null}`
or omit it to let the panel use its local date. The open editor stays mounted
when the owner releases control. The pinned React build throws on these null
panel options and on releasing `pickerValue` while the panel is open.
[React measurements](../../../tests/reference/ant-design-picker-panel-value-reference.json)

## Focus callbacks

`onFocus(event, info)` and `onBlur(event, info)` report focus changes
on the editor and within the popup panel, including moves between its
controls. They receive a native `FocusEvent` with the editor or panel
container as `currentTarget` and an empty `info` object. This applies to
`picker="time"` and the accessible editor in multiple mode. If a focused
control inside the panel becomes disabled, focus moves to the panel container
before the original blur is reported.

The native `onfocus` and `onblur` hooks run on the HTML input before the
composite callbacks when both are supplied. A replacement textarea receives
the composite callbacks. RangePicker includes the endpoint in `info.range`.
[Browser and SSR reference](../../../tests/reference/ant-design-picker-focus-reference.json)

Leaving the picker requests closure on the next animation frame. Returning
focus to the editor or panel before that frame keeps the popup open. A
pointer dismissal and the resulting blur produce one close request, after
the blur callback. The picker settles the draft after the popup closes.
The owner can hold `open={true}` to keep editing. With `needConfirm`, closing
restores the accepted value for an unconfirmed draft. If the owner declines the
submitted value after typing, the editor retains the displayed draft and
`value` stays under the owner's control. With
`preserveInvalidOnBlur`, the editor can retain raw text while the picker
settles the last parsed value.
[Outside close measurements](../../../tests/reference/ant-design-picker-blur-owner-observation.json)

Outside `mousedown` and `contextmenu` are handled in capture, including a
`mousedown` stopped by the outside control. A canceled touch leaves the
panel open while focus remains in the picker. Pressing a neighboring
Tooltip, range Slider, or picker panel can request closure.

A popup opened by a control in the picker panel belongs to the picker,
even when it mounts in a separate portal. Pressing inside that popup or
moving focus to it keeps the panel open. Leaving it requests closure
after focus settles. Focus callbacks on the selector and panel report
native events from their own DOM.
[Outside press and owned focus comparison](../../../tests/reference/ant-design-picker-outside-press-reference.json)

Disabling an open picker settles the draft through the same close rules.
Without confirmation, it submits the last valid draft. If the owner declines
the value, the disabled editor keeps the draft until re-enabled with the panel
closed. A controlled open panel resumes with its draft. Native blur still
reaches the blur callback. With `preserveInvalidOnBlur`, the editor keeps raw
input and its validation state. Restoring valid text clears `aria-invalid`.
[Disabled editor measurements](../../../tests/reference/ant-design-picker-disabled-focus-reference.json)

## Editor options

`autoFocus` focuses a newly mounted editor. A closed popup stays closed.
Ranges focus the first enabled endpoint. Subsequent prop updates keep the
current focus. The server emits `autofocus` on the intended field, and
hydration preserves the browser's current focus.

`tabIndex` applies to every editor. `autoComplete` sets the browser hint
for single and range editors and defaults to `off`. Native `autofocus`,
`tabindex`, and `autocomplete` take precedence. These options also reach
registered custom editors and pickers created with `generatePicker`.

The Svelte multiple editor remains focusable and uses `autocomplete="off"`.
React renders the tab index and server autofocus attribute on its multiple
editor. Its mount leaves focus on the previous element.
[React measurements](../../../tests/reference/ant-design-picker-editor-options-reference.json)

## Editor keyboard callbacks

`onKeyDown(event)` receives one native `DatePickerKeyboardEvent` from the
editor, including a replacement textarea. `currentTarget` is the editor
element. In a single-value editor, Enter or Tab confirms an accepted draft
before `onKeyDown`. Tab from an untouched editor keeps the panel available in
the tab order as focus moves inside the picker. Escape rolls back the calendar,
reports the key with the draft text and its validation still in the editor, and
requests closure. If rollback leaves the same formatted value, the focused field
keeps empty or unparsed text. After a parsed edit, Escape restores the accepted
date and its validation even when both dates format to the same text. Enter
requires parseable field text. Erasing the field or typing an incomplete date
keeps the calendar draft. Tab can submit that draft if it passes the selection
rules. When the owner keeps the panel open, Tab can move focus into the calendar.
After blur, `preserveInvalidOnBlur` controls whether the editor keeps the raw
text. The editor can confirm typed text while `open={false}` holds the panel closed.

After Enter or Tab submits an edit, the key callback still sees the typed
draft when a handler changes `value` synchronously. A rejected submission
stays in the editor while the owner holds the panel open. When the panel
closes, `onCalendarChange` reports a return to the accepted date if it differs
from the draft. The field keeps its spelling if the formatted date is the
same. A synchronous close during the submission delivers one `onChange`.
React 6.6.8 can reenter the submission and deliver it twice in this case.
[Keyboard submission measurements](../../../tests/reference/ant-design-picker-editor-submission-reference.json)

`event.preventDefault()` in `onKeyDown` can cancel opening with Enter from a
closed single picker and moving to the native panel with ArrowDown. The
mask applies its edits after the callback. To cancel picker handling from
the native input, call `event.preventDefault()` in the earlier `onkeydown`
handler. The picker consumes Enter's browser default in forms and textareas.
Composing keys report the event and skip picker actions. The focusable editor
in multiple mode reports the key before handling its picker action.
[Browser and SSR reference](../../../tests/reference/ant-design-picker-keyboard-reference.json)
[Single editor Escape measurements](../../../tests/reference/ant-design-scalar-picker-escape-reference.json)

## Selector mouse callbacks

A click on the selector, including its prefix, suffix, or padding, opens the
panel. The picker focuses the editor if focus was outside the selector.
`onClick(event)` runs after the open request. With `open={false}`, the panel
stays closed and `onOpenChange` receives one request per click.

A focus or open callback can update the owner during the click. The open
request uses the current visibility and handler, and the click finishes
with the handler it started with. If focus removes the field, the action
can still finish its open and click callbacks. A connected native editor
can report blur during removal.
[Callback measurements](../../../tests/reference/ant-design-picker-selector-owner-observation.json)

`onMouseDown`, `onMouseEnter`, and `onMouseLeave` receive native mouse events
with the selector as `currentTarget`. A mouse press on an adornment preserves
the editor focus. `onclick` is the native HTML input callback and runs before
the selector's `onClick`. These rules apply to `picker="time"` on DatePicker.
Panel content owns its own clicks, including when mounted inside the selector.
The clear button is available for a calendar draft, including a typed date
the owner has yet to accept. Clearing stops the click at the clear button and
reports `onClear` after the value and the close request. If the owner rejects
the clear, the calendar returns to the accepted date after the panel closes.
[Browser and SSR reference](../../../tests/reference/ant-design-picker-selector-reference.json)

In a single picker, a synchronous update from `onChange` can replace the
close handler. The final `onClear` still belongs to the original click.
Ant Design 6.6.8 throws when it tries to focus an editor removed during
that update. Svelte completes the clear notification after closing.
[Clear callback measurements](../../../tests/reference/ant-design-picker-clear-owner-observation.json)

## Named pickers

Import `WeekPicker`, `MonthPicker`, `YearPicker` or `RangePicker` for their
respective Day.js editors. `DatePickerTimePicker` uses the date picker's time
mode defaults. For the standalone time controls, use `TimePicker` and
`TimeRangePicker`.

## Custom date type

`DatePicker.generatePicker(adapter)` creates a picker family for a
`GenerateConfig<DateType>`. The adapter provides calendar operations,
locale, formatting, and parsing.

```ts
import { DatePicker } from '@woodger/antd';

const Picker = DatePicker.generatePicker(dateAdapter);
const { WeekPicker, MonthPicker, YearPicker, TimePicker, RangePicker } = Picker;
```

`generatePicker` is also a named export. Use `picker="quarter"` on
`Picker` for quarters and `picker="time"` on the family's `Picker`
or `RangePicker` for time. `value`, `presets`, constraints, and
callbacks use the adapter's date type. In Svelte templates,
`Picker.RangePicker` infers that type for `value` and `onChange` in
calendar and time modes. Custom panels receive the original
`generateConfig`. The selected object reaches the owner with the
same reference.

In a generated `RangePicker` with `picker="time"`, entering hours and
minutes in a populated field preserves that endpoint's date. An
explicit date format such as `YYYY-MM-DD HH:mm` can change it. The
adapter parses the text.

## Time selection

`picker="time"` opens the time columns. Without an explicit `format`,
the editor uses the locale's time format. `showTime.format` sets the
column format independently of the input format. Confirmation is
enabled by default.

`DatePickerTimeProps` describes time mode. It uses
`ConfigProvider.datePicker` styles, passes `'time'` to
`renderExtraFooter` for the time panel, and reports
`{ source: 'time' }` in `onCalendarChange`. Generated
`Picker.TimePicker` takes slots and icons from
`ConfigProvider.timePicker`.

## Multiple selection

`multiple` enables selecting several dates, weeks, months, quarters,
years, or time values with `picker="time"`. `value` and
`defaultValue` accept an array of Day.js objects or `null`.
`onChange` receives arrays of dates and formatted strings.
Clearing all passes `null, null`. Removing the last tag with the
field closed passes `[], null`.
`DatePickerMultipleProps` and `DatePickerTagContext` are exported.
For imperative `mount` and `render`, specify array mode as
`DatePicker<true>`.

The calendar updates the draft and calls `onCalendarChange`. With
`needConfirm`, OK calls `onOk`, then `onChange`, and closes the panel.
Closing without confirmation restores the accepted set. Without
`needConfirm`, a changed nonempty set is published on close. A
preset changes the period immediately and leaves the panel open.
`order={false}` keeps selection order. A value rejected by the owner
remains a draft until close. If `onOk` immediately accepts the new
array or closes via `open`, the picker reports the changed selection
and close request within that same confirmation. `showTime` adds
columns to a single calendar.

For multiple times, the columns show the first selected tag.
Selecting a time matching to the second removes the first such tag.
The tag's remove button removes all matches. With an empty set, OK
can accept `defaultOpenValue`. Root DatePicker passes
`{ source: 'time' }` in `onCalendarChange`. Generated
`Picker.TimePicker` accepts `multiple` and three events with arrays.
Its type is exported as `TimePickerMultipleProps`. For `mount` and
`render`, use `Picker.TimePicker<true>`.

`maxTagCount` accepts a number or `'responsive'`. `tagRender` accepts a
Snippet or a descriptor with `render(info)` for ordinary selected tags.
Both forms receive the formatted label, original date object, `disabled`,
`closable`, and `onClose`. A producer can return composed content or an
empty value. The picker renders the overflow count. Generated pickers
pass through the original adapter value. [React tag measurements](../../../tests/reference/ant-design-picker-tag-producer-reference.json)
`removeIcon` changes the remove button's contents. The field keeps
`id`, `name`, and its accessible name. ArrowDown moves focus into
the panel. FormData receives comma-separated value strings,
including hidden tags.

The measurements retain upstream cases. Package tests compare
values, action order, mode switching, and hydration.
[React browser measurements](../../../tests/browser/fixtures/ant-design-date-picker-multiple-browser.json.gz) · [SSR measurements](../../../tests/browser/fixtures/ant-design-date-picker-multiple-ssr.json.gz)

## Formatting and calendar modes

`picker` sets the field format and final selection type. `mode`
controls the open panel. `onPanelChange(viewDate, nextMode)` reports
the proposed date and mode. Keeping `mode` unchanged keeps the
panel at its current level. Intermediate selection updates the draft.
For `multiple`, it changes only the panel, and date selection
starts at the `picker` level.

`DatePickerMode` includes `date`, `week`, `month`, `quarter`, `year`,
`decade`, and `time`. Enable `showTime` for columns on the `time`
panel. `pickerValue` independently controls the panel's displayed
date. Removing `mode` returns the panel to `picker`. In 6.6.8, the
first selection after removing `mode` can jump to the decade panel.
[React measurements](../../../tests/browser/fixtures/ant-design-date-picker-panel-mode-browser.json.gz)

Previous and next arrows are disabled when their destination panel
lies entirely before `minDate` or after `maxDate`, respectively.
For `picker="week"`, the full week containing a bound is available,
including across month and year boundaries. An enabled arrow reports
the shifted panel date and leaves the selection intact. A supplied
`defaultPickerValue` opens its requested panel. Date cells still
respect selection bounds. [React measurements](../../../tests/reference/ant-design-picker-header-bounds-reference.json) · [Browser comparison](../../../tests/browser/picker/picker-header-bounds.spec.ts)

Without `mode`, choosing a decade, year, or month in the default DatePicker
advances the calendar and updates the draft. An outside click with
`needConfirm` discards the draft. Without confirmation it submits a valid
draft after requesting closure. Escape discards the draft and restores
keyboard focus to the editor.
[Calendar measurements](../../../tests/reference/ant-design-date-picker-calendar-descent-reference.json) · [Browser replay](../../../tests/browser/picker/picker-calendar-descent.spec.ts)

`format` accepts a string, an array of allowed formats, a display
callback, or an object `{ format: 'YYYY-MM-DD', type: 'mask' }`.
Without `type`, the object acts like a format string. A callback in the
first position makes the editor read-only, including with
`inputReadOnly={false}`. Date defaults to `YYYY-MM-DD` and
showTime to `YYYY-MM-DD HH:mm:ss`. An empty locale format uses the active
mode's default for display and manual input in DatePicker and RangePicker.
An explicit `format` takes precedence. Parsing is strict, so overflow and
invalid leap days are rejected. Invalid text preserves `value` and
reverts on blur. With `preserveInvalidOnBlur`, the editor keeps that text
and reports `aria-invalid="true"` for as long as it remains invalid.
`inputReadOnly` sets native readonly while keeping calendar and
clear. As in Ant Design, mask keys can change segments even when
readonly. `allowClear` defaults to `true`.

A read-only editor reports `aria-invalid="true"` for a date rejected by
the adapter or picker constraints, including when its formatter returns
an empty string. [Read-only validation measurements](../../../tests/reference/ant-design-picker-invalid-value-reference.json)

A changed, nonempty draft in a plain editor requests the panel before
the new value is parsed. Each input event uses its initiating format.
If opening changes the format, the draft callback and displayed value
use the current format. An editor removed during opening can still report
the draft through its last committed handler. When a mask produces a
valid draft, the calendar callback precedes the open request.
[Manual input measurements](../../../tests/reference/ant-design-picker-input-owner-observation.json)

A parsed date reaches `onCalendarChange` even when selection rules reject it.
Only an allowed value can reach `onChange`. When Enter rejects a parsed edit,
the single picker requests closure and restores the accepted date on close.
[Typed draft measurements](../../../tests/reference/ant-design-picker-typed-draft-reference.json)

The editor tries each string format in order and takes the first date the
adapter validates. The first format renders the calendar draft. The editor
keeps its typed spelling when that rendered text stays the same, including
edits to hidden time units. Updating the format refreshes any endpoint whose
draft renders differently, even when the accepted value displays as before.
[Multiple-format measurements](../../../tests/reference/ant-design-picker-format-draft-reference.json)

The input's intrinsic size reserves room for the first format, with a
minimum of 10 characters for calendar fields or 8 for time fields. Both
add two characters of room. A display callback is measured with the
adapter's current date. Both range fields use the same size, and the
application can still constrain their width with CSS.
[React measurements](../../../tests/reference/ant-design-picker-field-format-reference.json)

The mask supports `YYYY`, `MM`, `DD`, `HH`, `mm`, `ss`, and `SSS`
for date and datetime, RangePicker, TimePicker, and TimeRangePicker.
Arrows move selection or change the segment. Backspace and Delete
restore its template. Incomplete text stays in the field without
replacing the calendar date. With valid text, Enter applies the
stored Day.js object. Enter without edits preserves the hidden
time. Manual `SSS` input is independent of panel step rounding.
Changing format preserves the field, focus, and unconfirmed range
endpoints. For example,
`<DatePicker format={{ format: 'YYYY-MM-DD', type: 'mask' }} />`.
[Numeric mask reference and comparison limits](../../../tests/browser/fixtures/ant-design-date-picker-mask-source-notes.md)

`picker="month"` and `picker="year"` are supported on DatePicker
and RangePicker. Their default formats are `YYYY-MM` and `YYYY`.
Placeholders and formats come from their locale fields. Explicit
`format` and `placeholder` take precedence. After locale inheritance, an
empty or missing period label uses the date label. When the period's pair
of placeholders is missing, the range uses the date labels. An explicit
empty `placeholder` hides the hint.
[React placeholder measurements](../../../tests/reference/ant-design-picker-placeholder.json)

`showTime` is ignored in both modes.
`needConfirm` defaults to `false`, and explicit confirmation
calls `onOk` before `onChange`. Period selection preserves hidden
day and month with upstream Day.js clamping. For example, January
31 becomes February 29 in a leap year. A calendar cell gets
zero time. Presets keep the full timestamp and reference.
Changing `picker` updates format and open panel mode while keeping
the field, focus, and value.

```svelte
<script lang="ts">
  import { DatePicker, RangePicker } from '@woodger/antd';
</script>
<DatePicker picker="month" />
<DatePicker picker="quarter" />
<DatePicker picker="week" />
<RangePicker picker="year" />
```

Range shows adjacent years for month and adjacent decades for
year. Moving up leaves one panel. Disabled cells check the
start and end of the period. Bounds and validation account for
the selected period. Sorting still compares full timestamps.
With a disabled endpoint, it leaves endpoint order intact and
allows reversed hidden dates within the same period.

`locale.lang.monthBeforeYear` sets the button order in date and
week headings. The month button uses `monthFormat` or the locale's
short month names. `yearFormat` applies to the year and to both
ends of decade and century headings. Heading formats use the
calendar panel date, including the time supplied by
`showTime.defaultOpenValue`. Updating the header locale keeps the
open panel, editor focus and selection. [React measurements](../../../tests/reference/ant-design-picker-header-locale-reference.json) · [Browser comparison](../../../tests/browser/picker/picker-header-locale.spec.ts)

`picker="quarter"` uses `YYYY-[Q]Q` and four quarters in a row.
Locale supplies `fieldQuarterFormat`, `cellQuarterFormat`,
`quarterPlaceholder`, and `rangeQuarterPlaceholder`. Range shows
adjacent years. `showTime` is ignored and `needConfirm` defaults to
`false`. Selection preserves the hidden day with upstream
clamping, so January 31 gives April 30. `disabledDate` gets the
actual cell date with `type=quarter`, without extra checks at
the first or last day of the quarter. `minDate` and `maxDate`
allow a quarter that only partially fits the bounds. Presets
and sorting retain full timestamps. A disabled endpoint
allows reversed hidden dates within one quarter. Native cell
buttons support Tab and arrow keys.

`picker="week"` uses the upstream `gggg-wo` format and highlights
week rows. Range shows neighboring months. The panel locale
determines week start and number, including at year boundaries.
December 31, 2020 gives `2021-1st` for `en_US` and `2020-53rd`
for `en_GB`. For `en_GB`, load `dayjs/locale/en-gb.js`. The global
Day.js locale can stay as set. Ordinal week input keeps the
adapter algorithm, which selects January 1 plus a whole
number of weeks and keeps that January 1 weekday. Clicking a
day preserves its weekday. Clicking the week number selects
the actual start of the row. `showWeek` defaults on for week
and off for date. Explicit `false` removes the number column.
For ordinary date mode, numbers are checked with `type=week`
and days with `type=date`. Week prefixes and days check their
actual candidates individually. Min and max allow a partial
boundary week. Sorting preserves full timestamps, and a
disabled endpoint allows reversed dates within one locale
week. `showTime` is ignored and `needConfirm` defaults to `false`.

For displayed date, week, and quarter fields, `disabledDate`
receives the original model or calendar Day.js object with
hidden time and identity. After an actual edit, it checks the
stored candidate without parsing the string again. In these
modes, Range field validation passes only `type`. On submitting
a full range, it validates the start without `from` and the end
with the actual start. Panel validation retains its own `from`.
The `mode` array in date-mode `onPickerValueChange` retains its
reference until the mode changes.

`showTime=true` or an object adds time columns. Visibility
flags, steps, `use12Hours`, `hideDisabledOptions`, `disabledTime`,
and `changeOnScroll` can go on the field or in `showTime`. Nested
settings take precedence. `showTime.format` sets the panel format.
`changeOnScroll` selects the nearest available cell 300 ms after
manual scroll. Automatic alignment leaves the editor and draft unchanged
for both single and range fields. [Alignment measurements](../../../tests/reference/ant-design-clock-alignment-observation.json)
Closing cancels a pending scroll selection as
the panel starts to leave. `needConfirm` defaults on for datetime and off
for date. Selection changes the draft and calls
`onCalendarChange`. OK reports the draft via `onOk` before
`onChange` and closing. RangePicker calls `onOk` for each endpoint.
`onChange` publishes the changed range once all available endpoints
are confirmed. Calendar OK requires a valid date in the active
field even with `allowEmpty`. Enter in a single date field or in
a range field commits valid text without `onOk`. Escape and
outside click discard an unconfirmed draft. In a single field,
Today and Now submit through the preset path without `onOk`.
The action retains its `onChange` and format if `onCalendarChange`
updates the owner. Validation uses the latest available restrictions.
A declined controlled value can stay visible as the calendar draft.
[Today and Now callback measurements](../../../tests/reference/ant-design-picker-current-time-owner-reference.json)

In single selection, `onOk` can synchronously replace the owner's callbacks
or remove the field. A mounted picker uses the current callbacks for the
remaining events. A removed picker completes the confirmation through the
callbacks retained by the action.
[Confirmation callback measurements](../../../tests/reference/ant-design-picker-confirmation-owner-observation.json)

Selecting a built-in date cell retains the initiating `onPickerValueChange`
handler for the `panel` event. If `onCalendarChange` synchronously replaces
handlers and keeps the field mounted, any `reset` uses the current
`pickerValue` and handler before submission. Setting `pickerValue` to the
selected date suppresses that reset. A date that submits immediately still
reports the committed value and close request before its panel event.
[Direct choice callback measurements](../../../tests/reference/ant-design-picker-panel-selection-owner-observation.json)

With empty datetime, `defaultOpenValue` on the field or in
`showTime` sets time. RangePicker takes a pair, one per endpoint.
Without a pair, empty endpoints use zero time. The date remains
the current panel date. Hovering over a date or time gives the
same preview result. The original `defaultPickerValue` and
the panel date passed on reset retain their full time and
identity.

Selecting a calendar cell or time option calls
`onCalendarChange` first, then reports a changed panel date
via `onPickerValueChange` with `source: 'panel'`. Comparison uses
year, month, and day, and all time units for datetime. Week
compares the year of the locale week start and its number.
Month compares year and month, quarter year and quarter, and
year the year. Calendar and change events retain the full
value. Reopening reports open first and then any actual panel
reset. A rejected controlled open leaves the panel as it was.
Escape in a DatePicker field reports cancellation of a
changed draft before closing, preserving public `null` and
empty string values and `info` with `{source}`. TimePicker and
TimeRangePicker keep their own event handling.

`presets` accepts ready Day.js objects or zero-argument functions.
Labels can use text, numbers, Snippets, or nested read-only arrays
of renderable content. The value function runs separately on hover
and selection without a `this` binding.
[Structured preset tests](../../../tests/browser/picker/picker-preset-label.spec.ts)
`previewValue='hover'` temporarily displays the date under the
pointer without changing the selected `value`. `false` disables
preview while still evaluating lazy presets. Turning off an
active preview keeps its text until the popup closes.

Choosing a valid preset immediately applies its full Day.js
value and closes the popup, including with `showTime` or
`needConfirm`. `onOk` is skipped and time is independent of panel
step rounding. An invalid preset changes the calendar draft
and calls `onCalendarChange` before checking constraints. It
keeps the previous `value` and the popup open. Focus moves to
the panel container. Escape from the panel preserves this
draft. Escape from the input restores the committed value.
If the controlled owner rejects a valid preset, `value`
stays the same while calendar and text retain the submitted
date until reset.

An adapter-invalid value still goes through the configured formatter for
the field and `onCalendarChange`. With no explicit panel date, the visible
calendar keeps a valid view so the next selection can replace the draft.
In Ant Design 6.6.8, the invalid draft can make every cell invalid.
[Invalid value measurements](../../../tests/reference/ant-design-picker-invalid-value-reference.json)

If `onCalendarChange` synchronously replaces the owner's props, the preset
keeps its selection, `onChange` handler, and callback format. Validation
uses the latest date and time restrictions. If the owner removes the picker,
submission uses the last available restrictions. A successful single or range
preset requests close through the latest open handler. Multiple selection
keeps the panel open.
[Preset callback measurements](../../../tests/reference/ant-design-picker-preset-owner-reference.json)

### Cell rendering

`cellRender` accepts a Snippet or `{ render(current, info) }`
to replace calendar or time cell content. Calendar `current`
is a Day.js object or a date from the generated picker's adapter. Time uses a
number or `am` or `pm`. `info` contains the effective
`prefixCls`, completed `locale`, `today`, and `originNode`.
Time also gives `subType`, including `millisecond`. RangePicker
`range` names the active field (`start` or `end`) and is
shared by both calendars. The calendar's `current` gets time
from `showTime.defaultOpenValue` or zero. Selected time is
stored separately. `today` and `locale` follow upstream panel
ownership. Calendar and time share the locale, while two
range calendars have separate locales. The default cell
uses `locale.cellDateFormat`, `monthFormat`, and
`cellYearFormat`. `info.locale` fallbacks use the original
`showTime` flags independently of visible column format.
Only setting `showTime.format='HH:mm'` retains
`fieldTimeFormat='HH:mm:ss'`.

`originNode` is a Snippet of the complete native default
button. Render it in a Snippet or include it in the producer's
result to retain selection and keyboard navigation. A producer
can return text, numbers, Snippets, or nested arrays. An empty
result leaves the cell content empty. The number `0` renders
as text. A full replacement owns its focusable elements.
Mouse selection remains on the outer
cell and honors disabled state. A custom control can stop
click propagation to avoid selecting the date.
[React cell measurements](../../../tests/reference/ant-design-picker-cell-producer-reference.json)

### Panel and footer renderers

`panelRender` accepts a Snippet or `{ render(origin) }`.
Both forms receive the complete layout Snippet for presets,
calendar or time, and footer. Render the origin in a Snippet
or include it in the producer's result to retain the layout.
Replacing the origin skips its cells and footer. The library
owns the outer popup, panel container, and range arrow.

`renderExtraFooter` accepts a Snippet or `{ render(mode) }`
and receives the current panel mode
(`date`, `month`, `year`, or `decade`, including `date`
with `showTime`). An empty Snippet keeps the extra footer,
and a Snippet can omit the mode argument. Both producers
can return text, numbers, Snippets, and nested arrays.
A footer result of `0` renders as text. `false`, `null`,
`undefined`, and the empty string omit the extra footer.
`true` and arrays keep the footer container, even when they
render no text. Today or Now appears in date mode. With
`needConfirm`, OK is available in other modes as well.

The visited popup retains its layout inputs and renderer
identities while closed. An existing renderer can still
react to state it reads from the owner. Reopening uses the
latest renderer and mode. Unchanged inputs and reactive
reads reuse the derived result. An initially open Svelte picker
renders the layout during SSR for hydration.
[React panel and footer measurements](../../../tests/reference/ant-design-picker-panel-producer-reference.json)

Focusable controls authored in `panelRender`, `renderExtraFooter`, and
`cellRender` receive native pointer focus. Labels can transfer focus to
their associated fields. Focus can move between these controls and the
editor while the popup is open. The original calendar and clock controls
keep the editor focused during pointer navigation. Removing a focused
authored control leaves the popup open when focus falls back to the document.
[React measurements](../../../tests/reference/ant-design-picker-authored-focus-reference.json)

```svelte
<script lang="ts">
  import { DatePicker } from '@woodger/antd';
</script>

<DatePicker>
  {#snippet cellRender(current, info)}
    <span class="custom-date-cell">{@render info.originNode()}</span>
  {/snippet}

  {#snippet panelRender(content)}
    <section>{@render content()}</section>
  {/snippet}

  {#snippet renderExtraFooter(mode)}
    <small>Mode: {mode}</small>
  {/snippet}
</DatePicker>
```

Render hook tests compare arguments for four panel modes and
all 47 fields of `en_US` with unmodified React behavior. The
manifest contains two independent CSR runs, each with four
owners, 122 actions, and 126 states, plus eight closed SSR
serializations per run. Complete source parts are kept in gzip.
These comparisons record the native input focus hooks and the
lifecycle of Svelte snippets. [Render hook tests](../../../tests/browser/picker/date-picker-render-hooks.spec.ts) ·
[React reference](../../../tests/browser/fixtures/ant-design-date-picker-render-hooks-facts.json) · [Upstream manifest](../../../tests/browser/fixtures/ant-design-date-picker-render-hooks-source-manifest.json)

Preset and transition captures contain 19 profiles, 181 actions,
200 states, 42 closes, and both closed SSR serializations of
each profile. The complete raw parts are retained without
transformation. These comparisons use the native `HTMLInput` focus and
blur handlers and the third `onCalendarChange` argument `{source}`. The
composite focus callbacks are checked in the [focus tests](../../../tests/browser/picker/picker-focus.spec.ts).
Both pickers keep the visited popup mounted and hidden between openings.
In 13 transition profiles, the initial unfocused
caret at the end of the text has direction `none` in Svelte
and `forward` in React. After interaction, direction is compared
strictly. [Upstream preset captures](../../../tests/browser/fixtures/ant-design-date-picker-presets-source-manifest.json) ·
[Transition captures](../../../tests/browser/fixtures/ant-design-date-picker-preset-transitions-source-manifest.json)

Datetime column scroll persists between openings when values,
time template, and rows stay the same. A close in the same
task as a scroll captures its final position before the browser
delivers the scroll event. Reopening during leave uses the same
position. [Scroll and close measurements](../../../tests/reference/ant-design-picker-close-scroll-observation.json)

Changing the actual popup container creates new columns. A different function
returning the same container keeps them. On datetime reset,
`onPickerValueChange` accounts for time and milliseconds.
Date-only compares calendar dates. If selected time is off
the step grid, changing constraints while closed preserves
manual column scrolling. The time template and container and
off-step cases use independent React measurements. The
off-step fixture retains observations from both runs and
points to the revision with the complete archive. Browser
tests compare states, arguments, CSS, and geometry. SSR
checks closed inputs and the absence of browser APIs.
[Time template and container](../../../tests/browser/picker/date-picker-time-scroll.spec.ts) · [Off-step value](../../../tests/browser/picker/date-picker-offgrid-scroll.spec.ts)
· [Browser tests](../../../tests/browser/picker/date-picker-presets.spec.ts) · [SSR tests](../../../tests/package/picker/date-picker-presets.ssr.test.ts)

The same scroll behavior applies to datetime ranges. Each column keeps its
manual offset when its inputs stay the same. A new selected row or changed
options realign that column when a matching row exists. Reopening restores
the position without selecting a value.
[Reopen measurements](../../../tests/reference/ant-design-picker-reopen-scroll-reference.json)

DatePicker, RangePicker, TimePicker, and TimeRangePicker
confirmation buttons use the shared Button with `size=small`
and `type=primary` as in upstream PickerButton. They inherit
`ConfigProvider.button`, `components.Button`, and Wave. The
locale string preserves Button's `autoInsertSpace` and semantic
props. Native `disabled`, `type=button`, confirmation order,
Day.js precision, and focus restoration are preserved.
The fixture is `?fixture=picker-button`. [Picker button tests](../../../tests/browser/picker/picker-button.spec.ts)

Precision follows rc-picker. Panel selection aligns every time
unit, including hidden units. `millisecondStep` defaults to 100.
Alignment picks the nearest allowed value at or below the
current one, or the first allowed value. `showTime.format`
sets the time panel format. Input format comes from
`DatePicker.format` or `locale.lang.fieldDateTimeFormat` as
upstream. Columns resolve from `showTime.format`, then the
first `format` entry if a string, then the locale datetime
format. Explicit `showHour`, `showMinute`, `showSecond`, and
`showMillisecond` take precedence. `use12Hours` is inferred
from the format when omitted. A date-only input format keeps
ordinary hours, minutes, and seconds. Set
`showTime={{millisecondStep:1}}` for a one-millisecond step.
Manual input with `SSS` uses strict parsing without panel
rounding. The adapter leaves timezone policy to the owner.
Calendar operations preserve the input Day.js mode. The parser
uses `dayjs(text,format)`, and `getNow` respects a timezone
plugin loaded by the consumer as upstream. The library does
not enable UTC or timezone plugins automatically.

Bracketed format text does not enable time units. In Ant
Design 6.6.8, `YYYY-MM-DD [Hours]` incorrectly leaves only
hours and seconds. Svelte retains its normal hours, minutes,
and seconds fallback. The measurements retain the raw
case and browser tests check the difference.
[Datetime configuration measurements](../../../tests/browser/fixtures/ant-design-datetime-config-reference.json) ·
[Browser suite](../../../tests/browser/picker/datetime-config.spec.ts)

`minDate`, `maxDate`, and `disabledDate` restrict the calendar.
`disabledTime` returns disabled hours, minutes, seconds, and
milliseconds. Size, status, variant, disabled, Compact, RTL,
theme, `locale.lang`, and `ConfigProvider.locale.datePicker`
inherit their existing contexts. Upstream Russian and English
strings are built in. The input uses native `name`, `id`, and
`required`. FormData holds the displayed text, without a
hidden ISO copy. FormItem context provides ID, name, status,
and disabled. The Form model stores immutable Day.js objects
directly, for example `value={form.values.when}` and
`onChange={next => form.setFieldValue('when', next)}`.
`onFinish` gets the Day.js object and `resetFields` restores the
initial value. The consumer handles wire-format conversion,
as upstream.

DatePicker and RangePicker, including generated pickers, accept `error`,
`warning`, `success`, `validating`, and `''` in `status`. Omission and `''`
inherit the FormItem status. [Form status and feedback](../forms.md#status-and-feedback-icons)

Enter opens or commits valid input. ArrowDown moves focus
to the calendar. Arrows, PageUp, PageDown, Home, and End
navigate the grid. Escape closes and restores focus. Time
uses native buttons and arrows between column entries. The
surface uses the existing native popover lifecycle, including
Compact isolation, outside closing, and dialog top layer.

### Popup container

DatePicker, RangePicker, TimePicker, and TimeRangePicker
support local `getPopupContainer` with fallback to
`ConfigProvider.getPopupContainer`. `undefined` inherits the
provider. The getter receives the `div.ant-picker` root and
returns an `HTMLElement` or `ShadowRoot`. With `defaultOpen`, a
zero-argument function is called with `undefined` first, then
with the root. A function declaring a parameter waits for
the DOM ref, as in rc-trigger. A host mounted with opening can appear
before or after the picker in the template. The panel reaches the resolved
host before `{@attach}` in its content runs. SSR skips the getter. On
hydration the panel and its footer keep their server nodes during the move.
Native placement applies when no getter is selected.

If the getter returns `document.body` while a later `bind:this` supplies its
host, the panel mounts in `body` first. When the reference is assigned, the
host change mounts a new panel in the bound container.

While open, a change to the rendered panel runs the getter again. This
includes calendar navigation, a mode or range endpoint change, and time
draft edits. A host mounted in a panel callback is available to that lookup.
A different host mounts a new panel. The selector stays mounted and a
focused editor retains focus. The same host keeps the panel and its
authored content. [React measurements](../../../tests/reference/ant-design-picker-panel-container-observation.json)

When Escape, an outside press, or OK requests closing and the owner keeps
`open` true, the picker resolves the host again after the owner callback.
Each request runs the lookup, even without a callback, and can see a host
mounted in the same update. The same host keeps the panel and its footer
draft. A new host mounts a fresh panel while retaining the editor and its
value. Escape leaves focus on the editor. Native OK retains an already focused
editor while the panel stays open. [Dismissal comparison](../../../tests/reference/ant-design-picker-dismiss-host-observation.json)

When the picker closes and its resolved host changes, the old panel unmounts.
The next accepted opening mounts the panel and footer in the new host.
The footer's attachment cleanup still sees the previous host. Closing in
the same host keeps the panel and its footer draft through the leave animation.
[Closing comparison](../../../tests/reference/ant-design-picker-leave-host-observation.json)

After leave, focusing an editor or declining an open request resolves the
container again for a previously opened picker. The same host keeps the hidden
panel and its footer draft. A different host releases the hidden panel. The
next accepted opening mounts a fresh footer in the current host and keeps the
same editors and values. Replacing the getter with one that resolves to a
different host or removing the custom container also releases the closed panel.
A picker that has never opened resolves its first host on accepted opening.
[Reopening comparison](../../../tests/reference/ant-design-picker-reopen-host-observation.json)

### Editor and confirmation button

`components.input` accepts `'input'`, `'textarea'`, or a Svelte
Snippet. The built-in `'textarea'` fits the field width and
uses the picker's colors, font, and size. A custom editor's
Snippet owns its styling. It receives field `attributes` and
`register` for the DOM element. Spread the attributes on
the field and register it with `{@attach register}`. For
`textarea`, pass `value` separately so Svelte writes the
initial value into the text node during SSR. `multiple` retains
the default readonly field as in Ant Design React.

```svelte
<script lang="ts">
  import { DatePicker, type DatePickerEditorContext } from '@woodger/antd';
</script>

{#snippet editor({ attributes, register }: DatePickerEditorContext)}
  <input {...attributes} {@attach register} />
{/snippet}

<DatePicker components={{ input: editor }} />
```

`components.button` replaces OK in a confirmation panel.
Pass `'button'` for a native button or a Snippet receiving
`DatePickerButtonContext`. The context exposes `attributes`
with `type="button"`, `disabled`, and `onclick`.
`children` contains the localized label.

In Ant Design React 6.6.8, Enter inserts a newline in the
`textarea` and can reopen the DatePicker calendar or alter
the second RangePicker endpoint's text. In Svelte, Enter
commits the input without a newline.
[React browser measurements](../../../tests/browser/fixtures/ant-design-picker-components-editors.json.gz)

### Custom panels

`components` accepts Snippets for `date`, `week`, `month`,
`quarter`, `year`, `decade`, `time`, and `datetime`.
`datetime` replaces the calendar and time columns together.
The default panel is used for an omitted slot.
`panelRender` still wraps the whole layout with panel,
presets, and footer.

`DatePickerPanelContext` contains the view date `pickerValue`,
draft `value` and `values`, locale, Day.js `generateConfig`
adapter, constraints, and time settings. `disabledDate`
accounts for `minDate` and `maxDate`. `onSelect` accepts a
Day.js object and passes it to standard selection and
confirmation. `onPickerValueChange` reports navigation and
`onModeChange` requests a mode. For controlled `mode` and
`pickerValue`, the owner accepts or rejects updates.
The `datetime` key maps to public mode `date`.

```svelte
<script lang="ts">
  import { DatePicker, type DatePickerPanelContext } from '@woodger/antd';
</script>

{#snippet month(context: DatePickerPanelContext)}
  {@const date = context.pickerValue.startOf('month')}
  <button type="button" onclick={() => context.onPickerValueChange(date.add(1, 'month'))}>
    Next month
  </button>
  <button type="button" disabled={context.disabledDate(date, { type: 'month' })}
    onclick={() => context.onSelect(date)}>
    Select {date.format('YYYY-MM')}
  </button>
{/snippet}

<DatePicker picker="month" components={{ month }} />
```

The replacement owns accessible markup and `onHover` calls
for previews. The context exposes `cellRender` as a Snippet,
including when the owner supplies a producer. It renders the
passed `originNode` when the owner supplied no renderer.
`prevIcon`, `nextIcon`, `superPrevIcon`, and `superNextIcon`
accept text or Snippets and apply to the default header
as well. Focus stays inside the popup if a focused button
disappears on a slot change.

In single selection, a replacement date or month panel retains the
`onPickerValueChange` handler from the start of `onSelect`. If advancing the
calendar also requests a new mode, `onPanelChange` uses the last mounted
handler. Removing the field during the final automatic selection still
reports the value and close request before the panel date.
[Replacement panel measurements](../../../tests/reference/ant-design-picker-replacement-owner-reference.json)

A replacement panel that changes its view date reports
`onPickerValueChange` before `onPanelChange`. The mode callback uses the
current handler while the field is mounted and the last mounted handler
if the date request removed the field.

### Semantic styling and provider settings

DatePicker and RangePicker accept `prefix`, `classNames`, and
`styles`. `prefix` renders text, numbers, snippets, or nested readonly
arrays before the editor. `classNames` and `styles` support `root`,
`prefix`, `input`, `suffix`, and `popup` roles `root`, `header`,
`body`, `content`, `item`, `footer`, and `container`. A string
`popup` applies to `popup.root`. `style` and `styles` accept CSS
text and CSS objects. Control CSS objects merge by property,
and an empty property value clears the inherited declaration.
A local CSS object replaces its popup slot. The other slots
continue to inherit their styles.
Both props accept a slot object or a function
`({ props }) => slots`. The function sees local field props
with resolved `size` and `disabled` and can return `undefined`.
In datetime, `header`, `content`, and `item` style both calendar
and time columns, and `body` styles the calendar. Week numbers
are outside the `item` slot.

`ConfigProvider.datePicker` supplies shared `classNames`,
`styles`, `suffixIcon`, and `allowClear` for both fields and
`class`, `style`, and `variant` for single DatePicker.
RangePicker takes plain `class`, `style`, `variant`, and
`separator` from `ConfigProvider.rangePicker`. Classes combine.
The root applies provider `styles.root` and `style`, then
local `styles.root` and `style`. A nested provider inherits an
omitted setting. An explicit object, including `{}`, replaces
the parent setting in full.
[Measured CSS object styles](../../../tests/browser/picker/picker-style.spec.ts)

`allowClear` accepts a boolean or `{ clearIcon }`. The icon accepts the
same content as `prefix`. The local
value overrides the provider. When enabled, a local icon
takes precedence and an omitted icon inherits. Clearing is
enabled by default. The button retains an accessible name
from the locale.

DatePicker and RangePicker support `suffixIcon`. The local prop
overrides `ConfigProvider.datePicker.suffixIcon`. `true` or
`undefined` shows the calendar and Form feedback.
`null`, `false`, and the empty string hide the entire suffix.
Text, a number including 0, a snippet, or a nested readonly array replaces
the generated suffix and feedback. TimePicker and TimeRangePicker
follow the same rules with a clock and
`ConfigProvider.timePicker`. RangePicker uses shared
`datePicker` configuration for the icon and `rangePicker`
for existing `class`, `style`, `variant`, and `separator`.
Suffix updates preserve the field and focus.

`prevIcon`, `nextIcon`, `superPrevIcon`, and `superNextIcon` customize
the calendar navigation buttons. These icons and `removeIcon` for multiple
selections accept the same content as `prefix`.
[React comparison and hydration](../../../tests/browser/input/input-affix-content.spec.ts)

`ConfigProvider.iconPrefixCls` sets the namespace for the default calendar,
clear, range separator, and multiple selection remove icons. The separator
mirrors in RTL. A live prefix change preserves the focused editor, its text,
and its selection. [Icon measurements](../../../tests/reference/ant-design-picker-icon-prefix.json)

Semantic style updates preserve the field and open panel DOM,
focus, selection, and draft. Slot precedence is compared with
React 6.6.8. [Browser tests](../../../tests/browser/picker/date-picker-provider.spec.ts) · [SSR tests](../../../tests/package/picker/date-picker-provider.ssr.test.ts)

The upstream gap to the field is 4px. At unit scale,
coordinates are floored as in rc-trigger. The popup's minimum
width matches the selector. Placement defaults to
`bottomLeft` in LTR and `bottomRight` in RTL, with explicit
values taking precedence. A new getter returning the same
container preserves panel DOM, custom state, focus, selection,
and field draft. Changing the container recreates the panel
as with the upstream portal. Consumers supply ShadowRoot
styles. The getter leaves Day.js mode, UTC, precision,
FormData, and endpoint confirmation order intact.

The fixture `?fixture=picker-container` contains tests and 54
official UMD references. [Container tests and references](../../../tests/browser/picker/picker-container.spec.ts)

In a custom portal, the minimum width follows the selector
in the portal's CSS units. The panel uses the containing block for
percentage sizes and follows ancestor zoom, transforms, and clipping.
Range panels include the arrow padding and position the arrow and
narrow inner panel relative to the active field. A live transform change
keeps the panel, focused editor, draft, and selection.
The reference measures range offsets again after a content resize.
Ant Design can hold offsets from the first measurement while its
trigger stretch settles. The Svelte panel follows the current box.
[Portal measurements](../../../tests/reference/ant-design-picker-portal-reference.json)

All four single and range date and time controls use
`ConfigProvider.theme.components.DatePicker` for component
tokens, as in Ant Design. Input, calendar, time columns,
presets, and popup use a shared theme. The confirmation
Button retains independent `components.Button` tokens. It
supports aliases, component algorithms, dark and compact,
nested providers, `inherit:false`, and a custom `cssVar`
prefix. Local `style` and existing semantic styles keep
precedence.

Token updates preserve field and open panel DOM, draft,
focus, selection, and the Day.js value. A time cell height
change preserves existing scroll in pixels as upstream.
Reopening aligns the selected time again. The datetime header
shows selected time in the panel format. An empty value leaves
the fallback date's time unhighlighted.
`?fixture=picker-theme` covers the checks and 15 UMD themes.
[Theme tests and references](../../../tests/browser/picker/picker-theme.spec.ts)

All four single and range date and time controls accept
`prefixCls`. The local owner overrides
`ConfigProvider.prefixCls` for the field, calendar, time
columns, and popup. The confirmation Button keeps the shared
namespace, internal affix color follows the shared prefix,
and component tokens and the theme marker remain canonical.
Time `cellRender` receives the resolved prefix. Generated
IDs retain the existing native format.

Prefix changes preserve open popup, DOM, refs, IDs, draft,
caret, focus, and pending datetime. DatePicker and RangePicker
synchronize text on a new `value` or a change in its display.
Context updates without these changes preserve the draft.
Actual `format` changes still update the field. UTC, precision,
endpoint confirmation, forms, and callback order are preserved.
`?fixture=picker-prefix` compares 33 variants in normal, nested,
and reset scopes, live drafts for all four controls, default
styling, and custom container cleanup.
[Official UMD comparison](../../../tests/browser/picker/picker-prefix.spec.ts)

Prefix stylesheet defaults have zero specificity. The
canonical native styling still sets background, focus shadow,
and size without an upstream theme. The comparison uses
`ant` with light/blue, dark/green, and compact/purple.
Internal Snippets, head, and popup boundaries add no text
beside controls. SSR also checks `defaultOpen`, and browser
tests check the shared prefix update.
[Default styling comparison](../../../tests/browser/config-provider/prefix-default-styling.spec.ts)

The registry tracks remaining events and upstream popup
lifecycle. [Porting registry](../ant-design-porting/status.md)

### Panel placement

Single and range date and time panel layers use the
shared popup rules. [Popup layer rules](../theme-context.md#layering-nested-panels)

DatePicker, RangePicker, TimePicker, and TimeRangePicker
accept `popupAlign` and `builtinPlacements`. The same
settings apply to the `generatePicker` factory.
`builtinPlacements` replaces the entire built-in map.
`popupAlign` overlays the `placement` entry and replaces
supplied fields, including `overflow`. If the combined
settings omit `points`, the panel's center is anchored
to the field center.

`points` sets a pair of panel and field points. For example,
`['tl', 'bl']` connects the panel's top left to the field's
bottom left. Numeric offsets are in pixels. Percentage
`offset` is relative to the panel size. `targetOffset`
is subtracted from the field's position and uses the field
size. `overflow` governs flipping and shifting, and
`htmlRegion` sets the area to check. With default settings,
the panel also shifts inside the viewport when its size allows.
The panel paints in the browser's top layer and uses its
portal container's clipping bounds.

The default panel takes its coordinate plane from `body`. CSS zoom
on a local ancestor changes the field's painted bounds. The panel
uses the body's scale and transform, or those of the explicit portal
container. A live scale change preserves the panel node, focus, and
text selection in authored content.
[React measurements](../../../tests/reference/ant-design-picker-document-plane-reference.json) ·
[Browser tests](../../../tests/browser/picker/picker-document-plane.spec.ts)

When a panel is taller than the viewport, the default portal or a container
of `body` or `documentElement` uses document positioning. The page can scroll
to its lower controls by wheel or keyboard focus, even on a scaled page
that fits entirely before opening. The extra scroll range lasts until the
panel closes.
With vertical adjustment enabled, a placement above the start of the document
is shifted into the document. Ant Design 6.6.8 can flip the panel above that
boundary at the bottom of a short page, clipping the upper controls.
[React measurements](../../../tests/reference/ant-design-picker-document-scroll-reference.json) ·
[Browser tests](../../../tests/browser/picker/picker-document-scroll.spec.ts)

If the map has an entry for current `placement`, new offsets
apply on the next measurement, for example after field
resize or scroll. Without an entry, updating `popupAlign`
triggers measurement immediately. The placement class uses
the last measured point pair and current map. Replacing the
map can update the class before positions recalculate.
The tests compare 34 scenarios against Ant Design 6.6.8.
[Tests](../../../tests/browser/picker/picker-alignment.spec.ts)

### Popup motion

DatePicker, RangePicker, TimePicker, and TimeRangePicker accept
`transitionName`, including controls returned by `generatePicker`.
The default uses the shared `ConfigProvider.prefixCls`, so the standard
name is `ant-slide-up`. The built-in animation follows the resolved
placement inside the portal's CSS plane. Custom opacity animations and
transitions retain that plane when the phase styles can be measured and leave
the panel's geometry intact. The panel uses viewport positioning for geometric
effects and for custom styles whose effect cannot be determined in the portal.
This preserves authored transforms, including animations on `:popover-open`.
An explicit `undefined` or empty string turns off the named transition.
`ConfigProvider.theme.token.motion` set to `false` skips the active
animation after preparing the panel.

The range panels use their remeasured offsets throughout these effects.
The Ant Design 6.6.8 motion captures record a position change after appearance
for the rotated and RTL range panels. The separate portal measurements show
the range offsets after layout.
[React motion measurements](../../../tests/reference/ant-design-picker-portal-motion-reference.json) ·
[React portal measurements](../../../tests/reference/ant-design-picker-portal-reference.json) ·
[Browser tests](../../../tests/browser/picker/picker-portal-motion.spec.ts)

The panel handles `appear`, `enter`, and `leave`. A closed picker mounts its
panel on the first opening. Closing makes the panel inert. After leave, it
stays mounted with the picker's `*-dropdown-hidden` class and releases
positioning resources. Built-in calendars and time columns keep the displayed
period, mode, and selection during leave and while hidden. Reopening reuses
the panel and preserves footer input text and selection while the portal
target stays the same. Owner value updates reach the editor immediately.
[Closing view measurements](../../../tests/reference/ant-design-picker-leave-view-reference.json) ·
[Popup retention measurements](../../../tests/reference/ant-design-picker-popup-retention-reference.json)

An inline panel inside an HTML form moves outside that form after leave.
Footer controls that inherit their form owner stay out of submission and
native validation until reopening returns the panel to its original position.

When the owner sets `open={false}` after a datetime panel selection,
`needConfirm` restores the accepted value and reports the draft reset.
With `needConfirm={false}`, closing publishes the selection through
`onChange`. The panel shows its final draft until leave completes.

An initially open picker renders its hidden panel shell on the server.
The client makes it visible after hydration. The tests check the panel
and editor DOM identities, caret, callback order, and placement during
motion. [Browser comparison](../../../tests/browser/picker/picker-popup-motion.spec.ts) · [Strict hydration](../../../tests/browser/picker/picker-popup-motion-hydration.spec.ts) · [Package SSR](../../../tests/package/picker/picker-popup-motion.ssr.test.ts)

#### Retained panel content

While closed, all four pickers retain the confirmation state, replacement
panel values and locale, rendered time restrictions, and the inner container's
semantic class and style. A range also retains the layout for the displayed
picker mode and direction. Those inputs refresh when the panel reopens.

The popup and panel prefix, popup root and footer styles, calendar cell
styles, and confirmation button snippet and label follow the current context.
A new `disabledDate` applies immediately to built-in calendar cells and the
calendar's Today or Now action. Mounted Svelte snippets keep their own
reactive dependencies.

On reopen, Svelte revalidates the selection against the latest rules.
Ant Design 6.6.8 can retain an enabled OK button when the same selection
has since become unavailable.
[React measurements](../../../tests/reference/ant-design-picker-retained-render-reference.json) ·
[Browser comparison](../../../tests/browser/picker/picker-retained-render.spec.ts)
