<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync } from 'svelte';
  import {
    ConfigProvider, DatePicker, TimePicker, enUS, RangePicker, TimeRangePicker
  } from '@woodger/antd';
  import {
    pickerReopenFooter, pickerReopenIds as ids, pickerReopenProfiles
  } from '../picker/picker-reopen-host-driver';

  const id = new URLSearchParams(location.search).get('profile') ?? pickerReopenProfiles[0].id;
  const profile = pickerReopenProfiles.find(candidate => candidate.id === id);
  if (!profile) throw new Error('Missing picker reopen profile ' + id);

  const { family, visited, update } = profile;
  const range = family.endsWith('-range');
  const time = family.startsWith('time');
  const initial = dayjs('2025-10-15T10:15:00');
  const final = time ? initial.add(2, 'hour') : initial.add(5, 'day');
  const pair: [Dayjs, Dayjs] = [initial, final];
  const theme = { token: { motion: false } };
  const requests = $state<boolean[]>([]);
  let open = $state(visited);
  let second = $state(false);
  const getter = $derived(update === 'release' && second ? undefined
    : update === 'getter' && second ? lookupAlternate : lookup);

  /** Ищет хост от корня пикера и записывает последовательность найденных узлов. */
  function lookup(anchor?: HTMLElement) {
    if (!anchor?.classList.contains('ant-picker')) throw new Error('Missing picker root');
    const doc = anchor.ownerDocument;
    const host = doc.querySelector<HTMLElement>('[data-picker-reopen-target]') ?? doc.body;
    const output = doc.getElementById(ids.lookups);
    if (!output) return host;

    const calls: string[] = JSON.parse(output.textContent || '[]');
    const name = host.id || 'body';
    if (calls.at(-1) !== name) output.textContent = JSON.stringify([...calls, name]);
    return host;
  }

  /** Меняет identity getter, сохраняя те же правила выбора хоста. */
  function lookupAlternate(anchor?: HTMLElement) {
    return lookup(anchor);
  }

  /** Отклоняет открытие, при необходимости меняя хост до следующего рендера. */
  function request(next: boolean) {
    requests.push(next);
    if (!next) return;

    if (update === 'mount') second = !second;
    if (update === 'replace') flushSync(() => { second = !second; });
  }

  const options = $derived({
    needConfirm: time, getPopupContainer: range ? undefined : getter, onOpenChange: request
  });
</script>

{#snippet footer()}<input aria-label={pickerReopenFooter} value="Initial picker footer" />{/snippet}

<ConfigProvider {theme} locale={enUS} getPopupContainer={range ? getter : undefined}>
  <section id={ids.fixture} style:margin="120px">
    <button id={ids.close} type="button" onclick={() => open = false}>Apply close</button>
    <button id={ids.open} type="button" onclick={() => open = true}>Apply open</button>
    <button id={ids.outside} type="button">Outside picker</button>
    <button id={ids.switch} type="button" onclick={() => second = !second}>Switch lookup</button>
    <div id={ids.control}>
      {#if family === 'date-range'}
        <RangePicker {...options} {open} defaultValue={pair} renderExtraFooter={footer} />
      {:else if family === 'time-range'}
        <TimeRangePicker {...options} {open} defaultValue={pair} renderExtraFooter={footer} />
      {:else if family === 'time'}
        <TimePicker {...options} {open} defaultValue={initial} renderExtraFooter={footer} />
      {:else}
        <DatePicker {...options} {open} defaultValue={initial} renderExtraFooter={footer} />
      {/if}
    </div>
    {#if update !== 'replace' || !second}
      <div id={ids.first} data-picker-reopen-host data-picker-reopen-target={!second || undefined}></div>
    {/if}
    {#if second || update === 'passive'}
      <div id={ids.second} data-picker-reopen-host data-picker-reopen-target={second || undefined}></div>
    {/if}
  </section>
</ConfigProvider>
<output id={ids.requests}>{JSON.stringify(requests)}</output>
<output hidden id={ids.lookups}></output>
