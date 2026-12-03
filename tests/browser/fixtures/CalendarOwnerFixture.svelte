<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { flushSync } from 'svelte';
  import {
    Calendar, ConfigProvider, enUS, type CalendarHeaderRenderInfo, type CalendarMode,
    type CalendarSelectInfo
  } from '@woodger/antd';
  import source from '../../reference/ant-design-calendar-owner-reference.json' with { type: 'json' };

  type CallbackKind = 'panel' | 'change' | 'select';
  type CallbackDetail = CalendarMode | CalendarSelectInfo['source'];
  type Callback = [CallbackKind, number, string, CallbackDetail?];

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = query.get('profile');
  const matched = source.profiles.find(entry => entry.scenario.id === profile);
  const { scenario } = matched ?? source.profiles[0];
  const theme = { token: { motion: false } };
  const customDate = dayjs(source.customValue);
  let owner = $state(0);
  let value = $state.raw(dayjs(source.initialValue));
  let mode = $state<CalendarMode>(scenario.initialMode === 'year' ? 'year' : 'month');
  let callbacks = $state<Callback[]>([]);
  const listeners = $derived(listenersFor(owner));
  const mounted = $derived(!owner || !scenario.update?.remove);

  /** Gives the Calendar new listeners whenever the owner publishes an update. */
  function listenersFor(revision: number) {
    const notifySelection = !revision && scenario.initiallyNoSelect ? undefined
      : (date: Dayjs, info: CalendarSelectInfo) => record('select', revision, date, info.source);
    return {
      onPanelChange: (date: Dayjs, next: CalendarMode) => record('panel', revision, date, next),
      onChange: (date: Dayjs) => record('change', revision, date),
      onSelect: notifySelection
    };
  }

  /** Updates the owner during the designated callback, before the next callback runs. */
  function record(kind: CallbackKind, revision: number, date: Dayjs, detail?: CallbackDetail) {
    const entry: Callback = [kind, revision, date.toISOString()];
    if (detail !== undefined) {
      entry.push(detail);
    }
    callbacks.push(entry);

    const update = scenario.update;
    if (revision || update?.at !== kind) {
      return;
    }

    flushSync(() => {
      owner = 1;
      if (update.value) {
        value = dayjs(update.value);
      }
      if (update.mode === 'month' || update.mode === 'year') {
        mode = update.mode;
      }
    });
  }
</script>

{#snippet customHeader(info: CalendarHeaderRenderInfo)}
  <button type="button" onclick={() => info.onChange(customDate)}>Custom selection</button>
{/snippet}

<section id="calendar-owner-fixture" aria-label="Calendar owner fixture">
  <ConfigProvider locale={enUS} {theme}>
    {#if mounted}
      <Calendar {value} {mode} {...listeners} fullscreen={false}
        headerRender={scenario.custom ? customHeader : undefined} />
    {/if}
  </ConfigProvider>
  <output id="calendar-owner-events">{JSON.stringify(callbacks)}</output>
</section>
