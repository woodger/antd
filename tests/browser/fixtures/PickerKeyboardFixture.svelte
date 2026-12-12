<script module lang="ts">
  export interface PickerKeyboardProfile {
    id: string;
    range?: boolean;
    mask?: boolean;
    textarea?: boolean;
    multiple?: boolean;
    showTime?: boolean;
    open?: boolean;
    time?: boolean;
    clock?: boolean;
    dateMode?: boolean;
    dateMember?: boolean;
    disabledStart?: boolean;
    acceptChanges?: boolean;
    reaction?: string;
    reactionWhen?: string;
    needConfirm?: boolean;
    prevent?: string;
    preserve?: boolean;
    validation?: boolean;
  }
</script>

<script lang="ts">
  import dayjs from 'dayjs';
  import { flushSync, type Snippet } from 'svelte';
  import {
    ConfigProvider, DatePicker, DatePickerTimePicker, RangePicker, TimePicker, TimeRangePicker, enUS
  } from '@woodger/antd';
  import type {
    DatePickerEditorContext, DatePickerFormatConfig, RangePickerPart, RangePickerValue
  } from '@woodger/antd';

  let { profile, native = false }: { profile: PickerKeyboardProfile; native?: boolean; } = $props();
  const first = dayjs('2024-06-19 15:26:37');
  const last = dayjs('2024-06-22 17:28:39');
  const replacement = dayjs('2024-06-25 15:26:37');
  const rangeReplacement = dayjs('2024-06-21 15:26:37');
  const pair: [typeof first, typeof first] = [first, last];
  const clockPair: [typeof first, typeof first] = [
    dayjs('2024-06-19 10:00:00'), dayjs('2024-06-19 18:00:00')
  ];
  const theme = { token: { motion: false } };
  let events = $state<unknown[][]>([]);
  let version = $state(0);
  let mounted = $state(true);
  let ownerValue = $state<typeof first>();
  let acceptedRange = $state.raw<RangePickerValue | null>();
  let controlledValue = $derived(profile.reaction === 'value' ? ownerValue ?? first : undefined);
  let controlledRange = $derived.by((): RangePickerValue | null | undefined => {
    if (profile.acceptChanges) return acceptedRange === undefined ? pair : acceptedRange;

    return profile.reaction === 'value' ? [ownerValue ?? first, last] : undefined;
  });
  let shortFormat = $state(false);
  let textFormat = $derived(shortFormat ? 'HH:mm' : profile.time ? 'HH:mm:ss'
    : profile.showTime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD');
  let format = $derived<string | DatePickerFormatConfig>(
    profile.mask ? { format: textFormat, type: 'mask' } : textFormat
  );
  let onKeyDown = $derived.by(() => {
    const receiverVersion = version;
    return (...args: [event: KeyboardEvent]) => recordKey('key', receiverVersion, args);
  });
  let common = $derived({
    onKeyDown, onkeydown: native ? onNativeKey : undefined, open: profile.open,
    format, class: 'probe-owner', name: 'chosen', showTime: profile.showTime,
    preserveInvalidOnBlur: profile.preserve,
    onChange: change, onCalendarChange: calendarChange, onOpenChange: openChange
  });

  function record(...event: unknown[]) {
    events = [...events, event];
  }

  function recordKey(name: 'key' | 'native', revision: number, args: [event: KeyboardEvent]) {
    const [event] = args;
    const input = event.currentTarget;
    if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) {
      throw new Error('Expected a keyboard event from the picker editor');
    }

    const validation: unknown[] = profile.validation
      ? [input.getAttribute('aria-invalid') === 'true'] : [];
    if (profile.validation && profile.range) {
      const editors = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        '#probe-start, #probe-end'
      );
      validation.push(Array.from(editors, editor => [
        editor.value, editor.getAttribute('aria-invalid') === 'true'
      ]));
    }
    record(name, event.key, input.id, input.localName, event.defaultPrevented, input.value,
      revision, args.length, event.isComposing, ...validation);
    if (event.key === profile.prevent) {
      event.preventDefault();
    }
    if (name === 'key') {
      reactToEvent(event.key);
    }
  }

  function onNativeKey(event: KeyboardEvent) {
    recordKey('native', version, [event]);
  }

  function change(_value: unknown, text: unknown) {
    record('change', text);
    reactToEvent('change');
  }

  /** Records the proposal before the controlled owner can accept it. */
  function changeDateRange(value: RangePickerValue | null, text: unknown) {
    change(value, text);
    if (profile.acceptChanges) acceptedRange = value;
  }

  /** Applies the configured owner reaction during the selected callback. */
  function reactToEvent(event: string) {
    if (event !== (profile.reactionWhen ?? 'change')) return;
    if (profile.reaction === 'replace') flushSync(() => { version = 1; });
    if (profile.reaction === 'remove') flushSync(() => { mounted = false; });
    if (profile.reaction === 'value') {
      flushSync(() => {
        ownerValue = profile.range ? rangeReplacement : replacement;
        version = 1;
      });
    }
    if (profile.reaction === 'format') {
      flushSync(() => {
        shortFormat = true;
        version = 1;
      });
    }
  }

  function calendarChange(
    _value: unknown, text: unknown, info: { range?: RangePickerPart; source?: string; }
  ) {
    record('calendar', text, info.range ?? null);
    if (profile.reactionWhen !== 'rollback') return;
    const initialTexts = profile.time ? ['10:00:00', '18:00:00'] : ['2024-06-19', '2024-06-22'];
    const initialText = Array.isArray(text)
      ? text[0] === initialTexts[0] && text[1] === initialTexts[1] : text === initialTexts[0];
    if (initialText) {
      reactToEvent('rollback');
    }
  }

  function openChange(open: boolean) {
    record('open', open);
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    record('submit');
  }
</script>

{#snippet panelRender(panel: Snippet)}
  <div id="probe-panel">{@render panel()}</div>
{/snippet}

{#snippet textarea({ attributes, register }: DatePickerEditorContext)}
  {@const { type, size, defaultValue, value, ...textareaAttributes } = attributes}
  <textarea {...textareaAttributes} {value} rows={2} {@attach register}></textarea>
{/snippet}

<ConfigProvider locale={enUS} {theme}>
  <main>
    <form id="probe-form" onsubmit={submit}>
      {#if profile.range && profile.time}
        {#if mounted}
          {#if profile.dateMode}
            <RangePicker {...common} picker="time" {panelRender}
              id={{ start: 'probe-start', end: 'probe-end' }} defaultValue={clockPair}
              needConfirm={profile.needConfirm}
              components={profile.textarea ? { input: textarea } : undefined}
              disabled={profile.disabledStart ? [true, false] : undefined} />
          {:else}
            <TimeRangePicker {...common} {panelRender}
              id={{ start: 'probe-start', end: 'probe-end' }} defaultValue={clockPair}
              needConfirm={profile.needConfirm}
              components={profile.textarea ? { input: textarea } : undefined}
              disabled={profile.disabledStart ? [true, false] : undefined} />
          {/if}
        {/if}
      {:else if profile.range}
        {#if mounted}
          <RangePicker {...common} {panelRender} id={{ start: 'probe-start', end: 'probe-end' }}
            value={controlledRange} defaultValue={controlledRange === undefined ? pair : undefined}
            components={profile.textarea ? { input: textarea } : undefined}
            onChange={changeDateRange}
            disabled={profile.disabledStart ? [true, false] : undefined} />
        {/if}
      {:else if profile.clock}
        {#if mounted}
          {#if profile.multiple}
            <TimePicker multiple {...common} {panelRender} id="probe-start" defaultValue={clockPair}
              previewValue={false} />
          {:else if profile.dateMode}
            <DatePicker {...common} picker="time" {panelRender} id="probe-start"
              defaultValue={clockPair[0]} />
          {:else if profile.dateMember}
            <DatePickerTimePicker {...common} {panelRender} id="probe-start"
              defaultValue={clockPair[0]} />
          {:else}
            <TimePicker {...common} {panelRender} id="probe-start" defaultValue={clockPair[0]}
              components={profile.textarea ? { input: 'textarea' } : undefined} />
          {/if}
        {/if}
      {:else if profile.multiple}
        <DatePicker multiple {...common} showTime={false} {panelRender} id="probe-start"
          defaultValue={pair} />
      {:else if mounted}
        <DatePicker {...common} {panelRender} id="probe-start"
          value={controlledValue} defaultValue={controlledValue === undefined ? first : undefined}
          picker={profile.time ? 'time' : undefined}
          components={profile.textarea ? { input: 'textarea' } : undefined} />
      {/if}
      <button id="probe-outside" type="button">Outside</button>
    </form>
    <button id="probe-replace" type="button" onclick={() => { version += 1; }}>
      Replace callback
    </button>
    <output id="probe-events" data-version={version}>{JSON.stringify(events)}</output>
  </main>
</ConfigProvider>
