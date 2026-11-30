<script lang="ts">
  import { Alert, ConfigProvider, Divider, Statistic, StatisticTimer } from '@woodger/antd';
  import source from './ant-design-content-css-object-reference.json';

  let { mode }: { mode: keyof typeof source.frames; } = $props();
  let phase = $state(0);
  const { profiles, phases, endTime } = source.settings;
  let style = $derived(phases[phase]);
</script>

{#snippet editor()}
  <input id="probe-editor" aria-label="Draft" value="Seed" />
{/snippet}

<button type="button" id="probe-update" onclick={() => phase += 1}>Update styles</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider
  alert={{ ...profiles.alert.provider, styles: () => profiles.alert.provider.styles }}
  divider={{ ...profiles.divider.provider, styles: () => profiles.divider.provider.styles }}
  statistic={{ ...profiles.statistic.provider, styles: () => profiles.statistic.provider.styles }}>
  {#if mode === 'alert'}
    <Alert {style} classNames={profiles.alert.classNames} styles={() => profiles.alert.styles}
      title="Notice" description="Details" action={editor} showIcon closable />
  {:else if mode === 'divider' || mode === 'divider-line'}
    <Divider {style} classNames={profiles.divider.classNames}
      styles={() => profiles.divider.styles} children={mode === 'divider' ? 'Summary' : undefined} />
  {:else if mode === 'statistic-timer'}
    <StatisticTimer {style} classNames={profiles.statistic.classNames}
      styles={() => profiles.statistic.styles} type="countdown"
      value={endTime} title="Remaining" prefix="[" suffix="]" />
  {:else}
    <Statistic {style} classNames={profiles.statistic.classNames}
      styles={() => profiles.statistic.styles} value={1234.25}
      title="Balance" prefix="$" suffix="USD" />
  {/if}
  {#if mode !== 'alert'}{@render editor()}{/if}
</ConfigProvider>
