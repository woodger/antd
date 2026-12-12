<script lang="ts">
  import {
    ConfigProvider, DatePicker, generatePicker, RangePicker, TimePicker, TimeRangePicker, enUS,
    type RangePickerValue
  } from '@woodger/antd';
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync } from 'svelte';
  import {
    opaqueDate, opaquePickerAdapter, readOpaqueDate, type OpaquePickerDate
  } from './opaque-picker-date-adapter';
  import { pickerInvalidValueProfiles } from '../picker/picker-invalid-value-driver';

  const query = new URLSearchParams(location.search);
  const profile = pickerInvalidValueProfiles.find(item => item.id === query.get('profile'))
    ?? pickerInvalidValueProfiles[0];
  const first = dayjs('2024-06-12T08:00:00');
  const last = dayjs('2024-06-25T16:00:00');
  const invalid = dayjs(Number.NaN);
  const defaults: [Dayjs, Dayjs] = [first, last];
  const validPair: RangePickerValue = [first.add(2, 'day'), last.add(1, 'day')];
  const pair: RangePickerValue = [
    profile.invalid === 'start' ? invalid : validPair[0],
    profile.emptyEnd ? null : profile.invalid === 'end' ? invalid : validPair[1]
  ];
  const rangePresets = [
    { label: 'Use preset', value: profile.emptyEnd ? () => pair : pair },
    { label: 'Use valid preset', value: validPair }
  ];
  const scalarPresets = [
    { label: 'Use preset', value: pair[0] ?? invalid },
    { label: 'Use valid preset', value: validPair[0] ?? first }
  ];
  const rangeView = profile.unpinned ? undefined : defaults;
  const scalarView = profile.unpinned ? undefined : first;
  const theme = { token: { motion: false } };
  const Generated = generatePicker(opaquePickerAdapter);
  const opaqueFirst = opaqueDate('2024-06-12T08:00:00Z');
  const opaqueLast = opaqueDate('2024-06-25T16:00:00Z');
  const opaqueDefaults: [OpaquePickerDate, OpaquePickerDate] = [opaqueFirst, opaqueLast];
  const invalidOpaque = opaqueDate('invalid');
  const opaquePair: RangePickerValue<OpaquePickerDate> = [
    opaqueDate('2024-06-14T08:00:00Z'), invalidOpaque
  ];
  const opaquePresets = [{ label: 'Use preset', value: opaquePair }];
  const events = $state<unknown[][]>([]);
  let mounted = $state(true);
  let ownerValue = $state.raw<RangePickerValue>(defaults);

  /** Distinguishes invalid adapter values from intentionally empty endpoints. */
  function recordValue(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(recordValue);
    if (dayjs.isDayjs(value)) return value.isValid() ? value.format('YYYY-MM-DD HH:mm:ss') : 'invalid';
    if (value && typeof value === 'object' && 'stamp' in value && typeof value.stamp === 'number') {
      const date = readOpaqueDate({ stamp: value.stamp });
      return Number.isFinite(date.getTime())
        ? date.toISOString().slice(0, 19).replace('T', ' ') : 'invalid';
    }
    return null;
  }

  /** Records whether the application is asked to validate an invalid date. */
  function disabledDate(date: Dayjs | OpaquePickerDate) {
    if (recordValue(date) === 'invalid') {
      const ledger = document.getElementById('invalid-picker-events');
      if (ledger) {
        ledger.dataset.invalidConstraints = String(Number(ledger.dataset.invalidConstraints ?? 0) + 1);
      }
    }
    const excluded = validPair[profile.range ? 1 : 0];
    return Boolean(profile.excludeCandidate && dayjs.isDayjs(date) && date.isSame(excluded));
  }

  /** The draft event can synchronously dispose the picker before final validation. */
  function onCalendarChange(next: unknown, text: string | string[], info: object) {
    events.push(['calendar', recordValue(next), text, 'range' in info ? info.range : null]);
    if (profile.unmount) flushSync(() => { mounted = false; });
  }

  function onChange(next: unknown, text?: string | string[] | null) {
    events.push(['change', recordValue(next), text]);
  }

  function onOpenChange(open: boolean) {
    events.push(['open', open]);
  }

  function formatDate(date: Dayjs) {
    return date.isValid() ? date.format('YYYY-MM-DD')
      : profile.customFormat === 'empty' ? '' : 'Unavailable';
  }

  function formatOpaqueDate(date: OpaquePickerDate) {
    return opaquePickerAdapter.isValidate(date)
      ? opaquePickerAdapter.locale.format('en_US', date, 'YYYY-MM-DD') : 'Unavailable';
  }

  const shared = {
    defaultOpen: !profile.replaceValue, needConfirm: true,
    inputReadOnly: profile.readOnly,
    disabledDate, onCalendarChange, onChange, onOpenChange
  };
</script>

<section id="picker-invalid-value-fixture">
  <ConfigProvider {theme} locale={enUS}>
    {#if profile.replaceValue}
      <button type="button" onclick={() => { ownerValue = pair; }}>Replace value</button>
    {/if}
    {#if mounted}
      <section id="invalid-picker-host">
        {#if profile.generated}
          <Generated.RangePicker {...shared} order={false} defaultValue={opaqueDefaults}
            defaultPickerValue={opaqueDefaults} format={formatOpaqueDate} presets={opaquePresets} />
        {:else if profile.range && profile.clock}
          <TimeRangePicker {...shared} order={false} defaultValue={defaults}
            defaultPickerValue={rangeView} presets={rangePresets} />
        {:else if profile.range}
          <RangePicker {...shared} order={false} defaultValue={defaults}
            value={profile.replaceValue ? ownerValue : undefined} defaultPickerValue={rangeView}
            presets={rangePresets} picker={profile.picker}
            showTime={profile.datetime} allowEmpty={profile.emptyEnd ? [false, true] : undefined}
            disabled={profile.disabledStart ? [true, false] : undefined}
            format={profile.customFormat ? formatDate : undefined} />
        {:else if profile.multiple && profile.clock}
          <TimePicker {...shared} multiple defaultValue={[first, last]}
            defaultPickerValue={scalarView} presets={scalarPresets} />
        {:else if profile.multiple}
          <DatePicker {...shared} multiple defaultValue={[first, last]}
            defaultPickerValue={scalarView} presets={scalarPresets} />
        {:else if profile.clock}
          <TimePicker {...shared} defaultValue={first}
            defaultPickerValue={scalarView} presets={scalarPresets} />
        {:else}
          <DatePicker {...shared} defaultValue={first} format={profile.customFormat ? formatDate : undefined}
            value={profile.replaceValue ? ownerValue[0] : undefined}
            defaultPickerValue={scalarView} presets={scalarPresets} />
        {/if}
      </section>
    {/if}
  </ConfigProvider>
  <output id="invalid-picker-events" hidden>{JSON.stringify(events)}</output>
</section>
