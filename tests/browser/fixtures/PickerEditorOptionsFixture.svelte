<script module lang="ts">
  export interface PickerEditorOptionsProfile {
    id: string;
    kind: string;
    multiple?: boolean;
    showTime?: boolean;
    disabled?: boolean | boolean[];
    defaults?: boolean;
    textarea?: boolean;
  }
</script>

<script lang="ts">
  import {
    DatePicker, RangePicker, TimePicker, TimeRangePicker, generatePicker,
    type DatePickerEditorContext, type RangePickerInfo
  } from '@woodger/antd';
  import { opaquePickerAdapter } from './opaque-picker-date-adapter';

  type EditorFocusInfo = RangePickerInfo | Record<string, never>;

  let { profile, native = false, generated = false }: {
    profile: PickerEditorOptionsProfile;
    native?: boolean;
    generated?: boolean;
  } = $props();

  const Picker = generatePicker(opaquePickerAdapter);
  let updated = $state(false);
  let events = $state<Array<[string, string | boolean | null]>>([]);
  let disabled = $derived(profile.disabled === true);
  let rangeDisabled = $derived.by((): boolean | [boolean, boolean] => {
    if (Array.isArray(profile.disabled)) {
      return [Boolean(profile.disabled[0]), Boolean(profile.disabled[1])];
    }
    return disabled;
  });
  let options = $derived(updated || !profile.defaults ? {
    autoFocus: true,
    tabIndex: updated ? 2 : 4,
    autoComplete: updated ? 'off' as const : 'bday' as const
  } : {});
  const nativeOptions = { autofocus: false, tabindex: 0, autocomplete: 'off' } as const;
  let common = $derived({
    ...options, ...(native ? nativeOptions : {}), onOpenChange: reportOpen
  });
  const rangeId = { start: 'start', end: 'end' };

  function reportFocus(_event: Event, info?: EditorFocusInfo) {
    events.push(['focus', info?.range ?? null]);
  }

  function reportBlur(_event: Event, info?: EditorFocusInfo) {
    events.push(['blur', info?.range ?? null]);
  }

  function reportOpen(open: boolean) {
    events.push(['open', open]);
  }

  function update() {
    events = [];
    updated = true;
  }
</script>

{#snippet textarea({ attributes, register }: DatePickerEditorContext)}
  {@const { type, size, defaultValue, value, ...rest } = attributes}
  <textarea {...rest} {value} {@attach register}></textarea>
{/snippet}

<div id="editors">
  {#if profile.kind === 'range'}
    {#if generated}
      <Picker.RangePicker {...common} id={rangeId} disabled={rangeDisabled}
        onFocus={reportFocus} onBlur={reportBlur} />
    {:else}
      <RangePicker {...common} id={rangeId} disabled={rangeDisabled}
        onFocus={reportFocus} onBlur={reportBlur}
        components={profile.textarea ? { input: textarea } : undefined} />
    {/if}
  {:else if profile.kind === 'time-range'}
    <TimeRangePicker {...common} id={rangeId} disabled={rangeDisabled}
      onFocus={reportFocus} onBlur={reportBlur} />
  {:else if profile.kind === 'time'}
    {#if profile.multiple}
      <TimePicker multiple {...common} id="start" {disabled}
        onFocus={reportFocus} onBlur={reportBlur} />
    {:else}
      <TimePicker {...common} id="start" {disabled} onFocus={reportFocus} onBlur={reportBlur} />
    {/if}
  {:else if profile.multiple}
    <DatePicker multiple {...common} id="start" {disabled}
      onFocus={reportFocus} onBlur={reportBlur} />
  {:else}
    <DatePicker {...common} id="start" {disabled} picker={profile.kind === 'date-time' ? 'time' : 'date'}
      showTime={profile.showTime} onFocus={reportFocus} onBlur={reportBlur} />
  {/if}
</div>
<output id="events">{JSON.stringify(events)}</output>
<button id="update" type="button" onclick={update}>Update editor options</button>
