<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync } from 'svelte';
  import { ConfigProvider, DatePicker, TimePicker, TimeRangePicker, enUS } from '@woodger/antd';
  import {
    pickerOpenOwnershipOptions, pickerOpenOwnershipPresets, pickerOpenOwnershipProfiles
  } from '../picker/picker-open-ownership-driver';

  const query = new URLSearchParams(location.search);
  const profile = pickerOpenOwnershipProfiles.find(entry => entry.id === query.get('profile'));
  if (!profile) {
    throw new Error('Unknown picker open ownership profile');
  }

  const { open: initialOpen, initial, ...options } = pickerOpenOwnershipOptions(profile);
  const dates: [Dayjs, Dayjs] = [dayjs(initial[0]), dayjs(initial[1])];
  const picker = profile.mode === 'time' ? 'time' : 'date';
  const showTime = profile.mode === 'datetime' || undefined;
  const releaseOnClose = profile.transition === 'callback';
  const usesPreset = profile.closeRequest?.preview === 'preset';
  const presetDates = pickerOpenOwnershipPresets.map(([start, end]): [Dayjs, Dayjs] =>
    [dayjs(start), dayjs(end)]);
  let open = $state<boolean | undefined>(initialOpen);
  let previewValue = $state<false | 'hover'>('hover');
  let events = $state<unknown[][]>([]);
  let presetReads = 0;

  type Value = Dayjs | readonly (Dayjs | null)[] | null;

  /** Drops visibility control during the close request in the callback scenario. */
  function onOpenChange(next: boolean) {
    events.push(['open', next]);
    if (!next && releaseOnClose && open !== undefined) {
      flushSync(() => { open = undefined; });
    }
  }

  /** Records both the edited and the restored draft. */
  function onCalendarChange(value: Value, text: string | string[], info: unknown) {
    events.push(['calendar', value, text, info]);
  }

  /** Records actual submissions, including submission on owner-driven close. */
  function onChange(value: Value, text: string | string[] | null) {
    events.push(['change', value, text]);
  }

  /** Supplies a fresh submission value while preserving the already displayed hover pair. */
  function readPreset() {
    const pair = presetDates[presetReads % presetDates.length];
    presetReads++;
    events.push(['preset', pair]);
    return pair;
  }

  const scalarPreset = { label: 'Ownership preset', value: () => readPreset()[0] };
  const rangePreset = { label: 'Ownership preset', value: readPreset };
  const shared = $derived({
    ...options, open, onOpenChange, onCalendarChange, onChange,
    ...(profile.closeRequest ? { previewValue } : {})
  });
  const scalar = $derived({
    ...shared, defaultValue: dates[0], ...(usesPreset ? { presets: [scalarPreset] } : {})
  });
  const pairProps = $derived({ ...shared, defaultValue: dates });
  const range = $derived({
    ...pairProps, ...(usesPreset ? { presets: [rangePreset] } : {})
  });
</script>

<section id="picker-open-ownership">
  <button type="button" data-open-owner="release" onclick={() => open = undefined}>Release open</button>
  <button type="button" data-open-owner="close" onclick={() => open = false}>Control as closed</button>
  {#if profile.closeRequest?.action === 'outside'}
    <button type="button" data-open-owner="freeze-preview" onclick={() => previewValue = false}>
      Disable preview updates
    </button>
  {/if}
  <button id="picker-open-outside" type="button">Outside picker</button>
  <ConfigProvider locale={enUS} theme={{ token: { motion: false } }}>
    {#if profile.selection === 'range'}
      {#if profile.standalone}
        <TimeRangePicker {...range} />
      {:else if picker === 'time'}
        <DatePicker.RangePicker {...range} picker="time" />
      {:else}
        <DatePicker.RangePicker {...range} picker="date" {showTime} />
      {/if}
    {:else if profile.selection === 'multiple'}
      {#if profile.standalone}
        <TimePicker {...pairProps} multiple />
      {:else}
        <DatePicker {...pairProps} {picker} multiple />
      {/if}
    {:else if profile.standalone}
      <TimePicker {...scalar} />
    {:else}
      <DatePicker {...scalar} {picker} {showTime} />
    {/if}
  </ConfigProvider>
  <output id="picker-open-events">{JSON.stringify(events)}</output>
</section>
