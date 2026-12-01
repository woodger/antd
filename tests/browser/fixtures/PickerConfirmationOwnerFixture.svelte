<script lang="ts">
  import {
    DatePicker, RangePicker, TimePicker, TimeRangePicker,
    type DatePickerMode, type DatePickerPanelContext, type RangePickerInfo, type RangePickerMode
  } from '@woodger/antd';
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync } from 'svelte';

  type PanelChange = {
    source: 'panel' | 'reset';
    mode: DatePickerMode | RangePickerMode;
    range?: RangePickerInfo['range'];
  };

  let { profile }: { profile: string; } = $props();
  const [kind, callback, action] = $derived(profile.split(':'));
  const isRange = $derived(kind === 'range' || kind === 'time-range');
  const isClock = $derived(kind === 'time' || kind === 'time-range');
  const lockedEnd = $derived(action === 'locked-end');
  const changesOnDraft = $derived(callback.startsWith('calendar'));
  const changesOnPanel = $derived(callback.startsWith('panel-custom'));
  const changesMode = $derived(callback === 'panel-custom-mode');
  const replacesPanel = $derived(callback.startsWith('calendar-custom') || changesOnPanel);
  const controlsPanel = $derived(
    callback === 'calendar-controlled' || callback === 'calendar-custom-controlled'
  );
  const controlsMonth = $derived(
    callback === 'calendar-month' || callback === 'calendar-custom-month'
  );
  const dateTime = $derived(callback === 'calendar-custom-datetime');
  const automatic = $derived(callback === 'calendar-auto' || callback === 'calendar-custom-auto');
  const reportsPanel = $derived(
    changesOnDraft || changesOnPanel || (kind === 'date' && callback === 'change')
  );
  let mounted = $state(true);
  let revision = $state(0);
  let events = $state<unknown[][]>([]);
  let blurs = $state<string[]>([]);
  let panelBlurs = $state<RangePickerInfo['range'][]>([]);
  let receiverMatches = $state<boolean[]>([]);
  const callbackReceivers = new Map<'calendar' | 'open' | 'clock', unknown>();
  const initial = dayjs('2024-06-19T08:09:10');
  const end = dayjs('2024-06-24T18:19:20');
  const initialRange: [Dayjs, Dayjs] = [initial, end];
  let singlePanelValue = $state.raw(initial);
  let rangePanelValue = $state.raw<[Dayjs, Dayjs]>([...initialRange]);
  const rangeIds = { start: 'start', end: 'end' };
  const endDisabled: [boolean, boolean] = [false, true];
  const monthModes: RangePickerMode = ['month', 'month'];
  const replacementSlots = {
    date: replacementChoice,
    datetime: replacementChoice,
    month: replacementChoice,
    time: replacementChoice
  };
  let confirmations = 0;

  /** Keep the date and its hidden units in the recorded callback. */
  function fixedDate(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(fixedDate);
    return dayjs.isDayjs(value) ? value.format('YYYY-MM-DD HH:mm:ss') : null;
  }

  /** Change all handlers in the same update that may remove the editor. */
  function updateOwner(range?: string, nextPanel?: Dayjs | [Dayjs, Dayjs]) {
    flushSync(() => {
      if (Array.isArray(nextPanel)) rangePanelValue = nextPanel;
      else if (nextPanel) singlePanelValue = nextPanel;
      revision++;
      if (lockedEnd || action === 'unmount' || action === 'unmount-first'
        || (action === 'unmount-end' && range === 'end')) {
        mounted = false;
      }
    });
  }

  /** Some owners accept each draft as the controlled panel date during the callback. */
  function updateDraftOwner(value: unknown, range?: string) {
    if (controlsPanel) {
      if (Array.isArray(value)) {
        const [start, end] = value;
        if (dayjs.isDayjs(start) && dayjs.isDayjs(end)) {
          updateOwner(range, [start, end]);
          return;
        }
      }
      else if (dayjs.isDayjs(value)) {
        updateOwner(range, value);
        return;
      }
    }
    updateOwner(range);
  }

  /** Records the editor or authored panel button that emitted native blur. */
  function reportBlur(event: FocusEvent) {
    const target = event.target;
    if (target instanceof HTMLElement) {
      blurs.push(target.hasAttribute('data-owner-selection') ? 'selection' : target.id);
    }
  }

  /** Records the endpoint of the focused authored control when it loses focus. */
  function reportPanelBlur(event: FocusEvent, info: RangePickerInfo) {
    reportBlur(event);
    const target = event.target;
    if (target instanceof HTMLElement && target.hasAttribute('data-owner-selection')) {
      panelBlurs.push(info.range);
    }
  }

  /** Date validation and panel date callbacks use the same clock props receiver. */
  function observeClockReceiver(this: unknown) {
    callbackReceivers.set('clock', this);
    return false;
  }

  /** Chooses the same calendar fields as the custom React panel. */
  function authoredDate({ mode, range, pickerValue }: DatePickerPanelContext) {
    if (mode === 'time') return pickerValue.hour(11);
    if (mode === 'month') return pickerValue.month(6);
    const date = pickerValue.date(range === 'end' ? 26 : 22);
    return mode === 'datetime' ? date.hour(11) : date;
  }

  /** Move the panel without selecting a value or changing the draft. */
  function moveAuthoredPanel(context: DatePickerPanelContext) {
    const { pickerValue, onPickerValueChange, onModeChange } = context;
    if (changesMode) {
      onModeChange('month', pickerValue.add(1, 'year'));
      return;
    }
    const date = isClock ? pickerValue.hour(11) : pickerValue.add(1, 'month');
    onPickerValueChange(date);
  }

  function callbacks(ownerRevision: number) {
    return {
      onChange(this: unknown, value: unknown, text: unknown) {
        receiverMatches.push(Boolean(this && this === callbackReceivers.get('calendar')));
        events.push(['change', ownerRevision, fixedDate(value), text]);
        if (callback === 'change' || callback === 'clear') updateOwner();
      },
      onCalendarChange(
        this: unknown, value: unknown, text: unknown, info: { range?: string; source?: string; }
      ) {
        callbackReceivers.set('calendar', this);
        events.push(['calendar', ownerRevision, fixedDate(value), text, info.range ?? null]);
        if (changesOnDraft) updateDraftOwner(value, info.range);
      },
      onOk(value: unknown) {
        events.push(['ok', ownerRevision, fixedDate(value)]);
        confirmations++;
        const final = lockedEnd || action === 'unmount-first' ? 1 : 2;
        if (callback === 'ok' && (!isRange || confirmations === final)) updateOwner();
      },
      onOpenChange(this: unknown, open: boolean) {
        if (open) {
          callbackReceivers.set('open', this);
          if (changesOnPanel && !isClock) callbackReceivers.set('calendar', this);
        }
        else {
          receiverMatches.push(Boolean(this && this === callbackReceivers.get('open')));
        }
        events.push(['open', ownerRevision, open]);
      },
      onClear(this: unknown) {
        receiverMatches.push(Boolean(this && this === callbackReceivers.get('open')));
        events.push(['clear', ownerRevision]);
      },
      /** Records the mode request separately from requests to move the panel date. */
      onPanelChange(this: unknown, value: unknown, mode: DatePickerMode | RangePickerMode) {
        if (changesOnPanel && isRange) {
          const receiver = !isClock && !changesMode ? callbackReceivers.get('open') : undefined;
          receiverMatches.push(this === receiver);
        }
        else if (!isRange) {
          const receiver = replacesPanel ? this === undefined : typeof this === 'object' && this !== null;
          receiverMatches.push(receiver);
        }
        events.push(['mode', ownerRevision, fixedDate(value), mode]);
      },
      /** Records which handler received each kind of panel date change. */
      onPickerValueChange(this: unknown, value: unknown, info: PanelChange) {
        const surface = kind === 'time-range' || kind === 'time' && replacesPanel ? 'clock' : 'calendar';
        receiverMatches.push(Boolean(this && this === callbackReceivers.get(surface)));
        events.push(['panel', ownerRevision, fixedDate(value), info.source, info.mode,
          info.range ?? null]);
        if (changesOnPanel && info.source === 'panel') updateOwner(info.range);
      }
    };
  }

  const handlers = $derived(callbacks(revision));
  const common = $derived({
    ...handlers,
    onPanelChange: undefined,
    needConfirm: !automatic && (replacesPanel || isRange || isClock || callback === 'ok'),
    onPickerValueChange: reportsPanel ? handlers.onPickerValueChange : undefined,
    format: isClock ? 'HH:mm:ss' : dateTime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD',
    previewValue: false as const,
    transitionName: '',
    onBlur: reportBlur
  });
</script>

{#snippet replacementChoice(context: DatePickerPanelContext)}
  {@const date = authoredDate(context)}
  {@const type = context.mode === 'datetime' ? 'date' : context.mode}
  {#if changesOnPanel}
    <button type="button" data-owner-navigation
      disabled={context.disabledDate(context.pickerValue, { type })}
      onclick={() => moveAuthoredPanel(context)}>
      {changesMode ? 'Change mode' : 'Navigate'}
    </button>
  {:else}
    <button type="button" data-owner-selection disabled={context.disabledDate(date, { type })}
      onclick={() => context.onSelect(date)}>Choose</button>
  {/if}
{/snippet}

{#if mounted}
  {#if isRange}
    {#if isClock}
      <TimeRangePicker {...common} id={rangeIds} defaultValue={initialRange}
        components={replacesPanel ? replacementSlots : undefined}
        pickerValue={controlsPanel ? rangePanelValue : undefined}
        onPanelChange={changesOnPanel ? handlers.onPanelChange : undefined}
        disabled={lockedEnd ? endDisabled : undefined}
        disabledDate={reportsPanel ? observeClockReceiver : undefined} />
    {:else}
      <RangePicker {...common} id={rangeIds} defaultValue={initialRange}
        onBlur={replacesPanel ? reportPanelBlur : reportBlur}
        components={replacesPanel ? replacementSlots : undefined}
        showTime={dateTime ? true : undefined}
        mode={controlsMonth ? monthModes : undefined}
        onPanelChange={controlsMonth || changesOnPanel ? handlers.onPanelChange : undefined}
        pickerValue={controlsPanel ? rangePanelValue : undefined}
        disabled={lockedEnd ? endDisabled : undefined} />
    {/if}
  {:else if isClock}
    <TimePicker {...common} id="start" defaultValue={initial}
      components={replacesPanel ? replacementSlots : undefined}
      onPanelChange={changesOnPanel ? handlers.onPanelChange : undefined}
      disabledDate={replacesPanel ? observeClockReceiver : undefined}
      pickerValue={controlsPanel ? singlePanelValue : undefined} />
  {:else}
    <DatePicker {...common} id="start" defaultValue={initial}
      components={replacesPanel ? replacementSlots : undefined}
      mode={replacesPanel && controlsMonth ? 'month' : undefined}
      showTime={dateTime ? true : undefined}
      onPanelChange={controlsMonth || changesOnPanel ? handlers.onPanelChange : undefined}
      pickerValue={controlsPanel ? singlePanelValue : undefined} />
  {/if}
{/if}
<output id="owner-events" hidden>{JSON.stringify(events)}</output>
<output id="owner-blurs" hidden>{JSON.stringify(blurs)}</output>
<output id="owner-panel-blurs" hidden>{JSON.stringify(panelBlurs)}</output>
<output id="owner-receivers" hidden>{JSON.stringify(receiverMatches)}</output>
