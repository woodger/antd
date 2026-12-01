<script module lang="ts">
  export interface PickerFocusProfile {
    id: string;
    range?: boolean;
    mask?: boolean;
    textarea?: boolean;
    multiple?: boolean;
    showTime?: boolean;
    initial?: boolean;
    time?: boolean;
    blocked?: boolean;
    disablePanel?: boolean;
  }
</script>

<script lang="ts">
  import dayjs from 'dayjs';
  import { ConfigProvider, DatePicker, RangePicker, enUS } from '@woodger/antd';
  import type { DatePickerEditorContext, DatePickerFormatConfig, RangePickerPart }
    from '@woodger/antd';

  let { profile, nativeHooks = false }: {
    profile: PickerFocusProfile;
    nativeHooks?: boolean;
  } = $props();
  const first = dayjs('2024-06-19 15:26:37');
  const last = dayjs('2024-06-22 17:28:39');
  const pair: [typeof first, typeof first] = [first, last];
  const theme = { token: { motion: false } };
  let events = $state<unknown[][]>([]);
  let version = $state(0);
  let disabled = $state(false);
  let format = $derived<string | DatePickerFormatConfig>(
    profile.mask ? { format: 'YYYY-MM-DD', type: 'mask' }
      : profile.showTime ? 'YYYY-MM-DD HH:mm:ss' : profile.time ? 'HH:mm:ss' : 'YYYY-MM-DD'
  );
  let callbacks = $derived.by(() => {
    const receiverVersion = version;
    return {
      onFocus: (event: FocusEvent, info: { range?: RangePickerPart; }) =>
        focus('focus', event, info, receiverVersion),
      onBlur: (event: FocusEvent, info: { range?: RangePickerPart; }) =>
        focus('blur', event, info, receiverVersion)
    };
  });
  let native = $derived(nativeHooks ? { onfocus: inputFocus, onblur: inputBlur } : {});
  let common = $derived({
    ...callbacks, ...native, format, class: 'probe-owner', onOpenChange: openChange,
    defaultOpen: profile.initial, showTime: profile.showTime
  });

  function part(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) {
      return null;
    }
    if (target.classList.contains('ant-picker-panel-container')) {
      return 'panel';
    }

    return target.id || target.localName;
  }

  function focus(
    name: 'focus' | 'blur',
    event: FocusEvent,
    info: { range?: RangePickerPart; },
    receiverVersion: number
  ) {
    const entry = [name, receiverVersion, info?.range ?? null, Object.keys(info ?? {}).join(','),
      part(event.target), part(event.currentTarget), part(event.relatedTarget)];
    events = [...events, entry];
  }

  function openChange(open: boolean) {
    events = [...events, ['open', open]];
  }

  function inputFocus(event: FocusEvent) {
    events = [...events, ['native-focus', part(event.currentTarget)]];
  }

  function inputBlur(event: FocusEvent) {
    events = [...events, ['native-blur', part(event.currentTarget)]];
  }
</script>

{#snippet panelRender(panel: import('svelte').Snippet)}
  <div id="probe-panel-slot">
    {@render panel()}
    <button id="probe-panel-a" type="button" {disabled}>Panel A</button>
    <button id="probe-panel-b" type="button">Panel B</button>
  </div>
{/snippet}

{#snippet textarea({ attributes, register }: DatePickerEditorContext)}
  {@const { type, size, defaultValue, value, ...textareaAttributes } = attributes}
  <textarea {...textareaAttributes} {value} rows={2} {@attach register}></textarea>
{/snippet}

<ConfigProvider locale={enUS} {theme}>
  <main>
    {#if profile.range}
      <RangePicker {...common} {panelRender} id={{ start: 'probe-start', end: 'probe-end' }}
        defaultValue={pair} disabled={profile.blocked ? [true, false] : false}
        components={profile.textarea ? { input: textarea } : undefined} />
    {:else if profile.multiple}
      <DatePicker multiple {...common} showTime={false} {panelRender} id="probe-start"
        defaultValue={pair} />
    {:else}
      <DatePicker {...common} {panelRender} id="probe-start" defaultValue={first}
        picker={profile.time ? 'time' : undefined}
        components={profile.textarea ? { input: 'textarea' } : undefined} />
    {/if}
    <button id="probe-outside" type="button">Outside</button>
    <button id="probe-replace" type="button" onclick={() => { version += 1; }}>
      Replace callbacks
    </button>
    <button id="probe-disable" type="button" onclick={() => { disabled = true; }}>
      Disable focused button
    </button>
    <output id="probe-events" data-version={version}>{JSON.stringify(events)}</output>
  </main>
</ConfigProvider>
