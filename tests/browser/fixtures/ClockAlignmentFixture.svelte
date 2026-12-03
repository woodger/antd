<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS } from '@woodger/antd';
  import { alignmentClock, type ClockAlignmentProfile } from '../picker/clock-alignment-driver';

  let { profile }: { profile: ClockAlignmentProfile; } = $props();
  const start = dayjs(alignmentClock.start);
  const end = dayjs(alignmentClock.end);
  const midnight = dayjs(alignmentClock.midnight);
  const templates: [Dayjs, Dayjs] = [start, end];
  const ids = { start: 'start', end: 'end' };
  let panel = $state.raw(midnight);
  const events = $state<unknown[][]>([]);

  /** Records the precise time before the display format hides milliseconds. */
  function encode(value: Dayjs | (Dayjs | null)[] | null): string | (string | null)[] | null {
    if (Array.isArray(value)) return value.map(item => encodeSingle(item));
    return encodeSingle(value);
  }

  /** Keeps a null range boundary visible in the callback record. */
  function encodeSingle(value: Dayjs | null) {
    return value?.format('YYYY-MM-DD HH:mm:ss.SSS') ?? null;
  }

  const fieldProps = {
    needConfirm: true,
    previewValue: false as const,
    transitionName: '',
    classNames: { popup: { root: 'alignment-clock' } },
    onOpenChange(next: boolean) { events.push(['open', next]); },
    onCalendarChange(next: Dayjs | (Dayjs | null)[] | null, text: string | string[],
      info: { range?: string; source?: 'date' | 'time'; }) {
      events.push(['calendar', encode(next), text, info.range ?? null]);
    },
    onChange(next: Dayjs | (Dayjs | null)[] | null, text: string | string[] | null) {
      events.push(['change', encode(next), text]);
    }
  };
  let hasOpenTemplate = $derived(profile.initial === 'open-template'
    || profile.initial === 'disabled-template');
  let disabledTime = $derived(profile.initial === 'disabled-template'
    ? () => ({ disabledMinutes: () => [16, 17] }) : undefined);
  let singleClock = $derived({ changeOnScroll: true, disabledTime,
    defaultOpenValue: hasOpenTemplate ? start : undefined });
  let rangeClock = $derived({ changeOnScroll: true,
    defaultOpenValue: hasOpenTemplate ? templates : undefined });
</script>

<ConfigProvider locale={enUS} theme={{ token: { motion: false } }}>
  <main style="padding: 40px">
    {#if profile.kind === 'date'}
      <DatePicker {...fieldProps} id="start" value={null} showTime={singleClock} />
    {:else if profile.kind === 'range'}
      <RangePicker {...fieldProps} id={ids} value={null} showTime={rangeClock} />
    {:else if profile.kind === 'time-range'}
      <TimeRangePicker {...fieldProps} {...rangeClock} id={ids} value={null} />
    {:else}
      <TimePicker {...fieldProps} {...singleClock} id="start"
        value={profile.initial === 'selected' ? start : null}
        defaultPickerValue={profile.initial === 'panel-template' ? start : undefined}
        pickerValue={profile.initial === 'live-panel' ? panel : undefined} />
    {/if}
    {#if profile.initial === 'live-panel'}
      <button id="advance-panel" type="button" onclick={() => { panel = start; }}>Change panel time</button>
    {/if}
    <output id="clock-events" hidden>{JSON.stringify(events)}</output>
  </main>
</ConfigProvider>
