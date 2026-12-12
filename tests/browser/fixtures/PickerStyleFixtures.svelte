<script lang="ts">
  import {
    ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, DatePickerTimePicker
  } from '@woodger/antd';
  import dayjs from 'dayjs';
  import reference from './ant-design-picker-style-reference.json' with { type: 'json' };

  const query = new URLSearchParams(globalThis.location?.search);
  let { owner = query.get('owner') ?? 'date' }: { owner?: string; } = $props();
  const { datePicker, timePicker, rangePicker, phases } = reference.settings;
  const start = dayjs('2025-06-12T09:15:00');
  const end = dayjs('2025-06-17T11:45:00');
  const range: [typeof start, typeof end] = [start, end];
  const theme = { token: { motion: false } };
  const classNames = {
    root: 'probe-root', prefix: 'probe-prefix', input: 'probe-input', suffix: 'probe-suffix',
    popup: {
      root: 'probe-popup', container: 'probe-container', header: 'probe-header',
      body: 'probe-body', content: 'probe-content', item: 'probe-item', footer: 'probe-footer'
    }
  };
  let phase = $state(0);
  let common = $derived({
    open: true,
    prefix: 'Schedule',
    classNames,
    style: phases[phase].style,
    styles,
    renderExtraFooter: footer
  });

  /** Supplies the CSS objects for the current phase without replacing the picker. */
  function styles() {
    return phases[phase].styles;
  }
</script>

{#snippet footer()}Schedule footer{/snippet}

<section id="picker-style-fixture">
  <select aria-label="Picker style phase" bind:value={phase}>
    {#each phases as stage, index (stage)}
      <option value={index}>{index}</option>
    {/each}
  </select>

  <ConfigProvider {theme} {datePicker} {timePicker} {rangePicker}>
    {#if owner === 'date-range'}
      <RangePicker {...common} defaultValue={range} format="YYYY-MM-DD" />
    {:else if owner === 'time'}
      <TimePicker {...common} defaultValue={start} format="HH:mm" />
    {:else if owner === 'time-range'}
      <TimeRangePicker {...common} defaultValue={range} format="HH:mm" />
    {:else if owner === 'generated-time'}
      <DatePickerTimePicker {...common} defaultValue={start} format="HH:mm" />
    {:else if owner === 'date-clock'}
      <DatePicker {...common} picker="time" defaultValue={start} format="HH:mm" />
    {:else}
      <DatePicker {...common} defaultValue={start} format="YYYY-MM-DD" />
    {/if}
  </ConfigProvider>
</section>
