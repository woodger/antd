<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import {
    ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker,
    type DatePickerPreset, type RangePickerPreset, type RangePickerInputValue
  } from '@woodger/antd';
  import reference from './ant-design-picker-preset-label-reference.json' with { type: 'json' };

  let { profile }: { profile: string; } = $props();
  const { dates, titles, emphasis } = reference.settings;
  const start = dayjs(dates[0]);
  const end = dayjs(dates[1]);
  const range: RangePickerInputValue = [start, end];
  const theme = { token: { motion: false } };
  const calendar = { defaultOpen: true, format: 'YYYY-MM-DD', previewValue: 'hover' } as const;
  const clock = { defaultOpen: true, format: 'HH:mm', previewValue: 'hover' } as const;
  let phase = $state(0);
  let calls = $state(0);
  let events = $state<unknown[][]>([]);
  let label = $derived([titles[phase], [null, false, detail, [' ', 0]]] as const);
  let singlePresets = $derived<readonly DatePickerPreset[]>([
    { label: 0, value: start }, { label, value: readDate }
  ]);
  let rangePresets = $derived<readonly RangePickerPreset[]>([
    { label: 0, value: range }, { label, value: readRange }
  ]);

  /** Returns the authored date only when the picker requests the lazy preset. */
  function readDate() {
    calls += 1;
    return start;
  }

  /** Returns the authored pair only when the picker requests the lazy preset. */
  function readRange() {
    calls += 1;
    return range;
  }

  /** Records the public Dayjs payload and its display string without coercing an empty value. */
  function onChange(value: Dayjs | (Dayjs | null)[] | null, text: string | string[] | null) {
    const dates = Array.isArray(value) ? value.map(item => item?.toISOString()) : value?.toISOString();
    events.push(['change', dates, text]);
  }

  /** Distinguishes a preset selection from a separate confirmation action. */
  function onOk() {
    events.push(['ok']);
  }
</script>

{#snippet detail()}<strong data-probe-preset>{emphasis[phase]}</strong>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change labels</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme}>
  {#if profile === 'date-single'}
    <DatePicker {...calendar} presets={singlePresets} {onChange} {onOk} />
  {:else if profile === 'date-range'}
    <RangePicker {...calendar} presets={rangePresets} {onChange} {onOk} />
  {:else if profile === 'time-single'}
    <TimePicker {...clock} presets={singlePresets} {onChange} {onOk} />
  {:else}
    <TimeRangePicker {...clock} presets={rangePresets} {onChange} {onOk} />
  {/if}
</ConfigProvider>
<output id="probe-calls">{calls}</output>
<output id="probe-events">{JSON.stringify(events)}</output>
