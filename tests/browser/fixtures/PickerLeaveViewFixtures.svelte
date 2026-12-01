<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { ConfigProvider, enUS, DatePicker, RangePicker, TimePicker, TimeRangePicker,
    type RangePickerMode } from '@woodger/antd';
  import { treeSelectMotionCss } from './tree-select-motion-cases';

  const query = new URLSearchParams(globalThis.location?.search);
  const kind = query.get('kind') ?? 'date';
  const datetime = query.get('datetime') === 'true';
  const controlledMonth = query.get('month') === 'true';
  const dismissDraft = query.get('draft') === 'true';
  const automatic = query.get('automatic') === 'true';
  const initial = dayjs('2024-06-19T08:09:10');
  const end = dayjs('2024-06-24T18:19:20');
  const next = dayjs('2024-07-07T16:13:14');
  const nextEnd = dayjs('2024-07-12T19:23:24');
  const before: [Dayjs, Dayjs] = [initial, end];
  const after: [Dayjs, Dayjs] = [next, nextEnd];
  const beforeView: [Dayjs, Dayjs] = [initial, initial];
  const afterView: [Dayjs, Dayjs] = [next, next];
  const month: RangePickerMode = ['month', 'month'];
  const date: RangePickerMode = ['date', 'date'];
  const ids = { start: 'start', end: 'end' };
  const format = datetime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD';
  let open = $state(false);
  let updated = $state(false);
  const events = $state<unknown[][]>([]);

  /** Maps both boundary dates through the same full-precision format used by the reference. */
  function encode(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(encode);
    return dayjs.isDayjs(value) ? value.format('YYYY-MM-DD HH:mm:ss') : null;
  }

  /** Changes open and the owner's dates in one state update. */
  function close() {
    open = false;
    if (!dismissDraft) updated = true;
  }

  const options = $derived({
    open, needConfirm: !automatic, transitionName: 'audit-custom',
    classNames: { popup: { root: 'motion-audit-popup' } },
    previewValue: false as const,
    /** Records only open requests made by the picker. */
    onOpenChange(next: boolean) {
      events.push(['open', next]);
      open = next;
    },
    /** Captures accidental submission during close. */
    onChange(next: unknown, text: unknown) {
      events.push(['change', encode(next), text]);
    },
    /** Captures draft selection and cancellation, including the range endpoint. */
    onCalendarChange(
      next: unknown, text: unknown, info: { range?: string; source?: 'date' | 'time'; }
    ) {
      events.push(['calendar', encode(next), text, info.range ?? null]);
    }
  });
</script>

<svelte:head>{@html `<style>${treeSelectMotionCss}</style>`}</svelte:head>

<ConfigProvider locale={enUS}>
  <div id="picker-leave-view-fixture" style="padding:40px">
    {#if kind === 'date'}
      <DatePicker {...options} id="start" value={updated ? next : initial}
        pickerValue={updated ? next : initial} showTime={datetime} {format} />
    {:else if kind === 'range'}
      <RangePicker {...options} id={ids} value={updated ? after : before}
        pickerValue={updated ? afterView : beforeView} showTime={datetime}
        mode={controlledMonth ? updated ? date : month : undefined} {format} />
    {:else if kind === 'time'}
      <TimePicker {...options} id="start" value={updated ? next : initial}
        pickerValue={updated ? next : initial} format="HH:mm:ss" />
    {:else}
      <TimeRangePicker {...options} id={ids} value={updated ? after : before}
        pickerValue={updated ? afterView : beforeView} format="HH:mm:ss" />
    {/if}
    <button type="button" data-picker-leave-close onclick={close}>Close</button>
    <button type="button" data-picker-leave-open onclick={() => { open = true; }}>Reopen</button>
    <output id="picker-leave-view-events" hidden>{JSON.stringify(events)}</output>
  </div>
</ConfigProvider>
