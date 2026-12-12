<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync } from 'svelte';
  import { ConfigProvider, DatePicker, generatePicker, RangePicker, TimePicker, TimeRangePicker, enUS }
    from '@woodger/antd';
  import { opaqueDate, opaquePickerAdapter, type OpaquePickerDate } from './opaque-picker-date-adapter';
  import {
    pickerFormatDraftProfiles, pickerFormatInitial, pickerFormatReplacement, pickerFormatProbeAdapter
  } from '../picker/picker-format-draft-driver';

  const name = new URLSearchParams(location.search).get('profile');
  const profile = pickerFormatDraftProfiles.find(item => item.id === name)
    ?? pickerFormatDraftProfiles[0];
  const [first, last] = pickerFormatInitial(profile);
  const initial: [Dayjs, Dayjs] = [dayjs(first), dayjs(last)];
  const opaqueInitial: [OpaquePickerDate, OpaquePickerDate] = [opaqueDate(first + 'Z'), opaqueDate(last + 'Z')];
  const adapter = pickerFormatProbeAdapter(opaquePickerAdapter, opaqueDate, recordAttempt);
  const Generated = generatePicker(adapter);
  const id = { start: 'format-draft-start', end: 'format-draft-end' };
  const events = $state<unknown[][]>([]);
  let format = $state.raw(profile.formats);
  let value = $state.raw(initial);
  let mounted = $state(true);
  let updated = false;

  /** Records the adapter calls outside the editor's reactive computations. */
  function recordAttempt(formats: string[]) {
    const output = document.getElementById('format-draft-attempts');
    if (!output) return;

    const attempts = JSON.parse(output.textContent ?? '[]');
    attempts.push(formats);
    output.textContent = JSON.stringify(attempts);
  }

  /** Projects hidden seconds and dates independently of the current display format. */
  function recordDate(date: unknown): unknown {
    if (Array.isArray(date)) return date.map(recordDate);
    if (dayjs.isDayjs(date)) return date.toISOString();
    if (date && typeof date === 'object' && 'stamp' in date && typeof date.stamp === 'number') {
      const value = new Date(date.stamp);
      return value.toISOString();
    }
    return null;
  }

  /** Replaces one owner setting during the selected lifecycle callback. */
  function revise(boundary: 'open' | 'calendar') {
    if (updated) return;

    const reaction = profile.reaction;
    const updateFormat = reaction === `format-on-${boundary}`;
    const updateValue = boundary === 'calendar' && reaction === 'value-on-calendar';
    const remove = boundary === 'calendar' && reaction === 'remove-on-calendar';
    if (!updateFormat && !updateValue && !remove) return;

    updated = true;
    flushSync(() => {
      if (updateFormat) format = pickerFormatReplacement(profile);
      if (updateValue) value = [dayjs('2024-06-21T16:00:00'), initial[1]];
      if (remove) mounted = false;
    });
  }

  /** Captures the date and display text supplied by the calendar callback. */
  function calendarChange(date: unknown, text: string | string[], info: object) {
    events.push(['calendar', recordDate(date), text, info]);
    revise('calendar');
  }

  /** Accepts the submission so the case measures hidden units through confirmation. */
  function change(date: unknown, text: string | string[] | null) {
    events.push(['change', recordDate(date), text]);
    if (profile.submit && dayjs.isDayjs(date)) value = [date, value[1]];
  }

  /** Allows the owner to replace the format while an input event opens the panel. */
  function openChange(open: boolean) {
    events.push(['open', open]);
    if (open) revise('open');
  }

  const shared = $derived({
    format, defaultOpen: profile.reaction !== 'format-on-open',
    onCalendarChange: calendarChange, onChange: change, onOpenChange: openChange
  });
</script>

<section id="picker-format-draft-fixture">
  <ConfigProvider locale={enUS} theme={{ token: { motion: false } }}>
    {#if mounted}
      <div id="format-draft-host">
        {#if profile.kind === 'generated'}
          <Generated {...shared} id={id.start} value={opaqueInitial[0]}
            defaultPickerValue={opaqueInitial[0]} />
        {:else if profile.kind === 'generated-range'}
          <Generated.RangePicker {...shared} {id} value={opaqueInitial}
            defaultPickerValue={opaqueInitial} />
        {:else if profile.kind === 'time'}
          <TimePicker {...shared} id={id.start} value={value[0]} defaultPickerValue={initial[0]} />
        {:else if profile.kind === 'time-range'}
          <TimeRangePicker {...shared} {id} {value} defaultPickerValue={initial} />
        {:else if profile.kind === 'range' || profile.kind === 'datetime-range'}
          <RangePicker {...shared} {id} {value} defaultPickerValue={initial}
            picker={profile.week ? 'week' : 'date'} showTime={profile.kind === 'datetime-range'} />
        {:else}
          <DatePicker {...shared} id={id.start} value={value[0]} defaultPickerValue={initial[0]}
            picker={profile.kind === 'date-time-mode' ? 'time' : profile.week ? 'week' : 'date'}
            showTime={profile.kind === 'datetime'} />
        {/if}
      </div>
    {/if}
    <button id="format-draft-replace" type="button"
      onclick={() => { format = pickerFormatReplacement(profile); }}>Update format</button>
  </ConfigProvider>
  <output id="format-draft-events" hidden>{JSON.stringify(events)}</output>
  <output id="format-draft-attempts" hidden>[]</output>
</section>
