<script lang="ts">
  import {
    ConfigProvider, DatePicker, TimePicker, TimeRangePicker, RangePicker
  } from '@woodger/antd';
  import enUS from '@woodger/antd/locale/en_US';
  import dayjs, { type Dayjs } from 'dayjs';

  const query = new URLSearchParams(globalThis.location?.search);
  const family = query.get('family');
  const source = query.get('source');
  const host = query.get('host');
  const first = dayjs('2025-06-18T10:15:00');
  const end = dayjs('2025-06-20T11:15:00');
  const dates: [Dayjs, Dayjs] = [first, end];
  const times: [Dayjs, Dayjs] = [first, end.date(18)];
  const theme = { token: { motion: false } };
  const initialDraft = 'Initial draft';
  let mounted = $state(false);
  const events = $state<string[]>([]);
  const pickerProps = {
    getPopupContainer: source === 'local' ? lookup : undefined,
    renderExtraFooter: footer,
    onPanelChange: panelChange,
    onCalendarChange: calendarChange,
    onChange: change
  };

  /** Resolves newly rendered hosts and existing markers from the trigger's document. */
  function lookup(trigger?: HTMLElement) {
    if (!trigger) {
      throw new Error('Missing picker selector for popup container');
    }

    const doc = trigger.ownerDocument;
    const mountedHost = doc.getElementById('picker-panel-host-mounted');
    return mountedHost ?? doc.querySelector<HTMLElement>('[data-picker-panel-target]') ?? doc.body;
  }

  /** Mounts or replaces the host during the public panel change callback. */
  function panelChange() {
    events.push('panel');
    if (host === 'added' || host === 'replaced') mounted = true;
  }

  /** Counts changes to the current draft without driving the picker. */
  function calendarChange() {
    events.push('calendar');
  }

  /** Records any published value separately from the panel view. */
  function change() {
    events.push('change');
  }
</script>

{#snippet footer()}
  <input aria-label="Panel draft" value={initialDraft} />
{/snippet}

<section id="picker-panel-container-fixture" style:margin="100px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={source === 'provider' ? lookup : undefined}>
    <button id="picker-panel-outside" type="button">Outside picker</button>
    {#if host !== 'replaced' || !mounted}
      <div id="picker-panel-host-one" data-picker-panel-host data-picker-panel-target></div>
    {/if}
    <div id="picker-panel-selector">
      {#if family === 'time-range'}
        <TimeRangePicker {...pickerProps} defaultValue={times} needConfirm />
      {:else if family === 'time'}
        <TimePicker {...pickerProps} defaultValue={first} needConfirm />
      {:else if family === 'date-range'}
        <RangePicker {...pickerProps} defaultValue={dates} needConfirm={false} />
      {:else}
        <DatePicker {...pickerProps} defaultValue={first} needConfirm={false} />
      {/if}
    </div>
    {#if host === 'existing'}
      <div id="picker-panel-host-two" data-picker-panel-host></div>
    {/if}
    {#if mounted}
      <div id="picker-panel-host-mounted" data-picker-panel-host></div>
    {/if}
    <output id="picker-panel-events">{JSON.stringify(events)}</output>
  </ConfigProvider>
</section>
