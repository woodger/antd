<script module lang="ts">
  export interface PickerInputProfile {
    kind: 'date' | 'range' | 'time' | 'time-range' | 'clock' | 'clock-range' | 'datetime' | 'datetime-range';
    edit: 'partial' | 'valid' | 'erase' | 'erase-commit' | 'restore' | 'paste' | 'segment';
    reaction: string;
    endpoint?: 'start' | 'end';
    textarea?: boolean;
    mask?: boolean;
    allowEmpty?: boolean;
  }
</script>

<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync, untrack } from 'svelte';
  import { ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS }
    from '@woodger/antd';
  import type { DatePickerFormatConfig, RangePickerPart } from '@woodger/antd';

  let { profile }: { profile: PickerInputProfile; } = $props();
  const dates: [Dayjs, Dayjs] = [dayjs('2024-06-15T13:14:15'), dayjs('2024-06-23T19:24:25')];
  const rangeId = { start: 'draft-start', end: 'draft-end' };
  const theme = { token: { motion: false } };
  let revision = $state(0);
  let mounted = $state(true);
  let open = $state<boolean | undefined>(untrack(
    () => /^(hold|accept)-/.test(profile.reaction) ? false : undefined
  ));
  let updated = false;
  let events = $state<unknown[][]>([]);
  let format = $derived(fieldFormat(profile, revision));
  const callbacks = $derived(createCallbacks(revision));
  const common = $derived({
    ...callbacks, open, format, class: 'draft-picker', allowClear: false,
    components: profile.textarea ? { input: 'textarea' as const } : undefined
  });

  /** Uses an incompatible spelling after the owner changes format during opening. */
  function fieldFormat(profile: PickerInputProfile, revision: number): string | DatePickerFormatConfig {
    const time = profile.kind.startsWith('time') || profile.kind.startsWith('clock');
    const datetime = profile.kind.startsWith('datetime');
    const source = time ? 'HH:mm:ss' : datetime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD';
    const replacement = time ? 'HH.mm.ss' : 'DD/MM/YYYY';
    const format = revision > 0 && profile.reaction === 'format-on-open' ? replacement : source;
    return profile.mask ? { format, type: 'mask' } : format;
  }

  /** Runs the selected owner update synchronously within its public callback. */
  function changeOwner(boundary: 'open' | 'calendar') {
    if (updated || !profile.reaction.endsWith('-on-' + boundary)) return;

    updated = true;
    if (profile.reaction === 'swap-remove-on-open') {
      flushSync(() => { revision++; });
      flushSync(() => { mounted = false; });
      return;
    }
    flushSync(() => {
      revision++;
      if (profile.reaction === 'accept-on-open') open = true;
      if (profile.reaction.startsWith('remove-')) mounted = false;
    });
  }

  /** Keeps the editor identity even when native blur is delivered on removal. */
  function identify(target: EventTarget | null) {
    return target instanceof Element ? target.id || target.localName : null;
  }

  /** Retains the dates and milliseconds hidden by a field's format. */
  function encoded(value: Dayjs | (Dayjs | null)[] | null) {
    if (Array.isArray(value)) {
      return value.map(date => date?.format('YYYY-MM-DDTHH:mm:ss.SSS') ?? null);
    }
    return value?.format('YYYY-MM-DDTHH:mm:ss.SSS') ?? null;
  }

  /** Associates all observed callbacks with their installed owner revision. */
  function createCallbacks(ownerRevision: number) {
    type Value = Dayjs | (Dayjs | null)[] | null;
    type Info = { range?: RangePickerPart; source?: 'date' | 'time'; };
    return {
      // Identifies the endpoint that owns the editor focus.
      onFocus(event: FocusEvent, info?: Info) {
        events.push(['focus', ownerRevision, identify(event.target), info?.range ?? null]);
      },
      // Captures any connected native blur during the owner update.
      onBlur(event: FocusEvent, info?: Info) {
        events.push(['blur', ownerRevision, identify(event.target), info?.range ?? null]);
      },
      // The owner can update, hold the controlled panel closed, or remove the picker.
      onOpenChange(next: boolean) {
        events.push(['open', ownerRevision, next]);
        if (next) changeOwner('open');
      },
      // Captures the unconfirmed draft, including the value hidden by the editor text.
      onCalendarChange(next: Value, text: string | string[], info: Info) {
        events.push([
          'calendar', ownerRevision, encoded(next), text, info.range ?? null, info.source ?? null
        ]);
        changeOwner('calendar');
      },
      // An edit alone must not commit the final value.
      onChange(next: Value, text: string | string[] | null) {
        events.push(['change', ownerRevision, encoded(next), text]);
      }
    };
  }
</script>

<ConfigProvider {theme} locale={enUS}>
  {#if mounted}
    {#if profile.kind === 'range' || profile.kind === 'datetime-range'}
      <RangePicker {...common} id={rangeId} value={dates}
        allowEmpty={profile.allowEmpty} showTime={profile.kind === 'datetime-range'} />
    {:else if profile.kind === 'clock-range'}
      <DatePicker.RangePicker {...common} id={rangeId} picker="time" value={dates} />
    {:else if profile.kind === 'time-range'}
      <TimeRangePicker {...common} id={rangeId} value={dates} allowEmpty={profile.allowEmpty} />
    {:else if profile.kind === 'time'}
      <TimePicker {...common} id="draft-start" value={dates[0]} />
    {:else}
      <DatePicker {...common} id="draft-start" picker={profile.kind === 'clock' ? 'time' : 'date'}
        showTime={profile.kind === 'datetime'} value={dates[0]} />
    {/if}
  {/if}
  <output id="draft-events">{JSON.stringify(events)}</output>
  <output id="draft-revision">{revision}</output>
</ConfigProvider>
