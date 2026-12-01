<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { ConfigProvider, TimePicker, type TimePickerConfig, type TimePickerMultipleProps }
    from '@woodger/antd';

  let { controlled = false, open }: { controlled?: boolean; open?: boolean; } = $props();
  const initial = ['2024-09-14T10:23:44.567', '2024-09-15T08:31:25.765'].map(time => dayjs(time));
  let value = $state.raw<Dayjs[] | null>(initial);
  let ledger = $state.raw<unknown[][]>([]);
  let nativeElement = $state<HTMLDivElement>();
  const direction = $derived(controlled ? 'rtl' : 'ltr');
  const theme = { token: { motion: false } };

  const timePicker: TimePickerConfig = {
    classNames: ({ props }) => ({
      root: `probe-layer-${props.size ?? 'outer'}-${props.variant ?? 'unset'}`
    }),
    styles: ({ props }) => ({ root: { borderRadius: props.size === 'small' ? 15 : 11 } })
  };

  /** Preserves precision in the published selection and leaves clear payloads null. */
  function stamps(dates: Dayjs[] | null) {
    return dates?.map(date => date.toISOString()) ?? null;
  }

  /** Records callbacks without updating the owner's selection on draft changes. */
  function log(...entry: unknown[]) {
    ledger = [...ledger, entry];
  }

  const pickerOptions = $derived<TimePickerMultipleProps>({
    ...(controlled ? { value } : { defaultValue: initial }),
    multiple: true,
    id: 'probe-time',
    name: 'time',
    class: 'probe-time',
    format: 'HH:mm:ss',
    order: controlled,
    variant: 'filled',
    open,
    classNames: ({ props }) => ({ root: `probe-layer-local-${props.variant ?? 'unset'}` }),
    styles: { root: { paddingInline: 12 } },
    onOpenChange(open) { log('open', open); },
    onCalendarChange(dates, text, info) { log('calendar', stamps(dates), text, info); },
    onOk(dates) { log('ok', stamps(dates)); },
    onChange(dates, text) {
      log('change', stamps(dates), text);
      if (controlled) {
        value = dates;
      }
    }
  });
</script>

<ConfigProvider componentSize="small" {direction} {timePicker} {theme}>
  <form id="probe-form">
    <TimePicker {...pickerOptions} bind:nativeElement />
  </form>
</ConfigProvider>
<output id="probe-time-events">{JSON.stringify(ledger)}</output>
<output id="probe-time-ref">{nativeElement?.tagName}</output>
