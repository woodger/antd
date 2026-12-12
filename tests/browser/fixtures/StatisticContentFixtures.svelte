<script lang="ts">
  import {
    ConfigProvider, Statistic, StatisticTimer, type RenderEmptyContent, type StatisticValue
  } from '@woodger/antd';
  import type { Snippet } from 'svelte';
  import reference from './ant-design-statistic-content-reference.json' with { type: 'json' };

  let { id }: { id: string; } = $props();
  const { clock, elapsed, values, profiles } = reference.settings;
  let profile = $derived(profiles.find(item => item.id === id) ?? profiles[0]);
  let direction = $derived<'ltr' | 'rtl'>(profile.direction === 'rtl' ? 'rtl' : 'ltr');
  const theme = { token: { motion: false } };
  const classNames = {
    title: 'probe-title', prefix: 'probe-prefix', value: 'probe-value', suffix: 'probe-suffix'
  };
  const styles = {
    title: { outlineOffset: 5 }, prefix: { letterSpacing: 1 },
    value: { outlineOffset: 2 }, suffix: { paddingInlineEnd: 3 }
  };
  let phase = $state(0);
  let presses = $state(0);
  let title = $derived<RenderEmptyContent>(phase < 3
    ? ['Latency ', [false, titleButton, ' ', null, 0]] : phase === 3);
  let prefix = $derived<RenderEmptyContent>(phase < 3 ? ['$', [null, 0, ' ']] : phase === 3 ? [] : 0);
  let suffix = $derived<RenderEmptyContent>(phase < 3
    ? [unit, [null, ' ', 0]] : phase === 3 ? false : [0]);
  let value = $derived(profile.timer ? clock - elapsed[phase] * 1000 : values[phase]);
  let metricProps = $derived({
    prefixCls: profile.prefix, class: 'probe-root', classNames, styles, title, prefix, suffix,
    value, loading: phase === 2, formatter, valueRender: wrap
  });

  function formatter(input: StatisticValue): RenderEmptyContent {
    if (phase < 3) {
      return [input, [' ', false, marker, [' ', 0]]];
    }

    return phase === 3 ? true : null;
  }
</script>

{#snippet titleButton()}
  <button type="button" data-title-button onclick={() => { presses += 1; }}>Details {presses}</button>
{/snippet}
{#snippet marker()}<b data-formatted-mark>{phase === 0 ? 'A' : 'B'}</b>{/snippet}
{#snippet unit()}<i>ms</i>{/snippet}
{#snippet wrap(node: Snippet)}<mark data-value-owner>{@render node()}</mark>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change statistic</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {direction} {theme}>
  <input id="probe-editor" aria-label="Draft" value="Draft" />
  {#if profile.timer}
    <StatisticTimer {...metricProps} type="countup" format="HH:mm:ss" />
  {:else}
    <Statistic {...metricProps} />
  {/if}
</ConfigProvider>
