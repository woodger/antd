<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { ConfigProvider, DatePicker, TimeRangePicker, enUS } from '@woodger/antd';
  import {
    pickerCurrentTimeClock, pickerCurrentTimeDefaults, pickerCurrentTimeFormats,
    pickerCurrentTimeProfiles, pickerCurrentTimeRestrictions
  } from '../picker/picker-current-time-driver';

  const query = new URLSearchParams(location.search);
  const profile = pickerCurrentTimeProfiles.find(entry => entry.id === query.get('profile'));
  if (!profile) {
    throw new Error('Unknown picker current time profile');
  }

  const initial: [Dayjs, Dayjs] = [dayjs(pickerCurrentTimeDefaults[0]), dayjs(pickerCurrentTimeDefaults[1])];
  const disabledTime = profile.restrictions === 'nested' ? otherRestrictions : pickerCurrentTimeRestrictions;
  const showTime = profile.mode === 'date' ? undefined : {
    ...pickerCurrentTimeClock,
    ...(profile.restrictions !== 'top' ? {
      disabledTime: profile.restrictions === 'nested' ? pickerCurrentTimeRestrictions : undefined
    } : {})
  };
  const inputs = { showNow: true, format: pickerCurrentTimeFormats[profile.mode], disabledTime };
  let events = $state<unknown[][]>([]);

  type Value = Dayjs | readonly (Dayjs | null)[] | null;

  /** A different hour makes it observable when nested restrictions take precedence. */
  function otherRestrictions() {
    return { disabledHours: () => [11, 12] };
  }

  /** Preserves the calendar and value payloads from the current-time action. */
  function onCalendarChange(value: Value, text: string | string[], info: unknown) {
    events.push(['calendar', value, text, info]);
  }

  /** Records submission, including the date and precision hidden by the columns. */
  function onChange(value: Value, text: string | string[] | null) {
    events.push(['change', value, text]);
  }

  const handlers = {
    onCalendarChange, onChange,
    onOk: (value: Value) => events.push(['ok', value]),
    onOpenChange: (open: boolean) => events.push(['open', open])
  };
</script>

<section id="picker-current-time">
  <ConfigProvider locale={enUS} theme={{ token: { motion: false } }}>
    {#if profile.standalone}
      <TimeRangePicker {...inputs} {...handlers} {...pickerCurrentTimeClock} defaultValue={initial} />
    {:else if profile.mode === 'time'}
      <DatePicker.RangePicker {...inputs} {...handlers} picker="time" {showTime} defaultValue={initial} />
    {:else if profile.range}
      <DatePicker.RangePicker {...inputs} {...handlers} {showTime} defaultValue={initial} />
    {:else}
      <DatePicker {...inputs} {...handlers} {showTime} defaultValue={initial[0]} />
    {/if}
  </ConfigProvider>
  <output>{JSON.stringify(events)}</output>
</section>
