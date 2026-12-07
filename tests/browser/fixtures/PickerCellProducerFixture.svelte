<script lang="ts">
  import {
    ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS,
    type DatePickerCellRenderInfo, type DatePickerPanelContext, type PickerCellRender
  } from '@woodger/antd';
  import dayjs, { type Dayjs } from 'dayjs';
  import { createRawSnippet, onMount, untrack } from 'svelte';
  import {
    pickerCellClock, pickerCellClockFormat, pickerCellKey, pickerCellObservation, pickerCellOutput,
    pickerCellProducerValue, type PickerCellProducerFamily
  } from './picker-cell-producer-cases';

  let { family, initiallyOpen = false, capture, replacePanel = false }: {
    family: PickerCellProducerFamily;
    initiallyOpen?: boolean;
    capture?: Record<string, ReturnType<typeof pickerCellObservation>>;
    replacePanel?: boolean;
  } = $props();
  const records = untrack(() => capture ?? {});
  const changes: unknown[] = [];
  const selected = dayjs(pickerCellProducerValue);
  const range: [Dayjs, Dayjs] = [selected, selected.add(8, 'day')];
  const timeRange: [Dayjs, Dayjs] = [selected, selected.add(2, 'hour')];
  const theme = { token: { motion: false } };
  const marker = createRawSnippet(() => ({ render: () => '<em data-produced-cell>Cell </em>' }));

  onMount(() => {
    Reflect.set(window, 'readPickerCellProducer', () => ({ records, changes }));
    return () => { Reflect.deleteProperty(window, 'readPickerCellProducer'); };
  });

  const cellRender: PickerCellRender<Dayjs | number | 'am' | 'pm', DatePickerCellRenderInfo> = {
    /** Supplies actual empty, numeric, and nested results while recording the received data. */
    render(current, info) {
      const isDate = dayjs.isDayjs(current);
      const key = pickerCellKey(info.type, info.subType, isDate ? current.format('YYYY-MM-DD') : current);
      const snapshot = isDate ? current.format('YYYY-MM-DDTHH:mm:ss.SSS') : current;
      records[key] = pickerCellObservation(snapshot, info);
      switch (pickerCellOutput(key)) {
        case 'zero': return 0;
        case 'false': return false;
        case 'empty': return undefined;
        case 'wrap': return [marker, [info.originNode], [' / ', 0]];
        default: return info.originNode;
      }
    }
  };

  /** Keeps the chosen false-result date unavailable to the outer cell. */
  function disabledDate(date: Dayjs) {
    return date.format('YYYY-MM-DD') === '2025-02-21';
  }

  /** Keeps the chosen false-result hour unavailable to its column. */
  function disabledTime() {
    return { disabledHours: () => [17] };
  }

  const showTime = { ...pickerCellClock, disabledTime };
  const shared = $derived({
    defaultOpen: initiallyOpen, showNow: false, needConfirm: family !== 'date', cellRender,
    'aria-label': 'Produced cell picker',
    onChange: (_: unknown, text: unknown) => { changes.push(text); }
  });
</script>

{#snippet customOrigin()}<b data-custom-cell-origin>Origin</b>{/snippet}
{#snippet customDate(context: DatePickerPanelContext)}
  {@const info = {
    prefixCls: context.prefixCls, originNode: customOrigin, today: selected,
    locale: context.locale, type: 'date' as const
  }}
  <section data-custom-cell-panel="date">
    {@render context.cellRender(selected.add(4, 'day'), info)}
    {@render context.cellRender(selected.add(2, 'day'), info)}
  </section>
{/snippet}
{#snippet customClock(context: DatePickerPanelContext)}
  {@const info = {
    prefixCls: context.prefixCls, originNode: customOrigin, today: selected,
    locale: context.locale, type: 'time' as const, subType: 'hour' as const
  }}
  <section data-custom-cell-panel="time">
    {@render context.cellRender(18, info)}
    {@render context.cellRender(16, info)}
    {@render context.cellRender(selected, { ...info, type: 'date', subType: undefined })}
  </section>
{/snippet}

<ConfigProvider locale={enUS} {theme}>
  <section id="cell-producer-field">
    {#if family === 'date'}
      <DatePicker {...shared} defaultValue={selected} format="YYYY-MM-DD" {disabledDate}
        components={replacePanel ? { date: customDate } : undefined} />
    {:else if family === 'date-range'}
      <RangePicker {...shared} defaultValue={range} format="YYYY-MM-DD" {disabledDate} />
    {:else if family === 'datetime'}
      <DatePicker {...shared} defaultValue={selected} format={'YYYY-MM-DD ' + pickerCellClockFormat}
        {showTime} {disabledDate} />
    {:else if family === 'time'}
      <TimePicker {...shared} defaultValue={selected} format="HH:mm" {disabledTime}
        components={replacePanel ? { time: customClock } : undefined} />
    {:else if family === 'time-range'}
    <TimeRangePicker {...shared} defaultValue={timeRange} format="HH:mm" {disabledTime} />
    {:else}
      <DatePicker {...shared} picker="time" defaultValue={selected} format="HH:mm" {disabledTime} />
    {/if}
  </section>
</ConfigProvider>
