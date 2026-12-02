<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import {
    ConfigProvider, DatePicker, RangePicker, type DatePickerPicker, type RangePickerProps
  } from '@woodger/antd';
  import enUS from '@woodger/antd/locale/en_US';
  import ruRU from '@woodger/antd/locale/ru_RU';

  interface Bounds { min?: string; max?: string; }
  interface Profile extends Bounds {
    view: string;
    range?: boolean;
    datetime?: boolean;
    picker?: DatePickerPicker;
    locale?: 'en_US' | 'ru_RU';
    selection?: [start: string, end: string];
    noDefaultView?: boolean;
    controlled?: boolean;
    rtl?: boolean;
    update?: Bounds;
    disabled?: boolean;
  }

  const query = new URLSearchParams(globalThis.location?.search);
  const profile: Profile = JSON.parse(query.get('profile') ?? '{"view":"2024-02-08"}');
  const picker = profile.picker ?? 'date';
  const view = dayjs(profile.view);
  const defaultView = profile.noDefaultView ? undefined : view;
  const controlledView = profile.controlled ? view : undefined;
  const selection: RangePickerProps['defaultValue'] = profile.selection
    ? [dayjs(profile.selection[0]), dayjs(profile.selection[1])] : undefined;
  const clockStart = dayjs('2000-01-01T09:20:00');
  const clockEnd = dayjs('2000-01-01T17:45:00');
  const clock: RangePickerProps['showTime'] = profile.datetime
    ? { defaultOpenValue: [clockStart, clockEnd] } : undefined;
  const theme = { token: { motion: false } };
  let updated = $state(false);
  let callbacks = $state<unknown[][]>([]);
  const bounds = $derived(updated ? profile.update : profile);
  const minDate = $derived(bounds?.min ? dayjs(bounds.min) : undefined);
  const maxDate = $derived(bounds?.max ? dayjs(bounds.max) : undefined);

  /** Separately blocks all cells to check which constraints determine arrow state. */
  function blockedDate() {
    return true;
  }

  /** Records the full dates so clamped panel values differ from the requested view. */
  function encode(value: Dayjs | readonly (Dayjs | null | undefined)[] | null | undefined): unknown {
    if (dayjs.isDayjs(value)) return value.format('YYYY-MM-DD HH:mm:ss');
    return value?.map(encode) ?? null;
  }
</script>

<section id="picker-bounds-fixture" aria-label="Picker header bounds fixture">
  <ConfigProvider locale={profile.locale === 'ru_RU' ? ruRU : enUS} {theme}
    direction={profile.rtl ? 'rtl' : 'ltr'}>
    {#if profile.range}
      <RangePicker {picker} defaultOpen defaultPickerValue={defaultView} defaultValue={selection}
        {minDate} {maxDate} showTime={clock} disabledDate={profile.disabled ? blockedDate : undefined}
        onChange={value => callbacks.push(['change', encode(value)])}
        onOpenChange={open => callbacks.push(['open', open])}
        onPickerValueChange={(value, info) => callbacks.push(['view', encode(value), info])}
        onPanelChange={(value, mode) => callbacks.push(['panel', encode(value), mode])} />
    {:else}
      <DatePicker {picker} defaultOpen defaultPickerValue={defaultView} pickerValue={controlledView}
        {minDate} {maxDate} disabledDate={profile.disabled ? blockedDate : undefined}
        onChange={value => callbacks.push(['change', encode(value)])}
        onOpenChange={open => callbacks.push(['open', open])}
        onPickerValueChange={(value, info) => callbacks.push(['view', encode(value), info])}
        onPanelChange={(value, mode) => callbacks.push(['panel', encode(value), mode])} />
    {/if}
  </ConfigProvider>
  <button type="button" onclick={() => { updated = true; }}>Update bounds</button>
  <output id="picker-bounds-callbacks">{JSON.stringify(callbacks)}</output>
</section>
