<script module lang="ts">
  export interface PickerBlurProfile {
    kind: 'date' | 'datetime' | 'range' | 'datetime-range' | 'time' | 'time-range' | 'clock' | 'clock-range';
    edit: 'valid' | 'invalid' | 'erase' | 'none' | 'mask' | 'invalid-after-valid' | 'erase-after-valid';
    gesture: 'focus' | 'pointer' | 'return' | 'body-pointer';
    control?: 'hold' | 'accept' | 'closed';
    reaction?: 'swap-blur' | 'remove-blur' | 'swap-close' | 'remove-close'
      | 'remove-change' | 'reject-change' | 'remove-rollback' | 'accept-blur'
      | 'refocus-blur' | 'format-close';
    confirm?: boolean;
    preserve?: boolean;
    both?: boolean;
    endpoint?: 'start' | 'end';
    textarea?: boolean;
    empty?: boolean;
  }
</script>

<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync, untrack } from 'svelte';
  import { ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS }
    from '@woodger/antd';
  import type { DatePickerFormatConfig, RangePickerPart } from '@woodger/antd';

  let { profile }: { profile: PickerBlurProfile } = $props();
  const start = dayjs('2024-06-15T13:14:15.123');
  const end = dayjs('2024-06-23T19:24:25.789');
  const rangeId = { start: 'blur-start', end: 'blur-end' };
  const theme = { token: { motion: false } };
  type Pair = [Dayjs | null, Dayjs | null];
  type Value = Dayjs | Pair | null;
  type Info = { range?: RangePickerPart; source?: 'date' | 'time' };
  let model = $state.raw<Value>(untrack(() => {
    if (profile.kind.endsWith('range')) return profile.empty ? [null, null] : [start, end];
    return profile.empty ? null : start;
  }));
  const pair = $derived(Array.isArray(model) ? model : null);
  const date = $derived(Array.isArray(model) ? null : model);
  let open = $state<boolean | undefined>(untrack(
    () => profile.control === 'closed' ? false : profile.control ? true : undefined
  ));
  let revision = $state(0);
  let mounted = $state(true);
  let events = $state<unknown[][]>([]);
  let updated = false;
  let calendarChanges = 0;
  const callbacks = $derived(createCallbacks(revision));
  const format = $derived(fieldFormat(profile, revision));
  const common = $derived({
    ...callbacks, open, format, defaultOpen: true, class: 'blur-picker', allowClear: false,
    needConfirm: profile.confirm ?? false, preserveInvalidOnBlur: profile.preserve,
    components: profile.textarea ? { input: 'textarea' as const } : undefined
  });

  /** The close callback can install a different format before the draft is submitted. */
  function fieldFormat(profile: PickerBlurProfile, revision: number): string | DatePickerFormatConfig {
    const time = profile.kind.startsWith('time') || profile.kind.startsWith('clock');
    const datetime = profile.kind.startsWith('datetime');
    const pattern = time ? 'HH:mm:ss' : datetime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD';
    if (revision > 0 && profile.reaction === 'format-close') {
      return time ? 'HH.mm.ss' : datetime ? 'DD/MM/YYYY HH:mm:ss' : 'DD/MM/YYYY';
    }
    return profile.edit === 'mask' ? { format: pattern, type: 'mask' } : pattern;
  }
  /** Keeps the actual related target in the focus ledger. */
  function identify(target: EventTarget | null) {
    return target instanceof Element ? target.id || target.localName : null;
  }
  /** Includes the date and precision that may be hidden by the editor format. */
  function encode(value: Value): string | (string | null)[] | null {
    const pattern = 'YYYY-MM-DDTHH:mm:ss.SSS';
    return Array.isArray(value) ? value.map(date => date?.format(pattern) ?? null)
      : value?.format(pattern) ?? null;
  }
  /** Runs the selected owner update at its observed callback. */
  function updateOwner(boundary: 'blur' | 'close' | 'change' | 'rollback') {
    if (updated || !profile.reaction?.endsWith('-' + boundary)) return;
    updated = true;
    const reaction = profile.reaction;
    if (reaction === 'refocus-blur') {
      const endpoint = profile.both ? 'end' : profile.endpoint ?? 'start';
      queueMicrotask(() => document.getElementById('blur-' + endpoint)?.focus());
      return;
    }
    flushSync(() => {
      revision++;
      if (reaction === 'accept-blur') open = false;
      if (reaction.startsWith('remove-')) mounted = false;
    });
  }
  /** Records the revision of the installed handler for each public event. */
  function createCallbacks(ownerRevision: number) {
    return {
      onFocus(event: FocusEvent, info?: Info) {
        events.push([
          'focus', ownerRevision, identify(event.target), info?.range ?? null,
          identify(event.relatedTarget)
        ]);
      },
      onBlur(event: FocusEvent, info?: Info) {
        events.push([
          'blur', ownerRevision, identify(event.target), info?.range ?? null,
          identify(event.relatedTarget)
        ]);
        updateOwner('blur');
      },
      onOpenChange(next: boolean) {
        events.push(['open', ownerRevision, next]);
        if (!next) {
          updateOwner('close');
          if (profile.control === 'accept' && open) flushSync(() => { open = false; });
        }
      },
      onCalendarChange(next: Value, text: string | string[], info: Info) {
        events.push([
          'calendar', ownerRevision, encode(next), text, info.range ?? null, info.source ?? null
        ]);
        calendarChanges++;
        if (calendarChanges === 2 && profile.reaction === 'remove-rollback') {
          updateOwner('rollback');
        }
      },
      onChange(next: Value, text: string | string[] | null) {
        events.push(['change', ownerRevision, encode(next), text]);
        if (profile.reaction === 'remove-change') updateOwner('change');
        else if (profile.reaction !== 'reject-change') model = next;
      }
    };
  }
</script>

<ConfigProvider {theme} locale={enUS}>
  <button type="button" id="blur-outside">Outside</button>
  <div id="blur-surface">Other content</div>
  {#if mounted}
    {#if profile.kind === 'range' || profile.kind === 'datetime-range'}
      <RangePicker {...common} id={rangeId} value={pair}
        showTime={profile.kind === 'datetime-range'} />
    {:else if profile.kind === 'clock-range'}
      <DatePicker.RangePicker {...common} id={rangeId} picker="time" value={pair} />
    {:else if profile.kind === 'time-range'}
      <TimeRangePicker {...common} id={rangeId} value={pair} />
    {:else if profile.kind === 'time'}
      <TimePicker {...common} id="blur-start" value={date} />
    {:else}
      <DatePicker {...common} id="blur-start" picker={profile.kind === 'clock' ? 'time' : 'date'}
        showTime={profile.kind === 'datetime'} value={date} />
    {/if}
  {/if}
  <output id="blur-events">{JSON.stringify(events)}</output>
  <output id="blur-model">{JSON.stringify(encode(model))}</output>
  <output id="blur-revision">{revision}</output>
</ConfigProvider>
