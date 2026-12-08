<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync } from 'svelte';
  import { ConfigProvider, DatePicker, RangePicker, TimeRangePicker, enUS } from '@woodger/antd';
  import { opaqueDate, opaquePickerAdapter, type OpaquePickerDate } from './opaque-picker-date-adapter';
  import {
    pickerRangeEditorProfiles, rangeEditorDates, rangeEditorFormat
  } from '../picker/picker-range-editor-actions-driver';

  type EditorDate = Dayjs | OpaquePickerDate;
  type Pair<T> = [T | null, T | null];
  const name = new URLSearchParams(location.search).get('profile');
  const profile = pickerRangeEditorProfiles.find(item => item.id === name) ?? pickerRangeEditorProfiles[0];
  const [first, last] = rangeEditorDates(profile);
  const initial: Pair<Dayjs> = [first ? dayjs(first) : null, last ? dayjs(last) : null];
  const replacement: Pair<Dayjs> = [dayjs('2024-06-23T00:00:00Z'), dayjs('2024-06-27T00:00:00Z')];
  const Generated = DatePicker.generatePicker(opaquePickerAdapter);
  const id = { start: 'range-edit-start', end: 'range-edit-end' };
  const format = rangeEditorFormat(profile);
  const theme = { token: { motion: false } };
  let accepted = $state.raw(initial);
  let open = $state(profile.visibility === undefined ? undefined : profile.visibility !== 'closed');
  let mounted = $state(true);
  let events = $state<unknown[][]>([]);
  const generatedValue = $derived<Pair<OpaquePickerDate>>([
    accepted[0] ? opaqueDate(accepted[0].toISOString()) : null,
    accepted[1] ? opaqueDate(accepted[1].toISOString()) : null
  ]);

  /** Records the calendar fields, including precision that the editor format may hide. */
  function iso(date: EditorDate | null | undefined) {
    if (!date) return null;
    if (dayjs.isDayjs(date)) return date.toISOString();

    const value = new Date(date.stamp);
    return value.toISOString();
  }

  /** Preserves empty endpoints in the event arguments. */
  function encode(pair: Pair<EditorDate> | null) {
    return pair?.map(iso) ?? null;
  }

  /** Creates a new owner value for either the Dayjs or generated field. */
  function acceptedPair(pair: Pair<EditorDate> | null): Pair<Dayjs> {
    const [start, end] = encode(pair) ?? [null, null];
    return [start ? dayjs(start) : null, end ? dayjs(end) : null];
  }

  /** Uses the typed start date when restricting the end of the range. */
  function disabledDate(date: EditorDate, { from }: { from?: EditorDate }) {
    const eligibleContext = profile.restricted === 'start'
      || iso(from)?.startsWith('2024-06-21');
    return Boolean(eligibleContext && iso(date)?.startsWith('2024-06-24'));
  }

  /** Restricts the clock end once the current start contributes its draft time. */
  function disabledTime(_date: Dayjs, endpoint: 'start' | 'end', { from }: { from?: Dayjs | null }) {
    const restricted = endpoint === 'end' && from?.format('HH:mm') === '14:45';
    return restricted ? { disabledHours: () => [20] } : {};
  }

  /** Records the endpoint the calendar attributed to the draft update. */
  function calendarChange(pair: Pair<EditorDate>, text: [string, string], info: object) {
    events.push(['calendar', encode(pair), text, info]);
  }

  /** Applies the chosen owner response before the keyboard action completes. */
  function change(pair: Pair<EditorDate> | null, text: [string, string] | null) {
    events.push(['change', encode(pair), text]);
    if (profile.owner === undefined && profile.visibility !== 'close-on-change') {
      accepted = acceptedPair(pair);
      return;
    }

    flushSync(() => {
      if (profile.owner === 'replace') accepted = replacement;
      if (profile.owner === 'remove') mounted = false;
      if (profile.visibility === 'close-on-change') open = false;
    });
  }

  /** Lets controlled visibility settle synchronously inside the request. */
  function openChange(next: boolean) {
    events.push(['open', next]);
    if (!next && profile.visibility === 'close-on-request') flushSync(() => { open = false; });
  }

  /** Captures the initiating editor even when the action changes its owner or focus. */
  function keyDown(event: KeyboardEvent) {
    const editor = event.currentTarget as HTMLInputElement | HTMLTextAreaElement;
    events.push(['key', event.key, editor.id, editor.value, event.defaultPrevented]);
    if (profile.textarea && event.key === 'Enter') event.preventDefault();
  }

  /** Records the actual editor reached by focus, including a rejected transient move. */
  function recordFocus(kind: 'focus' | 'blur', event: FocusEvent, { range }: { range: string }) {
    const editor = event.currentTarget;
    if (!(editor instanceof HTMLInputElement || editor instanceof HTMLTextAreaElement)) return;

    const related = event.relatedTarget;
    events.push([kind, range, editor.id, editor.value, related instanceof Element ? related.id : null]);
  }

  const shared = $derived({
    id, open, format, defaultOpen: true, allowClear: false, allowEmpty: profile.allowEmpty,
    disabled: profile.disabled, order: profile.order, needConfirm: profile.needConfirm,
    preserveInvalidOnBlur: profile.preserve,
    components: profile.textarea ? { input: 'textarea' as const } : undefined,
    renderExtraFooter: profile.panelFocus ? rangeEditorPanelControl : undefined,
    onFocus: profile.focusEvents ? (event: FocusEvent, info: { range: string }) =>
      recordFocus('focus', event, info) : undefined,
    onBlur: profile.focusEvents ? (event: FocusEvent, info: { range: string }) =>
      recordFocus('blur', event, info) : undefined,
    onChange: change, onCalendarChange: calendarChange, onOpenChange: openChange,
    onKeyDown: keyDown, onOk: () => events.push(['ok'])
  });
</script>

{#snippet rangeEditorPanelControl()}
  <button id="range-edit-panel" type="button">Panel control</button>
{/snippet}

<section id="picker-range-editor-actions">
  <ConfigProvider locale={enUS} {theme}>
    {#if mounted}
      <div id="range-edit-host">
        {#if profile.mode === 'clock'}
          <TimeRangePicker {...shared} value={accepted}
            disabledTime={profile.restricted ? disabledTime : undefined} />
        {:else if profile.mode === 'clock-alias'}
          <DatePicker.RangePicker {...shared} picker="time" value={accepted} />
        {:else if profile.mode === 'generated'}
          <Generated.RangePicker {...shared} value={generatedValue}
            disabledDate={profile.restricted ? disabledDate : undefined} />
        {:else}
          <RangePicker {...shared} value={accepted} showTime={profile.mode === 'datetime'}
            disabledDate={profile.restricted ? disabledDate : undefined} />
        {/if}
      </div>
    {/if}
    <button id="range-edit-next" type="button">Next control</button>
    <button id="range-edit-close" type="button" onclick={() => { open = false; }}>Close</button>
  </ConfigProvider>
  <output hidden id="range-edit-model">{JSON.stringify(encode(accepted))}</output>
  <output hidden id="range-edit-events">{JSON.stringify(events)}</output>
</section>

<style>
  #range-edit-next {
    position: fixed;
    top: 24px;
    right: 24px;
  }
</style>
