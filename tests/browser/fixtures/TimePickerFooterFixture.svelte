<script lang="ts">
  import dayjs from 'dayjs';
  import {
    ConfigProvider, DatePicker, TimePicker, TimeRangePicker, enUS, DatePickerTimePicker
  } from '@woodger/antd';
  import type { DatePickerMode } from '@woodger/antd';

  let { kind }: { kind: string } = $props();
  const value = dayjs('2024-06-10T12:34:56');
  const end = dayjs('2024-06-10T20:28:38');
  const theme = { token: { motion: false } };
</script>

{#snippet footer(mode: DatePickerMode)}
  <output data-footer-mode={mode ?? 'undefined'}>{mode ?? 'undefined'}</output>
{/snippet}

<ConfigProvider {theme} locale={enUS}>
  {#if kind === 'range'}
    <TimeRangePicker value={[value, end]} renderExtraFooter={footer} />
  {:else if kind === 'multiple'}
    <TimePicker multiple value={[value]} renderExtraFooter={footer} />
  {:else if kind === 'root-clock'}
    <DatePicker picker="time" {value} renderExtraFooter={footer} />
  {:else if kind === 'root-alias'}
    <DatePickerTimePicker {value} renderExtraFooter={footer} />
  {:else}
    <TimePicker {value} renderExtraFooter={footer} />
  {/if}
</ConfigProvider>
