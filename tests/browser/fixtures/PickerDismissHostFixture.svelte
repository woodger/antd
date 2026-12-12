<script lang="ts">
  import { flushSync } from 'svelte';
  import dayjs, { type Dayjs } from 'dayjs';
  import {
    ConfigProvider, DatePicker, TimePicker, enUS, RangePicker, TimeRangePicker
  } from '@woodger/antd';
  import { pickerDismissIds as ids, pickerDismissProfiles } from '../picker/picker-dismiss-host-driver';

  const query = new URLSearchParams(location.search);
  const sample = pickerDismissProfiles.find(profile => profile.id === query.get('sample'));
  if (!sample) throw new Error('Missing picker dismissal profile');

  const { family, host, action, sync, accept, notify } = sample;
  const range = family.endsWith('-range');
  const time = family.startsWith('time');
  const first = dayjs('2025-06-18T10:15:00');
  const last = dayjs(time ? '2025-06-18T11:15:00' : '2025-06-24T11:15:00');
  const pair: [Dayjs, Dayjs] = [first, last];
  const theme = { token: { motion: false } };
  const events = $state<unknown[][]>([]);
  let open = $state(true);
  let mounted = $state(true);
  let second = $state(false);

  /** Ищет контейнер в том же документе, где находится пикер. */
  function lookup(anchor?: HTMLElement) {
    if (!anchor) throw new Error('Missing picker selector');
    const document = anchor.ownerDocument;
    return document.querySelector<HTMLElement>('[data-picker-dismiss-target]') ?? document.body;
  }

  /** Обновляет контейнер и принимает закрытие в сценариях с явным согласием владельца. */
  function updateOwner() {
    if (host === 'mounted' || host === 'replaced') second = true;
    if (accept === 'close') open = false;
    if (accept === 'unmount') mounted = false;
  }

  /** Записывает запрос до синхронного обновления владельца. */
  function request(next: boolean) {
    events.push(['open', next]);
    if (next) return;

    if (sync) flushSync(updateOwner);
    else updateOwner();
  }

  const options = {
    needConfirm: time || action === 'confirm',
    getPopupContainer: range ? undefined : lookup,
    onOpenChange: notify === false ? undefined : request,
    onOk: () => { events.push(['ok']); },
    onCalendarChange: () => { events.push(['calendar']); },
    onChange: () => { events.push(['change']); }
  };
</script>

{#snippet footer()}<input aria-label="Picker dismissal draft" value="Initial picker draft" />{/snippet}

<section id={ids.fixture} style:margin="140px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={range ? lookup : undefined}>
    <button id={ids.outside} type="button">Outside picker</button>
    <div id={ids.control}>
      {#if mounted}
        {#if family === 'date-range'}
          <RangePicker {...options} {open} defaultValue={pair} renderExtraFooter={footer} />
        {:else if family === 'time-range'}
          <TimeRangePicker {...options} {open} defaultValue={pair} renderExtraFooter={footer} />
        {:else if family === 'time'}
          <TimePicker {...options} {open} defaultValue={first} renderExtraFooter={footer} />
        {:else}
          <DatePicker {...options} {open} defaultValue={first} renderExtraFooter={footer} />
        {/if}
      {/if}
    </div>
    {#if !second || host !== 'replaced'}
      <div id={ids.first} data-picker-dismiss-host data-picker-dismiss-target={!second || undefined}></div>
    {/if}
    {#if second || host === 'passive'}
      <div id={ids.second} data-picker-dismiss-host data-picker-dismiss-target={second || undefined}></div>
    {/if}
  </ConfigProvider>
  <output id={ids.events}>{JSON.stringify(events)}</output>
</section>
