<script lang="ts">
  import { flushSync } from 'svelte';
  import { StatisticTimer } from '@woodger/antd';
  import {
    timerOwnerDeadline, timerOwnerNextDeadline, type TimerOwnerEvent
  } from '../statistic/statistic-timer-owner-driver';

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = query.get('profile') ?? 'plain';
  const events = $state<TimerOwnerEvent[]>([]);
  let revision = $state(0);
  const mounted = $derived(profile !== 'unmount' || revision === 0);
  const value = $derived(profile === 'retarget' && revision > 0
    ? timerOwnerNextDeadline : timerOwnerDeadline);
  const handlers = $derived(timerCallbacks(revision));

  /** Associates both listeners with the owner's render, independently of the deadline. */
  function timerCallbacks(rendered: number) {
    const hasFinish = profile === 'remove-handler-at-finish' ? rendered === 0
      : profile !== 'add-handler-at-finish' || rendered > 0;

    return {
      onChange(remaining: number) {
        events.push(['change', rendered, remaining]);
        const update = profile === 'replace-before-finish' || remaining < 0;
        if (rendered === 0 && profile !== 'plain' && update) {
          flushSync(() => { revision = 1; });
        }
      },
      onFinish: hasFinish ? () => { events.push(['finish', rendered]); } : undefined
    };
  }
</script>

<section id="timer-owner-fixture" data-revision={revision}>
  {#if mounted}<StatisticTimer type="countdown" {value} format="SSS" {...handlers} />{/if}
  <output id="timer-owner-events">{JSON.stringify(events)}</output>
</section>
