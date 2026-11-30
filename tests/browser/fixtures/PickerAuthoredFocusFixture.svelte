<script module lang="ts">
  export interface PickerAuthoredFocusProfile {
    id: string;
    kind: 'date' | 'range' | 'time' | 'time-range';
    panel?: 'wrap' | 'replace';
    footer?: boolean;
    cell?: 'date' | 'time';
    clockMode?: boolean;
    dateTime?: boolean;
    rtl?: boolean;
    touch?: boolean;
    cancelPointer?: boolean;
    portalInRoot?: boolean;
    defaultOpen?: boolean;
    remove?: 'panel' | 'footer';
  }

  /** Uses the same public control names for focus, callback owners, and related targets. */
  export function pickerFocusPart(target: EventTarget | null) {
    if (!(target instanceof Element)) return null;
    if (target.id.startsWith('probe-')) return target.id.slice(6);

    const marker = target.closest('[data-probe-part]')?.getAttribute('data-probe-part');
    if (marker) return marker;
    if (target.classList.contains('ant-picker-panel-container')) return 'popup';
    return target.localName;
  }
</script>

<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import type { Snippet } from 'svelte';
  import { ConfigProvider, DatePicker, RangePicker, TimePicker, TimeRangePicker, enUS }
    from '@woodger/antd';
  import type { DatePickerCellRenderInfo, RangePickerPart, TimePickerCellRenderInfo }
    from '@woodger/antd';

  let { profile }: { profile: PickerAuthoredFocusProfile; } = $props();

  const dates: [Dayjs, Dayjs] = [dayjs('2024-06-15T13:14:15'), dayjs('2024-06-23T19:24:25')];
  const theme = { token: { motion: false } };
  const rangeIds = { start: 'probe-start', end: 'probe-end' };
  let events = $state<unknown[][]>([]);
  let removed = $state(false);

  const clock = $derived(profile.kind.startsWith('time') || profile.clockMode);
  const format = $derived(clock ? 'HH:mm:ss' : profile.dateTime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD');
  const common = $derived({
    class: 'probe-picker', style: { width: profile.kind.endsWith('range') ? 336 : 256 },
    defaultOpen: profile.defaultOpen, showNow: false, previewValue: false as const, allowClear: false,
    getPopupContainer: profile.portalInRoot ? popupContainer : undefined,
    panelRender: profile.panel ? renderPanel : undefined,
    renderExtraFooter: profile.footer ? renderFooter : undefined,
    cellRender: profile.cell ? renderCell : undefined,
    onFocus: reportFocus, onBlur: reportBlur, onOpenChange: reportOpen,
    onChange: reportChange, onCalendarChange: reportCalendar, onOk: reportOk
  });

  /** Keeps panel gestures in the selector's DOM ancestry for the nested portal profile. */
  function popupContainer(trigger: HTMLElement) {
    return trigger;
  }

  function reportFocus(event: FocusEvent, info?: { range?: RangePickerPart; }) {
    reportFocusEvent('focus', event, info?.range);
  }

  function reportBlur(event: FocusEvent, info?: { range?: RangePickerPart; }) {
    reportFocusEvent('blur', event, info?.range);
  }

  /** Captures the boundary and the actual affected control while currentTarget is available. */
  function reportFocusEvent(kind: string, event: FocusEvent, range?: RangePickerPart) {
    events.push([kind, pickerFocusPart(event.target), pickerFocusPart(event.currentTarget),
      pickerFocusPart(event.relatedTarget), range ?? null]);
  }

  function reportOpen(open: boolean) {
    events.push(['open', open]);
  }

  function reportChange(_value: unknown, text: string | string[] | null) {
    events.push(['change', text]);
  }

  function reportCalendar(_value: unknown, text: string | string[]) {
    events.push(['calendar', text]);
  }

  function reportOk() {
    events.push(['ok']);
  }

  /** Authored actions keep the page in place and isolate the cell button from calendar selection. */
  function reportAction(name: string, event: MouseEvent) {
    events.push(['action', name]);
    if (name.endsWith('-link')) event.preventDefault();
    if (name === 'cell-button') event.stopPropagation();
  }

  /** Replays the owner's decision to cancel browser focus on this one control. */
  function cancelButtonFocus(event: PointerEvent) {
    if (profile.cancelPointer) event.preventDefault();
  }

  /** A single cell exposes an authored action alongside the original calendar or clock control. */
  function hasAction(
    value: Dayjs | number | 'am' | 'pm', info: DatePickerCellRenderInfo | TimePickerCellRenderInfo
  ) {
    if (profile.cell === 'time') {
      return info.type === 'time' && info.subType === 'minute' && value === 14;
    }
    return info.type === 'date' && dayjs.isDayjs(value) && value.format('YYYY-MM-DD') === '2024-06-15';
  }
</script>

{#snippet widgets(zone: 'panel' | 'footer')}
  <section data-probe-widgets={zone} aria-label={zone}>
    <button type="button" id={`probe-${zone}-button`} data-probe-part={`${zone}-button`}
      onpointerdown={zone === 'panel' ? cancelButtonFocus : undefined}
      onclick={event => reportAction(`${zone}-button`, event)}><span>Run</span></button>
    <a id={`probe-${zone}-link`} href="#probe-marker"
      onclick={event => reportAction(`${zone}-link`, event)}>Visit</a>
    <span id={`probe-${zone}-tab`} tabindex="-1"><span>Focusable</span></span>
    <label id={`probe-${zone}-label`} for={`probe-${zone}-input`}>Label</label>
    <input id={`probe-${zone}-input`} value="draft" aria-label={`${zone} input`} />
    <span id={`probe-${zone}-editable`} contenteditable="true" role="textbox"
      aria-label={`${zone} edit`}>note</span>
  </section>
{/snippet}

{#snippet renderPanel(native: Snippet)}
  <div>
    {#if !removed || profile.remove !== 'panel'}{@render widgets('panel')}{/if}
    {#if profile.panel === 'wrap'}{@render native()}{/if}
  </div>
{/snippet}

{#snippet renderFooter()}
  {#if !removed || profile.remove !== 'footer'}{@render widgets('footer')}{/if}
{/snippet}

{#snippet renderCell(
  value: Dayjs | number | 'am' | 'pm', info: DatePickerCellRenderInfo | TimePickerCellRenderInfo
)}
  {#if hasAction(value, info)}
    <div>
      {@render info.originNode()}
      <button type="button" id="probe-cell-button" data-probe-part="cell-button"
        onclick={event => reportAction('cell-button', event)}><span>Run</span></button>
    </div>
  {:else}{@render info.originNode()}{/if}
{/snippet}

<ConfigProvider locale={enUS} {theme} direction={profile.rtl ? 'rtl' : 'ltr'}>
  <main>
    {#if profile.kind === 'range'}
      <RangePicker {...common} id={rangeIds} defaultValue={dates} {format} />
    {:else if profile.kind === 'time-range'}
      <TimeRangePicker {...common} id={rangeIds} defaultValue={dates} {format} />
    {:else if profile.kind === 'time'}
      <TimePicker {...common} id="probe-start" defaultValue={dates[0]} {format} />
    {:else}
      <DatePicker {...common} id="probe-start" defaultValue={dates[0]} {format}
        picker={profile.clockMode ? 'time' : 'date'} showTime={profile.dateTime} />
    {/if}
    <button id="probe-outside" type="button">Outside</button>
    {#if profile.remove}
      <button id="probe-remove" type="button" onclick={() => { removed = true; }}>Remove control</button>
    {/if}
    <output id="probe-events">{JSON.stringify(events)}</output>
  </main>
</ConfigProvider>

<style>
  :global(body) {
    margin: 0;
    padding: 24px;
  }
  #probe-outside {
    display: block;
    margin-top: 615px;
  }
  [data-probe-widgets] {
    padding: 4px;
    display: flex;
    gap: 6px;
    align-items: center;
  }
  [data-probe-widgets] input {
    width: 46px;
  }
  [contenteditable] {
    min-width: 28px;
  }
</style>
