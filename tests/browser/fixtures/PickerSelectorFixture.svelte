<script module lang="ts">
  export interface PickerSelectorProfile {
    id: string;
    kind: 'date' | 'range' | 'time' | 'time-range';
    stockSuffix?: boolean;
    open?: boolean;
    preventClick?: boolean;
    textarea?: boolean;
    mask?: boolean;
    prefixButton?: boolean;
    allowClear?: boolean;
    disabled?: boolean | [boolean, boolean];
    multiple?: boolean;
    panel?: boolean;
    portalInRoot?: boolean;
    rtl?: boolean;
    touch?: boolean;
    clockMode?: boolean;
    traceNative?: boolean;
  }

  /** Identifies event targets by control rather than by framework-specific wrappers. */
  export function selectorPart(element: EventTarget | null): string {
    if (!(element instanceof Element)) return 'outside';
    if (element.hasAttribute('data-picker-multiple-input')) return 'multiple';
    if (element.id === 'probe-start') return 'start';
    if (element.id === 'probe-end') return 'end';
    if (element.closest('[data-picker-clear]')) return 'clear';

    const marker = element.closest('[data-probe-part]')?.getAttribute('data-probe-part');
    if (marker) return marker;
    if (element.closest('[data-picker-popup]')) return 'panel';
    return element.closest('.probe-picker') ? 'shell' : 'outside';
  }
</script>

<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes, HTMLInputAttributes } from 'svelte/elements';
  import { ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS }
    from '@woodger/antd';
  import type { DatePickerFocusEvent, RangePickerPart } from '@woodger/antd';

  let { profile }: { profile: PickerSelectorProfile; } = $props();

  const dates: [Dayjs, Dayjs] = [dayjs('2024-06-15T13:14:15'), dayjs('2024-06-23T19:24:25')];
  const theme = { token: { motion: false } };
  const rangeIds = { start: 'probe-start', end: 'probe-end' };
  let events = $state<unknown[][]>([]);
  let revision = $state(0);

  type SelectorMouseEvent = Parameters<NonNullable<HTMLAttributes<HTMLDivElement>['onclick']>>[0];
  type EditorMouseEvent = Parameters<NonNullable<HTMLInputAttributes['onclick']>>[0];

  const clock = $derived(profile.kind.startsWith('time') || profile.clockMode);
  const format = $derived(clock ? 'HH:mm:ss' : 'YYYY-MM-DD');
  const dateFormat = $derived(profile.mask ? { format, type: 'mask' as const } : format);
  const common = $derived({
    class: 'probe-picker', style: { width: profile.kind.endsWith('range') ? 348 : 256, paddingInline: 14 },
    prefix: prefixContent, suffixIcon: profile.stockSuffix ? undefined : suffixContent,
    allowClear: Boolean(profile.allowClear), open: profile.open,
    getPopupContainer: profile.portalInRoot ? ownerContainer : undefined,
    panelRender: profile.panel ? panelContent : undefined,
    onOpenChange: reportOpen, onChange: reportChange, onCalendarChange: reportCalendar,
    onClear: reportClear, onFocus: reportFocus, onBlur: reportBlur,
    onMouseDown: captureMouse('down', revision), onMouseEnter: captureMouse('enter', revision),
    onMouseLeave: captureMouse('leave', revision), onClick: captureMouse('click', revision)
  });

  /** Reproduces a portal target nested inside the selector. */
  function ownerContainer(trigger: HTMLElement) {
    return trigger;
  }

  /** A common representation preserves the date even in profiles showing only the time. */
  function encode(value: Dayjs | (Dayjs | null)[] | null): string | null | (string | null)[] {
    if (Array.isArray(value)) {
      return value.map(date => date?.format('YYYY-MM-DDTHH:mm:ss') ?? null);
    }
    return value?.format('YYYY-MM-DDTHH:mm:ss') ?? null;
  }

  function reportFocus(event: FocusEvent, info?: { range?: RangePickerPart; }) {
    events.push(['focus', selectorPart(event.target), info?.range ?? null]);
  }

  function reportBlur(event: FocusEvent, info?: { range?: RangePickerPart; }) {
    events.push(['blur', selectorPart(event.target), info?.range ?? null]);
  }

  function reportOpen(open: boolean) {
    events.push(['open', open]);
  }

  function reportChange(value: Dayjs | (Dayjs | null)[] | null) {
    events.push(['change', encode(value)]);
  }

  function reportCalendar(value: Dayjs | (Dayjs | null)[] | null) {
    events.push(['calendar', encode(value)]);
  }

  function reportClear() {
    events.push(['clear']);
  }

  /** Captures the owner's revision so stale handlers can be observed without remounting. */
  function captureMouse(name: string, revision: number) {
    return (event: SelectorMouseEvent) => {
      events.push([
        name, selectorPart(event.target), event.currentTarget.classList.contains('probe-picker'),
        event.defaultPrevented, event.isTrusted, event.button, revision
      ]);
      if (name === 'click' && profile.preventClick) {
        event.preventDefault();
      }
    };
  }

  function reportNativeEditorClick(this: HTMLInputElement, event: EditorMouseEvent) {
    events.push(['editor-click', selectorPart(event.target), this === event.currentTarget]);
  }

  function reportNativeSelectorClick(event: SelectorMouseEvent) {
    events.push(['selector-alias', selectorPart(event.target),
      event.currentTarget.classList.contains('probe-picker')]);
  }
</script>

{#snippet prefixContent()}
  {#if profile.prefixButton}
    <button type="button" data-probe-part="prefix-button"
      onclick={() => events.push(['prefix-action'])}>Adorned</button>
  {:else}
    <span data-probe-part="prefix">From</span>
  {/if}
{/snippet}
{#snippet suffixContent()}<span data-probe-part="suffix">Calendar</span>{/snippet}
{#snippet rangeSeparator()}<span data-probe-part="separator">to</span>{/snippet}
{#snippet panelContent(original: Snippet)}
  <div>
    <button type="button" data-probe-part="panel"
      onclick={() => events.push(['panel-action'])}>Panel action</button>
    {@render original()}
  </div>
{/snippet}

<ConfigProvider locale={enUS} {theme} direction={profile.rtl ? 'rtl' : 'ltr'}>
  <main>
    {#if profile.kind === 'range'}
      <RangePicker {...common} id={rangeIds} defaultValue={dates} format={dateFormat}
        disabled={profile.disabled} separator={rangeSeparator}
        onclick={profile.traceNative ? reportNativeEditorClick : undefined} />
    {:else if profile.kind === 'time-range'}
      <TimeRangePicker {...common} id={rangeIds} defaultValue={dates} {format}
        disabled={profile.disabled} separator={rangeSeparator}
        onclick={profile.traceNative ? reportNativeSelectorClick : undefined} />
    {:else if profile.kind === 'time'}
      <TimePicker {...common} id="probe-start" defaultValue={dates[0]} {format}
        disabled={Boolean(profile.disabled)}
        onclick={profile.traceNative ? reportNativeSelectorClick : undefined} />
    {:else if profile.multiple}
      <DatePicker {...common} id="probe-start" multiple defaultValue={dates} format={dateFormat}
        disabled={Boolean(profile.disabled)}
        onclick={profile.traceNative ? reportNativeEditorClick : undefined} />
    {:else}
      <DatePicker {...common} id="probe-start" defaultValue={dates[0]} format={dateFormat}
        picker={profile.clockMode ? 'time' : 'date'} disabled={Boolean(profile.disabled)}
        components={profile.textarea ? { input: 'textarea' } : undefined}
        onclick={profile.traceNative ? reportNativeEditorClick : undefined} />
    {/if}
    <button id="probe-outside" type="button">Outside</button>
    <button id="probe-replace" type="button" onclick={() => revision++}>Change callback</button>
    <output id="probe-events">{JSON.stringify(events)}</output>
  </main>
</ConfigProvider>

<style>
  :global(body) {
    margin: 0;
    padding: 24px;
  }
  :global([data-probe-part]) {
    pointer-events: auto;
  }
  #probe-outside {
    display: block;
    margin-top: 560px;
  }
</style>
