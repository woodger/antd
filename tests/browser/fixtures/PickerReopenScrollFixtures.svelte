<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { DatePicker, RangePicker, TimePicker, TimeRangePicker } from '@woodger/antd';

  const query = new URLSearchParams(globalThis.location?.search);
  const kind = query.get('kind') ?? 'date';
  const minuteStep = query.get('offgrid') === 'true' ? 15 : 1;
  const transitionName = query.get('leave') === 'true' ? 'audit-scroll-exit' : '';
  const initial = dayjs('2024-06-19T08:09:10');
  const end = dayjs('2024-06-24T18:19:20');
  const ids = { start: 'start', end: 'end' };
  let singleValue = $state.raw(initial);
  let rangeValue = $state.raw<[Dayjs, Dayjs]>([initial, end]);
  let open = $state(false);
  let restricted = $state(false);
  let changeOnScroll = $state(query.get('scroll') === 'true');
  const events = $state<unknown[][]>([]);

  /** Includes the original full dates in records from either field type. */
  function encode(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(encode);
    return dayjs.isDayjs(value) ? value.format('YYYY-MM-DD HH:mm:ss') : null;
  }

  const time = $derived({
    minuteStep, changeOnScroll,
    disabledTime: restricted ? () => ({ disabledMinutes: () => [0] }) : undefined
  });
  const options = $derived({
    open, needConfirm: true, transitionName,
    classNames: { popup: { root: 'lifetime-audit' } },
    previewValue: false as const,
    /** A controlled open request leaves the actual picker field focused. */
    onOpenChange(next: boolean) {
      events.push(['open', next]);
      open = next;
    },
    /** Records accidental submission during a scroll restoration. */
    onChange(next: unknown, text: unknown) {
      events.push(['change', encode(next), text]);
    },
    /** Records delayed scroll selection as well as a committed change. */
    onCalendarChange(
      next: unknown, text: unknown, info: { range?: string; source?: 'date' | 'time'; }
    ) {
      events.push(['calendar', encode(next), text, info.range ?? null]);
    }
  });
</script>

<div id="picker-reopen-scroll-fixture" style="padding:40px">
  {#if kind === 'date'}
    <DatePicker {...options} id="start" value={singleValue}
      showTime={time} format="YYYY-MM-DD HH:mm:ss" />
  {:else if kind === 'range'}
    <RangePicker {...options} id={ids} value={rangeValue}
      showTime={time} format="YYYY-MM-DD HH:mm:ss" />
  {:else if kind === 'time'}
    <TimePicker {...options} {...time} id="start" value={singleValue} format="HH:mm:ss" />
  {:else}
    <TimeRangePicker {...options} {...time} id={ids} value={rangeValue} format="HH:mm:ss" />
  {/if}
  <button type="button" data-reopen-action="close" onclick={() => { open = false; }}>Close</button>
  <button type="button" data-reopen-action="disabled"
    onclick={() => { restricted = true; }}>Disable minute zero</button>
  <button type="button" data-reopen-action="value"
    onclick={() => { rangeValue = [initial.minute(34), end.minute(36)]; }}>Change range</button>
  <button type="button" data-reopen-action="hour"
    onclick={() => { singleValue = initial.hour(14); }}>Change hour</button>
  <button type="button" data-reopen-action="enable-scroll-selection"
    onclick={() => { changeOnScroll = true; }}>Enable scroll selection</button>
  <output id="picker-reopen-scroll-events" hidden>{JSON.stringify(events)}</output>
</div>
