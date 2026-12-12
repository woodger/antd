<script module lang="ts">
  type PanelOption = 'scalar' | 'pair' | 'null';

  export interface PickerPanelValueProfile {
    id: string;
    kind: 'date' | 'range' | 'time' | 'time-range';
    initialPanel?: PanelOption;
    panel?: PanelOption;
    builtin?: boolean;
    adjacent?: boolean;
    showTime?: boolean;
    empty?: boolean;
  }
</script>

<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { untrack } from 'svelte';
  import { ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS }
    from '@woodger/antd';
  import type { DatePickerMode, DatePickerPanelContext, RangePickerPart, RangePickerValue }
    from '@woodger/antd';

  let { profile }: { profile: PickerPanelValueProfile; } = $props();

  const selected = untrack((): [Dayjs, Dayjs] => [
    dayjs('2024-04-10T07:15:31'),
    dayjs(profile.adjacent ? '2024-05-23T19:42:54' : '2024-06-23T19:42:54')
  ]);
  const firstPanel = dayjs('2024-02-14T11:24:33');
  const secondPanel = dayjs('2024-08-22T16:21:45');
  const replacement: [Dayjs, Dayjs] = [
    dayjs('2024-03-19T13:38:16'), dayjs('2024-10-26T21:41:57')
  ];
  const theme = { token: { motion: false } };
  const rangeIds = { start: 'probe-start', end: 'probe-end' };
  let events = $state<unknown[][]>([]);
  let suppliedPanel = $state.raw(untrack(() => resolveOption(profile.panel)));

  const range = $derived(profile.kind.endsWith('range'));
  const clock = $derived(profile.kind.startsWith('time'));
  const initialPanel = $derived(resolveOption(profile.initialPanel));
  const singleInitialPanel = $derived(Array.isArray(initialPanel) ? initialPanel[0] : initialPanel);
  const singlePanel = $derived(Array.isArray(suppliedPanel) ? suppliedPanel[0] : suppliedPanel);
  const common = $derived({
    format: clock ? 'HH:mm:ss' : profile.showTime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD',
    components: profile.builtin ? undefined : { date: cursor, datetime: cursor, time: cursor },
    previewValue: false as const,
    onOpenChange: reportOpen, onPickerValueChange: reportView,
    onChange: reportValue, onCalendarChange: reportCalendar
  });

  /** Uses fixed dates so default, controlled, and selected values can be told apart. */
  function resolveOption(option?: PanelOption): [Dayjs, Dayjs] | Dayjs | null | undefined {
    switch (option) {
      case 'scalar': return firstPanel;
      case 'pair': return [firstPanel, secondPanel];
      case 'null': return null;
      default: return undefined;
    }
  }

  /** The calendar reads days, and the time panel also exposes its date and clock. */
  function encode(date: Dayjs | RangePickerValue | null) {
    const format = clock ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD';
    if (Array.isArray(date)) {
      return date.map(item => item?.format(format) ?? null);
    }
    return date?.format(format) ?? null;
  }

  /** Navigation modifies the cursor and leaves the accepted selection alone. */
  function advance({ pickerValue, generateConfig, onPickerValueChange }: DatePickerPanelContext) {
    const date = clock
      ? generateConfig.setHour(pickerValue, (generateConfig.getHour(pickerValue) + 1) % 24)
      : generateConfig.addMonth(pickerValue, 1);

    onPickerValueChange(date);
  }

  function reportOpen(open: boolean) {
    events.push(['open', open]);
  }

  function reportView(
    date: Dayjs | RangePickerValue,
    info: { source: 'reset' | 'panel'; mode: DatePickerMode | DatePickerMode[];
      range?: RangePickerPart; }
  ) {
    events.push(['picker', encode(date), info.source, info.range ?? null, info.mode]);
  }

  function reportValue(date: Dayjs | RangePickerValue | null, text: string | string[] | null) {
    events.push(['change', encode(date), text]);
  }

  function reportCalendar(date: Dayjs | RangePickerValue | null, text: string | string[] | null) {
    events.push(['calendar', encode(date), text]);
  }

  /** Lets the owner change how many endpoints it controls without remounting the picker. */
  function setPanel(event: MouseEvent & { currentTarget: HTMLButtonElement; }) {
    const { action } = event.currentTarget.dataset;
    switch (action) {
      case 'release':
        suppliedPanel = undefined;
        break;
      case 'null':
        suppliedPanel = null;
        break;
      case 'scalar':
        suppliedPanel = replacement[0];
        break;
      default: suppliedPanel = range ? replacement : replacement[0];
    }
  }
</script>

{#snippet cursor(context: DatePickerPanelContext)}
  {@const date = encode(context.pickerValue)}
  <button type="button" data-cursor={date} onclick={() => advance(context)}>{date}</button>
{/snippet}

<ConfigProvider locale={enUS} {theme}>
  <main>
    {#if profile.kind === 'range'}
      <RangePicker {...common} id={rangeIds} defaultValue={selected}
        defaultPickerValue={initialPanel} pickerValue={suppliedPanel} showTime={profile.showTime} />
    {:else if profile.kind === 'time-range'}
      <TimeRangePicker {...common} id={rangeIds} defaultValue={selected}
        defaultPickerValue={initialPanel} pickerValue={suppliedPanel} />
    {:else if profile.kind === 'time'}
      <TimePicker {...common} id="probe-start" defaultValue={selected[0]}
        defaultPickerValue={singleInitialPanel} pickerValue={singlePanel} />
    {:else}
      <DatePicker {...common} id="probe-start" defaultValue={profile.empty ? null : selected[0]}
        defaultPickerValue={singleInitialPanel} pickerValue={singlePanel} />
    {/if}
    <button id="probe-outside" type="button">Outside</button>
    <button id="probe-owner" type="button" onclick={setPanel}>Change panel date</button>
    <output id="probe-events">{JSON.stringify(events)}</output>
  </main>
</ConfigProvider>
