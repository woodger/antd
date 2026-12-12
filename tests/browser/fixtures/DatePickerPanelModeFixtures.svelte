<script module lang="ts">
  import type { DatePickerMode, DatePickerPicker, RangePickerMode } from '@woodger/antd';

  export interface PickerModeProfile {
    id: string;
    mode?: DatePickerMode | RangePickerMode;
    picker?: DatePickerPicker;
    range?: boolean;
    multiple?: boolean;
    showTime?: boolean;
    accept?: boolean;
    controlView?: boolean;
    withoutPreview?: boolean;
    withoutDefaultPanel?: boolean;
    needConfirm?: boolean;
    recordConfirmation?: boolean;
    open?: boolean;
    min?: string;
    max?: string;
    disableMay?: boolean;
  }

  export const panelModeHydrationProfile = {
    id: 'hydrate', range: true, mode: ['year', 'month'], withoutPreview: true
  } satisfies PickerModeProfile;
</script>

<script lang="ts">
  // One owner changes mode and pickerValue, saving the fields and accepted dates.
  import dayjs, { type Dayjs } from 'dayjs';
  import { untrack } from 'svelte';
  import {
    ConfigProvider, DatePicker, RangePicker, enUS, type RangePickerValue
  } from '@woodger/antd';

  /** Takes the profile of an independent browser measurement from the fixture parameter. */
  function readProfile(): PickerModeProfile {
    const parameter = new URLSearchParams(globalThis.location?.search).get('profile');

    return parameter ? JSON.parse(parameter) : { id: 'fixed-year', mode: 'year' };
  }

  let { profile = readProfile(), server = false }: {
    profile?: PickerModeProfile;
    server?: boolean;
  } = $props();

  const dates: [Dayjs, Dayjs] = [
    dayjs('2024-06-15T13:10:18'), dayjs('2024-06-23T14:26:40')
  ];
  const panel = dayjs('2024-06-19T11:00:00');
  const rangePanels: [Dayjs, Dayjs] = [panel, panel];
  const theme = { token: { motion: false } };
  let mode = $state.raw<DatePickerMode | RangePickerMode | undefined>(untrack(() => profile.mode));
  let singleMode = $derived(Array.isArray(mode) ? undefined : mode);
  let rangeMode = $derived(Array.isArray(mode) ? mode : undefined);
  let view = $state.raw(panel);
  let events = $state<unknown[][]>([]);
  let minDate = $derived(profile.min ? dayjs(profile.min) : undefined);
  let maxDate = $derived(profile.max ? dayjs(profile.max) : undefined);

  /** Retains the time and displacement of Dayjs in the same format as the benchmark. */
  function encode(value: Dayjs | null | Dayjs[] | RangePickerValue) {
    if (Array.isArray(value)) {
      return value.map(date => date?.format('YYYY-MM-DDTHH:mm:ss.SSSZ') ?? null);
    }
    return value?.format('YYYY-MM-DDTHH:mm:ss.SSSZ') ?? null;
  }

  /** On SSR user events and search for popup target are inadmissible. */
  function report(...event: unknown[]) {
    if (server) {
      throw Error('Unexpected DatePicker mode event during SSR');
    }
    events.push(event);
  }

  /** Accepts the proposed panel only in profiles with a managed transition. */
  function panelChange(date: Dayjs | RangePickerValue, next: DatePickerMode | RangePickerMode) {
    report('panel', encode(date), next);
    if (profile.accept) {
      mode = next;
    }
  }

  /** Management bypassing the focus browser reproduces an external update of props. */
  function updateMode(event: Event & { currentTarget: HTMLInputElement; }) {
    const next: DatePickerMode | RangePickerMode | null = JSON.parse(event.currentTarget.value);
    mode = next ?? undefined;
  }

  /** The panel date is updated regardless of mode and choice. */
  function updateView(event: Event & { currentTarget: HTMLInputElement; }) {
    view = dayjs(event.currentTarget.value);
  }

  /** Error reading portal target on the server immediately interrupts the batch check. */
  function readServerPortal(_trigger: HTMLElement): never {
    throw Error('Unexpected DatePicker mode portal target during SSR');
  }

  /** The rule is the same for all dates of May, including both edges of the month panel. */
  function disabledDate(date: Dayjs) {
    return Boolean(profile.disableMay && date.month() === 4);
  }
</script>

<ConfigProvider locale={enUS} {theme}>
  <form id="date-picker-panel-mode-fixture" aria-label="Calendar form">
    <label for="mode-start">Start date</label>
    {#if profile.range}<label for="mode-end">End date</label>{/if}
    <div data-mode-owner style="width:520px">
      {#if profile.range}
        <RangePicker
          id={{ start: 'mode-start', end: 'mode-end' }}
          name="mode-dates"
          picker={profile.picker}
          mode={rangeMode}
          open={profile.open}
          showTime={profile.showTime}
          defaultValue={dates}
          defaultPickerValue={profile.withoutDefaultPanel ? undefined : rangePanels}
          needConfirm={profile.needConfirm}
          {minDate} {maxDate} {disabledDate}
          getPopupContainer={server ? readServerPortal : undefined}
          previewValue={profile.withoutPreview ? false : undefined}
          onOpenChange={open => report('open', open)}
          onCalendarChange={(date, text, info) => report('calendar', encode(date), text, info)}
          onPickerValueChange={(date, info) => report('picker', encode(date), info)}
          onPanelChange={panelChange}
          onChange={(date, text) => report('change', encode(date), text)}
        />
      {:else if profile.multiple}
        <DatePicker multiple
          id="mode-start" name="mode-dates"
          picker={profile.picker}
          mode={singleMode}
          open={profile.open}
          defaultValue={dates}
          defaultPickerValue={panel}
          {minDate} {maxDate} {disabledDate}
          getPopupContainer={server ? readServerPortal : undefined}
          previewValue={profile.withoutPreview ? false : undefined}
          onOpenChange={open => report('open', open)}
          onCalendarChange={(date, text, info) => report('calendar', encode(date), text, info)}
          onPickerValueChange={(date, info) => report('picker', encode(date), info)}
          onPanelChange={panelChange}
          onChange={(date, text) => report('change', encode(date), text)}
        />
      {:else}
        <DatePicker id="mode-start" name="mode-dates"
          picker={profile.picker}
          mode={singleMode}
          open={profile.open}
          showTime={profile.showTime}
          defaultValue={dates[0]}
          defaultPickerValue={panel}
          pickerValue={profile.controlView ? view : undefined}
          needConfirm={profile.needConfirm}
          {minDate} {maxDate} {disabledDate}
          getPopupContainer={server ? readServerPortal : undefined}
          previewValue={profile.withoutPreview ? false : undefined}
          onOpenChange={open => report('open', open)}
          onCalendarChange={(date, text, info) => report('calendar', encode(date), text, info)}
          onPickerValueChange={(date, info) => report('picker', encode(date), info)}
          onPanelChange={panelChange}
          onChange={(date, text) => report('change', encode(date), text)}
          onOk={profile.recordConfirmation ? date => report('ok', encode(date)) : undefined}
        />
      {/if}
    </div>
  </form>
</ConfigProvider>
<input id="owner-mode" type="hidden" oninput={updateMode} />
<input id="owner-view" type="hidden" oninput={updateView} />
<button id="outside" type="button" style={'position:fixed;'
  + 'right:16px;'
  + 'bottom:16px'}>Outside</button>
<output id="mode-events">{JSON.stringify(events)}</output>
