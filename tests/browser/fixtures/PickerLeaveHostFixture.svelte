<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import {
    ConfigProvider, DatePicker, TimePicker, enUS, RangePicker, TimeRangePicker
  } from '@woodger/antd';
  import {
    pickerLeaveHostClass, pickerLeaveHostFooter, pickerLeaveHostIds as ids,
    pickerLeaveHostMotion, pickerLeaveHostProfiles
  } from '../picker/picker-leave-host-driver';

  const search = new URLSearchParams(location.search);
  const id = search.get('profile') ?? pickerLeaveHostProfiles[0].id;
  const profile = pickerLeaveHostProfiles.find(candidate => candidate.id === id);
  if (!profile) throw new Error('Missing picker leave profile ' + id);

  const { family, change, removeFirst, motion, firstOpenHost } = profile;
  const range = family.endsWith('-range');
  const time = family.startsWith('time');
  const start = dayjs('2025-10-15T10:15:00');
  const end = start.add(time ? 2 : 5, time ? 'hour' : 'day');
  const pair: [Dayjs, Dayjs] = [start, end];
  const theme = { token: { motion: motion !== false } };
  const classes = { popup: { root: pickerLeaveHostClass } };
  let open = $state(!firstOpenHost);
  let hostMounted = $state(!firstOpenHost);
  let changed = $state(false);
  const moved = $derived(changed && change !== 'stable' && change !== 'release');
  const getter = $derived(changed && change === 'release' ? undefined
    : changed && (change === 'stable' || change === 'leave') ? lookupAlternate : lookup);

  /** Записывает порядок наблюдаемых действий без реактивной связи с содержимым панели. */
  function record(id: string, value: string | boolean, unique = false) {
    const trace = document.getElementById(id);
    if (!trace) throw new Error('Missing picker trace ' + id);

    const entries: (string | boolean)[] = JSON.parse(trace.textContent || '[]');
    if (!unique || entries.at(-1) !== value) {
      trace.textContent = JSON.stringify([...entries, value]);
    }
  }

  /** Ищет назначение в документе фактического корня компонента. */
  function lookup(anchor?: HTMLElement) {
    if (!anchor?.classList.contains('ant-picker')) throw new Error('Missing picker root');
    const doc = anchor.ownerDocument;
    const next = doc.querySelector<HTMLElement>('[data-picker-leave-target]') ?? doc.body;
    record(ids.lookups, next.id || 'body', true);
    return next;
  }

  /** Позволяет сменить функцию поиска даже при сохранении самого контейнера. */
  function lookupAlternate(anchor?: HTMLElement) {
    return lookup(anchor);
  }

  /** Записывает фактического предка футера в момент монтажа и очистки. */
  function recordFooter(node: HTMLInputElement) {
    const hostSelector = '[data-picker-leave-host]';
    record(ids.footers, `mount:${node.closest(hostSelector)?.id ?? 'default'}`);
    return () => record(ids.footers, `unmount:${node.closest(hostSelector)?.id ?? 'default'}`);
  }

  /** Владелец может закрыть панель и назначить другой контейнер одним обновлением. */
  function close() {
    if (change === 'close') changed = true;
    open = false;
  }

  /** Создаёт контейнер в том же обновлении владельца, что и первое открытие. */
  function reopen() {
    hostMounted = true;
    open = true;
  }

  /** Принимает запросы закрытия от Escape и щелчка вне панели. */
  function request(next: boolean) {
    record(ids.requests, next);
    if (!next) close();
  }

  const options = $derived({
    transitionName: pickerLeaveHostMotion, classNames: classes, onOpenChange: request,
    getPopupContainer: range ? undefined : getter
  });
</script>

<output id={ids.requests}></output>
<output hidden id={ids.lookups}></output>
<output hidden id={ids.footers}></output>
{#snippet footer()}
  <input aria-label={pickerLeaveHostFooter} value="Initial picker footer" {@attach recordFooter} />
{/snippet}
{#snippet firstHost()}
  {#if hostMounted && (!moved || !removeFirst)}
    <div id={ids.first} data-picker-leave-host data-picker-leave-target={!moved || undefined}></div>
  {/if}
{/snippet}

<ConfigProvider locale={enUS} {theme} getPopupContainer={range ? getter : undefined}>
  <section id={ids.fixture} style:margin="120px">
    <button id={ids.close} type="button" onclick={close}>Apply close</button>
    <button id={ids.change} type="button" onclick={() => changed = true}>Update container</button>
    <button id={ids.reopen} type="button" onclick={reopen}>Apply open</button>
    <button id={ids.outside} type="button">Outside picker</button>
    {#if firstOpenHost === 'before'}{@render firstHost()}{/if}
    <div id={ids.control}>
      {#if family === 'date-range'}
        <RangePicker {...options} {open}
          defaultValue={pair} renderExtraFooter={footer} />
      {:else if family === 'time-range'}
        <TimeRangePicker {...options} {open}
          defaultValue={pair} renderExtraFooter={footer} />
      {:else if family === 'time'}
        <TimePicker {...options} {open} defaultValue={start} renderExtraFooter={footer} />
      {:else}
        <DatePicker {...options} {open} defaultValue={start} renderExtraFooter={footer} />
      {/if}
    </div>
    {#if firstOpenHost !== 'before'}{@render firstHost()}{/if}
    {#if moved}<div id={ids.second} data-picker-leave-host data-picker-leave-target></div>{/if}
  </section>
</ConfigProvider>
