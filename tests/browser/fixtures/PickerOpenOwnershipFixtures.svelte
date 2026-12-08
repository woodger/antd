<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync } from 'svelte';
  import { ConfigProvider, DatePicker, TimePicker, TimeRangePicker, enUS } from '@woodger/antd';
  import {
    pickerOpenOwnershipOptions, pickerOpenOwnershipProfiles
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
  let open = $state<boolean | undefined>(initialOpen);
  let events = $state<unknown[][]>([]);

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

  const shared = $derived({ ...options, open, onOpenChange, onCalendarChange, onChange });
  const scalar = $derived({ ...shared, defaultValue: dates[0] });
  const range = $derived({ ...shared, defaultValue: dates });
</script>

<section id="picker-open-ownership">
  <button type="button" data-open-owner="release" onclick={() => open = undefined}>Release open</button>
  <button type="button" data-open-owner="close" onclick={() => open = false}>Control as closed</button>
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
        <TimePicker {...range} multiple />
      {:else}
        <DatePicker {...range} {picker} multiple />
      {/if}
    {:else if profile.standalone}
      <TimePicker {...scalar} />
    {:else}
      <DatePicker {...scalar} {picker} {showTime} />
    {/if}
  </ConfigProvider>
  <output id="picker-open-events">{JSON.stringify(events)}</output>
</section>
