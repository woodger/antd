<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import {
    ConfigProvider, DatePicker, TimePicker, TimeRangePicker, enUS,
    type DatePickerMultipleProps, type DatePickerProps
  } from '@woodger/antd';
  import {
    pickerValueOwnershipDates as dates, pickerValueOwnershipFormats, pickerValueOwnershipProfiles
  } from '../picker/picker-value-ownership-driver';

  const query = new URLSearchParams(location.search);
  const profile = pickerValueOwnershipProfiles.find(entry => entry.id === query.get('profile'));
  if (!profile) {
    throw new Error('Unknown picker value ownership profile');
  }

  const defaults = datePair(dates.default);
  const controlled = datePair(dates.controlled);
  const first = datePair(dates.first);
  const second = datePair(dates.second);
  const picker = profile.mode === 'time' ? 'time' : 'date';
  const showTime = profile.mode === 'datetime' || undefined;
  const format = pickerValueOwnershipFormats[profile.mode];

  let owner = $state<'controlled' | 'empty' | 'local'>('controlled');
  let selectsMultiple = $state(profile.selection === 'multiple');
  let events = $state<unknown[][]>([]);

  type Value = Dayjs | readonly (Dayjs | null)[] | null;

  /** Shares the original dates between the visible editor and its callbacks. */
  function datePair(inputs: readonly [string, string]): [Dayjs, Dayjs] {
    return [dayjs(inputs[0]), dayjs(inputs[1])];
  }

  /** Returns undefined to release ownership and null for a controlled empty selection. */
  function readValue<Selection>(selection: Selection) {
    if (owner === 'local') return undefined;
    return owner === 'empty' ? null : selection;
  }

  /** Changes selection mode and ownership together for the transition profiles. */
  function release() {
    if (owner === 'controlled' && profile?.switchSelection) selectsMultiple = !selectsMultiple;
    owner = 'local';
  }

  /** Records calendar edits while the test owner deliberately rejects controlled selections. */
  function onCalendarChange(value: Value, text: string | string[], info: unknown) {
    events.push(['calendar', value, text, info]);
  }

  /** Records a selection request without assigning it to the external value. */
  function onChange(value: Value, text: string | string[] | null) {
    events.push(['change', value, text]);
  }

  const shared = { format, showNow: false, onCalendarChange, onChange };
  const scalarPresets = [
    { label: 'First choice', value: first[0] }, { label: 'Second choice', value: second[0] }
  ];
  const rangePresets = [
    { label: 'First choice', value: first }, { label: 'Second choice', value: second }
  ];
  const scalar = $derived({
    ...shared, value: readValue(controlled[0]), defaultValue: defaults[0], presets: scalarPresets
  });
  const range = $derived({
    ...shared, value: readValue(controlled), defaultValue: defaults, presets: rangePresets
  });
  const multiple = $derived({
    ...shared, value: readValue(controlled), defaultValue: defaults, presets: scalarPresets
  });
  const date: DatePickerProps | DatePickerMultipleProps = $derived(selectsMultiple
    ? { ...multiple, multiple: true, picker }
    : { ...scalar, picker, showTime });
</script>

<section id="picker-value-ownership">
  <button type="button" data-value-owner="local" onclick={release}>Release value</button>
  <button type="button" data-value-owner="empty" onclick={() => owner = 'empty'}>Control with null</button>
  <ConfigProvider locale={enUS} theme={{ token: { motion: false } }}>
    {#if profile.selection === 'range'}
      {#if profile.standalone}
        <TimeRangePicker {...range} />
      {:else if picker === 'time'}
        <DatePicker.RangePicker {...range} picker="time" />
      {:else}
        <DatePicker.RangePicker {...range} picker="date" {showTime} />
      {/if}
    {:else if profile.standalone}
      {#if selectsMultiple}
        <TimePicker {...multiple} multiple />
      {:else}
        <TimePicker {...scalar} />
      {/if}
    {:else}
      <DatePicker {...date} />
    {/if}
  </ConfigProvider>
  <output id="picker-value-events">{JSON.stringify(events)}</output>
</section>
