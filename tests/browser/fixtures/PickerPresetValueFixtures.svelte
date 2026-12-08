<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { ConfigProvider, DatePicker, TimePicker, TimeRangePicker, enUS } from '@woodger/antd';
  import {
    pickerPresetValueFormats, pickerPresetValueInitial, pickerPresetValueMonths,
    pickerPresetValuePairs, pickerPresetValueProfiles
  } from '../picker/picker-preset-value-driver';

  const query = new URLSearchParams(location.search);
  const profile = pickerPresetValueProfiles.find(item => item.id === query.get('profile'));
  if (!profile) {
    throw new Error('Unknown picker preset value profile');
  }
  const [startDate, endDate] = pickerPresetValueInitial;
  const initial: [Dayjs, Dayjs] = [dayjs(startDate), dayjs(endDate)];
  const showTime = profile.mode === 'datetime' ? true : undefined;
  const isMonth = profile.mode === 'month';
  let previewValue = $state<false | 'hover'>(profile.togglePreview ? 'hover' : false);
  let ownerOpen = $state(false);
  let open = $derived(profile.controlled ? ownerOpen : undefined);
  let events = $state<unknown[][]>([]);
  let callCount = 0;
  type Value = Dayjs | readonly (Dayjs | null)[] | null;

  /** Returns a different pair on each evaluation and records whether it was bound. */
  function readPair(receiver: unknown): [Dayjs, Dayjs] {
    const index = callCount % pickerPresetValuePairs.length;
    const [start, end] = isMonth ? pickerPresetValueMonths : pickerPresetValuePairs[index];
    const pair: [Dayjs, Dayjs] = [dayjs(start), dayjs(end)];
    callCount++;
    events.push(['preset', callCount, receiver === undefined, pair]);
    return pair;
  }

  /** Lets the range factory observe the receiver supplied by the picker. */
  function rangeValue(this: unknown) {
    return readPair(this);
  }

  /** Lets the single time factory observe the same public calling convention. */
  function singleValue(this: unknown) {
    return readPair(this)[0];
  }

  const ranges = [{ label: 'Lazy window', value: rangeValue }];
  const singles = [{ label: 'Lazy window', value: singleValue }];
  const options = { format: pickerPresetValueFormats[profile.mode], needConfirm: true };
  const callbacks = {
    onCalendarChange: (value: Value, text: string | string[], info: unknown) =>
      events.push(['calendar', value, text, info]),
    onChange: (value: Value, text: string | string[] | null) =>
      events.push(['change', value, text]),
    onOk: (value: Value) => events.push(['ok', value]),
    onOpenChange: (next: boolean) => {
      events.push(['open', next]);
      if (profile.controlled) {
        ownerOpen = next;
      }
    }
  };
</script>

<section id="picker-preset-value">
  <div style:margin-bottom="24px">
    <button type="button" onclick={() => {
      previewValue = previewValue === 'hover' ? false : 'hover';
    }}>Toggle preview</button>
    {#if profile.controlled}
      <button type="button" onclick={() => { ownerOpen = false; }}>Close panel</button>
    {/if}
  </div>
  <ConfigProvider locale={enUS} theme={{ token: { motion: false } }}>
    {#if profile.single}
      <TimePicker {...options} {...callbacks} {previewValue}
        defaultValue={initial[0]} presets={singles} />
    {:else if profile.standalone}
      <TimeRangePicker {...options} {...callbacks} {previewValue}
        defaultValue={initial} presets={ranges} />
    {:else if profile.mode === 'time'}
      <DatePicker.RangePicker {...options} {...callbacks} {previewValue}
        picker="time" defaultValue={initial} presets={ranges} />
    {:else}
      <DatePicker.RangePicker {...options} {...callbacks} {previewValue} {showTime} {open}
        picker={isMonth ? 'month' : undefined} defaultValue={isMonth ? undefined : initial}
        presets={ranges} />
    {/if}
  </ConfigProvider>
  <output>{JSON.stringify(events)}</output>
</section>
