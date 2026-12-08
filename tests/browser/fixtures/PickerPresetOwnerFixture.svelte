<script lang="ts">
  import {
    ConfigProvider,
    DatePicker,
    RangePicker,
    TimePicker,
    TimeRangePicker,
    enUS,
    type RangePickerValue
  } from '@woodger/antd';
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync } from 'svelte';

  type Selection = Dayjs | null | Dayjs[] | RangePickerValue;

  const query = new URLSearchParams(location.search);
  const [kind = 'date', reaction = 'replace'] = (query.get('profile') ?? 'date:replace').split(':');
  const currentTime = query.get('action') === 'current';
  const clock = kind.includes('clock');
  const datetime = kind.includes('date-time');
  const acceptsValue = reaction.startsWith('accept');
  const controlsValue = acceptsValue || reaction === 'reject';
  const originalFormat = clock ? 'HH:mm:ss' : datetime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD';
  const revisedFormat = clock ? 'HH-mm-ss' : datetime ? 'YYYY/MM/DD HH-mm-ss' : 'YYYY/MM/DD';
  const first = dayjs(currentTime && kind.endsWith('range')
    ? '2024-06-19T08:09:10' : '2024-06-11T08:09:10');
  const last = dayjs(currentTime ? '2024-06-19T18:19:20' : '2024-06-13T18:19:20');
  const candidate = dayjs('2024-06-22T11:24:35');
  const candidateEnd = dayjs('2024-06-26T22:44:55');
  const actionValue = currentTime ? dayjs('2024-06-19T12:34:56.789') : candidate;
  const initialRange: RangePickerValue = [first, last];
  const candidateRange: RangePickerValue = [
    reaction === 'require-start' ? null : candidate, candidateEnd
  ];
  const scalarPresets = [{ label: 'Chosen preset', value: candidate }];
  const rangePresets = [{ label: 'Chosen preset', value: candidateRange }];
  const theme = { token: { motion: false } };
  let revision = $state(0);
  let mounted = $state(true);
  let singleValue = $state.raw(first);
  let rangeValue = $state.raw(initialRange);
  const events = $state<unknown[][]>([]);

  /** Records date and hidden clock fields independently of the display format. */
  function recordValue(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(recordValue);
    return dayjs.isDayjs(value)
      ? value.format(currentTime ? 'YYYY-MM-DD HH:mm:ss.SSS' : 'YYYY-MM-DD HH:mm:ss') : null;
  }

  /** Makes owner changes visible to the in-flight preset handler. */
  function update(next: Selection, remove = false) {
    flushSync(() => {
      if (acceptsValue) {
        if (dayjs.isDayjs(next)) {
          singleValue = next;
        }
        else if (Array.isArray(next) && next.length === 2) {
          rangeValue = [next[0], next[1]];
        }
      }
      revision = 1;
      if (remove) mounted = false;
    });
  }

  /** Captures the owner revision that supplies each callback. */
  function callbacks(ownerRevision: number) {
    return {
      onCalendarChange(next: Selection, text: string | string[] | null, info: object) {
        const part = 'range' in info ? info.range : null;
        events.push(['calendar', ownerRevision, recordValue(next), text, part]);
        const canUpdate = !reaction.endsWith('-final') || part === 'end';
        if (!ownerRevision && reaction !== 'unmount-change' && canUpdate) {
          update(next, reaction.startsWith('unmount-calendar'));
        }
      },
      onChange(next: Selection, text?: string | string[] | null) {
        events.push(['change', ownerRevision, recordValue(next), text]);
        if (reaction === 'unmount-change' || reaction === 'replace-and-unmount') {
          update(next, true);
        }
      },
      onOpenChange(open: boolean) {
        events.push(['open', ownerRevision, open]);
      },
      onOk(next: Selection) {
        events.push(['ok', ownerRevision, recordValue(next)]);
      }
    };
  }

  const common = $derived({
    defaultOpen: true,
    needConfirm: kind !== 'date-plain',
    showNow: currentTime || undefined,
    format: revision && reaction.startsWith('replace') ? revisedFormat : originalFormat,
    ...callbacks(revision)
  });
  const nextDateDisabled = $derived(revision && reaction === 'disable-date'
    ? (date: Dayjs) => date.isSame(actionValue, 'day')
    : undefined);
  const nextTimeDisabled = $derived(revision && reaction.startsWith('disable-time')
    ? () => ({ disabledHours: () => [actionValue.hour()] })
    : undefined);
</script>

<section id="picker-preset-owner-fixture">
  <ConfigProvider {theme} locale={enUS}>
    {#if mounted}
      <section id="preset-owner-host">
        {#if kind === 'range' || kind === 'date-time-range'}
          <RangePicker {...common} defaultValue={initialRange} presets={rangePresets}
            value={controlsValue ? rangeValue : undefined}
            allowEmpty={reaction === 'require-start' ? [revision === 0, false] : undefined}
            showTime={datetime} disabledDate={nextDateDisabled} disabledTime={nextTimeDisabled} />
        {:else if kind === 'clock-range'}
          <TimeRangePicker {...common} defaultValue={initialRange} presets={rangePresets}
            disabledTime={nextTimeDisabled} />
        {:else if kind === 'clock'}
          <TimePicker {...common} defaultValue={first} presets={scalarPresets}
            value={controlsValue ? singleValue : undefined}
            disabledTime={nextTimeDisabled} />
        {:else if kind === 'multiple'}
          <DatePicker {...common} multiple defaultValue={[first]} presets={scalarPresets} />
        {:else if kind === 'multiple-clock'}
          <TimePicker {...common} multiple defaultValue={[first]} presets={scalarPresets} />
        {:else}
          <DatePicker {...common} defaultValue={first} presets={scalarPresets}
            picker={kind === 'family-clock' ? 'time' : undefined}
            value={controlsValue ? singleValue : undefined} showTime={datetime}
            disabledDate={nextDateDisabled} disabledTime={nextTimeDisabled} />
        {/if}
      </section>
    {/if}
  </ConfigProvider>
  <output id="preset-owner-events" hidden>{JSON.stringify(events)}</output>
</section>
