<script lang="ts">
  import '../style/base.css';
  import '../vendor/statistic.css';
  import { untrack } from 'svelte';
  import Statistic from './Statistic.svelte';
  import { formatStatisticTime } from './statistic-timer.engine';
  import {
    createStatisticTimerModel, type StatisticTimerRequest
  } from './statistic-timer.model.svelte.js';
  import type { StatisticTimerProps } from './statistic-timer.types';
  import type { StatisticValue } from './statistic.types';

  let {
    type,
    value,
    format = 'HH:mm:ss',
    onChange,
    onFinish,
    formatter: _formatter,
    valueRender: _valueRender,
    nativeElement = $bindable(),
    ...rest
  }: StatisticTimerProps = $props();
  let previousRequest: StatisticTimerRequest | undefined;
  const request = $derived.by(() => {
    const target = value;
    const mode = type;
    // A prop spread can be replaced when only the listeners change.
    if (!previousRequest || !Object.is(previousRequest.value, target)
      || previousRequest.type !== mode) {
      previousRequest = { value: target, type: mode };
    }
    return previousRequest;
  });
  const model = createStatisticTimerModel(() => request, () => ({ onChange, onFinish }));

  function formatValue(formatValue: StatisticValue) {
    if (model.now === undefined) {
      return '-';
    }

    const targetDate = new Date(formatValue);
    const target = targetDate.getTime();
    const now = Date.now();
    return formatStatisticTime(
      Math.max(type === 'countdown' ? target - now : now - target, 0),
      format
    );
  }

  $effect(() => {
    const current = request;
    return untrack(() => model.connect(current, {
      now: () => Date.now(),
      repeat: (callback, milliseconds) => {
        const timer = window.setInterval(callback, milliseconds);
        return () => window.clearInterval(timer);
      }
    }));
  });
</script>

<Statistic {...rest} {value} formatter={formatValue} bind:nativeElement />
