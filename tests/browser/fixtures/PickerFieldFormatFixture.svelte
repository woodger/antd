<script module lang="ts">
  import reference from '../../reference/ant-design-picker-field-format-reference.json';

  export type PickerFieldFormatProfile = typeof reference.samples[number]['profile'];
</script>

<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import {
    ConfigProvider, DatePicker, TimePicker, TimeRangePicker, enUS,
    type DatePickerFormat, type DatePickerProps
  } from '@woodger/antd';

  let { profile }: { profile: PickerFieldFormatProfile; } = $props();
  const first = dayjs(reference.reference.initial);
  const pair: [Dayjs, Dayjs] = [first, dayjs(reference.reference.final)];
  const theme = { hashed: false, token: { motion: false } };
  let updated = $state(false);
  let events = $state<Array<[string] | [string, boolean]>>([]);
  let changes = $state<(string | string[] | null)[]>([]);
  let picker = $derived(pickerMode(profile.picker));
  let format = $derived(resolveFormat(updated ? profile.update : profile.format));
  let localeLang = $derived(updated ? profile.updateLocaleLang ?? profile.localeLang
    : profile.localeLang);
  let locale = $derived(localeLang ? { lang: localeLang } : undefined);
  let common = $derived({
    format,
    locale,
    inputReadOnly: profile.inputReadOnly,
    onOpenChange: (open: boolean) => events.push(['open', open]),
    onCalendarChange: () => events.push(['calendar']),
    onChange: (_value: unknown, text: string | string[] | null) => {
      events.push(['change']);
      changes.push(text);
    }
  });
  const id = { start: 'format-start', end: 'format-end' };

  function pickerMode(value?: string): DatePickerProps['picker'] {
    switch (value) {
      case 'date':
      case 'time':
      case 'week':
      case 'month':
      case 'quarter':
      case 'year':
        return value;
    }
  }

  function display(value: Dayjs) {
    return 'Review cutoff ' + value.format('YYYY-MM-DD HH:mm:ss');
  }

  /** The capture uses a marker for the same display callback in both frameworks. */
  function formatPart(text: string): DatePickerFormat {
    return text === '@display' ? display : text;
  }

  function resolveFormat(value: PickerFieldFormatProfile['format']): DatePickerProps['format'] {
    if (Array.isArray(value)) return value.map(formatPart);
    if (typeof value === 'string') return formatPart(value);
    if (value) return { format: value.format, type: value.type === 'mask' ? 'mask' : undefined };
  }
</script>

<ConfigProvider {theme} locale={enUS}>
  <div id="format-fields">
    {#if profile.owner === 'range'}
      {#if picker === 'time'}
        <DatePicker.RangePicker {...common} {id} {picker} value={pair} />
      {:else}
        <DatePicker.RangePicker {...common} {id} {picker} value={pair}
          showTime={profile.showTime} />
      {/if}
    {:else if profile.owner === 'time-range'}
      <TimeRangePicker {...common} {id} value={pair} />
    {:else if profile.owner === 'time'}
      {#if profile.multiple}
        <TimePicker {...common} id="format-start" multiple value={pair} />
      {:else}
        <TimePicker {...common} id="format-start" value={first} />
      {/if}
    {:else if profile.multiple}
      <DatePicker {...common} id="format-start" multiple value={pair} />
    {:else}
      <DatePicker {...common} id="format-start" {picker} value={first} showTime={profile.showTime} />
    {/if}
  </div>
  <output id="format-events">{JSON.stringify(events)}</output>
  {#if profile.edit}
    <output id="format-changes">{JSON.stringify(changes)}</output>
  {/if}
  <button id="format-update" type="button" onclick={() => { updated = true; }}>Update format</button>
</ConfigProvider>
