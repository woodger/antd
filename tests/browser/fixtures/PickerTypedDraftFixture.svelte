<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { ConfigProvider, DatePicker, RangePicker, enUS, type RangePickerValue } from '@woodger/antd';
  import { pickerTypedDraftProfiles } from '../picker/picker-typed-draft-driver';

  const name = new URLSearchParams(location.search).get('profile');
  const profile = pickerTypedDraftProfiles.find(item => item.id === name) ?? pickerTypedDraftProfiles[0];
  const start = dayjs('2024-01-31T16:37:59.456');
  const end = dayjs('2024-11-20T09:12:34.567');
  const endpoints: [Dayjs, Dayjs] = [start, end];
  const events = $state<unknown[][]>([]);

  /** Allows the supplied objects while rejecting the new date produced by parsing their text. */
  function disabledDate(date: Dayjs) {
    return date !== start && (profile.editor === 'single' || date !== end);
  }

  /** Exposes precision and identity even if the date has the same display text. */
  function recordDate(date: Dayjs | null) {
    return date && {
      text: date.format('YYYY-MM-DD HH:mm:ss.SSS'),
      originalStart: date === start,
      originalEnd: date === end
    };
  }

  /** Gives scalar and range events the same date projection. */
  function recordValue(value: Dayjs | RangePickerValue | null) {
    return Array.isArray(value) ? value.map(recordDate) : recordDate(value);
  }

  /** Records the draft and rollback before any final change. */
  function calendarChange(
    value: Dayjs | RangePickerValue | null,
    text: string | string[],
    info: object
  ) {
    events.push(['calendar', recordValue(value), text, info]);
  }

  /** Records any attempted submission of the range or scalar date. */
  function change(value: Dayjs | RangePickerValue | null, text: string | string[] | null) {
    events.push(['change', recordValue(value), text]);
  }

  /** Records opening and closing without controlling the panel. */
  function openChange(open: boolean) {
    events.push(['open', open]);
  }

  const shared = {
    picker: profile.picker, needConfirm: profile.confirm, disabledDate,
    onCalendarChange: calendarChange, onChange: change, onOpenChange: openChange
  };
</script>

<section id="picker-typed-draft-fixture">
  <ConfigProvider locale={enUS} theme={{ token: { motion: false } }}>
    <div id="typed-draft-host">
      {#if profile.editor === 'single'}
        <DatePicker {...shared} id="typed-draft-start" value={start} defaultPickerValue={start} />
      {:else}
        <RangePicker {...shared} id={{ start: 'typed-draft-start', end: 'typed-draft-end' }}
          value={endpoints} defaultPickerValue={endpoints} />
      {/if}
    </div>
    <button type="button" id="typed-draft-outside"
      style:position="fixed"
      style:top="12px"
      style:right="12px">Outside picker</button>
  </ConfigProvider>
  <output id="typed-draft-events" hidden>{JSON.stringify(events)}</output>
</section>
