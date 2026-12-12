<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync } from 'svelte';
  import { ConfigProvider, DatePicker, generatePicker, enUS } from '@woodger/antd';
  import { opaqueDate, opaquePickerAdapter, type OpaquePickerDate } from './opaque-picker-date-adapter';
  import {
    pickerEditorSubmissions, submissionFormat, submissionInitial, submissionReplacement
  } from '../picker/picker-editor-submission-driver';

  const id = new URLSearchParams(location.search).get('profile');
  const profile = pickerEditorSubmissions.find(item => item.id === id) ?? pickerEditorSubmissions[0];
  const initial = profile.empty ? null : dayjs(submissionInitial);
  const replacement = dayjs(submissionReplacement);
  const format = submissionFormat(profile);
  const Generated = generatePicker(opaquePickerAdapter);
  const theme = { token: { motion: false } };
  let open = $state(profile.visibility === undefined ? undefined : profile.visibility !== 'closed');
  let mounted = $state(true);
  let accepted = $state.raw(initial);
  let events = $state<unknown[][]>([]);
  const value = $derived(profile.owner === 'uncontrolled' ? undefined : accepted);
  const generatedValue = $derived(value ? opaqueDate(value.toISOString()) : value);

  /** Records the complete value even when the display format hides part of it. */
  function dateText(date: Dayjs | OpaquePickerDate | null | undefined) {
    if (!date) return null;
    if (dayjs.isDayjs(date)) return date.toISOString();

    const value = new Date(date.stamp);
    return value.toISOString();
  }

  /** Records both the draft and a subsequent return to the owner's value. */
  function calendarChange(date: Dayjs | OpaquePickerDate | null, text: string, info: object) {
    const iso = dateText(date);
    events.push(['calendar', iso, text, info]);
    if (profile.onRollback === 'unmount' && iso === dateText(initial)) mounted = false;
  }

  /** Applies the owner's response while the keyboard submission is still running. */
  function change(date: Dayjs | OpaquePickerDate | null, text: string) {
    const iso = dateText(date);
    events.push(['change', iso, text]);
    if (profile.owner === undefined && profile.visibility !== 'close-on-change') return;

    flushSync(() => {
      if (profile.owner === 'accept') accepted = iso ? dayjs(iso) : null;
      if (profile.owner === 'replace') accepted = replacement;
      if (profile.owner === 'clone') accepted = initial?.clone() ?? null;
      if (profile.owner === 'unmount') mounted = false;
      if (profile.visibility === 'close-on-change') open = false;
    });
  }

  /** Lets the owner apply close or replace props during the request. */
  function openChange(next: boolean) {
    events.push(['open', next]);
    if (next || !profile.onClose && profile.visibility !== 'close-on-request') return;

    flushSync(() => {
      if (profile.visibility === 'close-on-request') open = false;
      if (profile.onClose === 'replace') accepted = replacement;
      if (profile.onClose === 'unmount') mounted = false;
    });
  }

  /** Reports the editor contents at the moment the public key callback runs. */
  function keyDown(event: KeyboardEvent) {
    const editor = event.currentTarget as HTMLInputElement | HTMLTextAreaElement;
    events.push(['key', event.key, editor.value, event.defaultPrevented]);
    if (profile.kind === 'textarea' && event.key === 'Enter') event.preventDefault();
  }

  /** Rejects the later parsed date while the first draft remains eligible. */
  function disabledDate(date: Dayjs | OpaquePickerDate) {
    return dateText(date)?.startsWith('2024-06-24') ?? false;
  }

  const common = $derived({
    id: 'submission-input', defaultOpen: true, open, format, allowClear: profile.allowClear ?? false,
    needConfirm: profile.confirm, preserveInvalidOnBlur: profile.preserve,
    disabledDate: profile.edit === 'blocked' ? disabledDate : undefined,
    onCalendarChange: calendarChange, onChange: change, onOpenChange: openChange,
    onKeyDown: keyDown, onOk: () => events.push(['ok']), onClear: () => events.push(['clear'])
  });
</script>

<style>
  #submission-next {
    position: fixed;
    top: 24px;
    right: 24px;
  }
</style>

<section id="picker-editor-submission-fixture">
  <ConfigProvider locale={enUS} {theme}>
    {#if mounted}
      <div id="submission-host">
        {#if profile.kind === 'generated'}
          <Generated {...common} value={generatedValue} />
        {:else}
          <DatePicker {...common} {value} defaultValue={initial}
            picker={profile.kind === 'week' || profile.kind === 'year' ? profile.kind : 'date'}
            showTime={profile.kind === 'datetime'}
            components={profile.kind === 'textarea' ? { input: 'textarea' } : undefined} />
        {/if}
      </div>
    {/if}
    <button id="submission-next" type="button">Next control</button>
    <button id="submission-close" type="button" onclick={() => { open = false; }}>Close</button>
  </ConfigProvider>
  <output id="submission-events" hidden>{JSON.stringify(events)}</output>
  <output id="submission-value" hidden>{JSON.stringify(dateText(value))}</output>
</section>
