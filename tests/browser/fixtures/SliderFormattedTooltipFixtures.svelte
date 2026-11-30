<script lang="ts">
  import { createRawSnippet, untrack } from 'svelte';
  import { ConfigProvider, Slider, type SliderTooltipConfig, type TooltipContent } from '@woodger/antd';
  import reference from './ant-design-slider-formatted-tooltip-reference.json'
    with { type: 'json' };

  let { profile, initialPhase = 0 }: { profile: string; initialPhase?: number; } = $props();
  const { labels, phases } = reference.settings;
  const theme = { token: { motion: false } };
  const style = { width: 320, margin: 100 };
  let phase = $state(untrack(() => initialPhase));
  let mode = $derived(phases[phase]);
  let events = $state<Array<[string, number | number[]]>>([]);
  let tooltip = $derived<SliderTooltipConfig>({
    rootClassName: 'probe-slider-popup',
    open: profile === 'active-range' ? undefined : true,
    formatter: mode === 'disabled-formatter' ? null : format
  });

  /** Supplies a Snippet keyed by the value, alongside scalar and nested array output. */
  function format(value: number): TooltipContent {
    if (mode === 'zero') return 0;
    if (mode === 'boolean') return true;
    if (mode === 'empty-value') return null;

    const valueSnippet = createRawSnippet(() => ({
      render: () => `<strong data-probe-value="${value}">${value}</strong>`
    }));
    return ['Value ', [false, null, valueSnippet, [' units']]];
  }
</script>

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Next format</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme}>
  {#if profile === 'single'}
    <Slider defaultValue={25} {style} ariaLabelForHandle={labels[0]} {tooltip}
      onChange={value => { events.push(['change', value]); }}
      onChangeComplete={value => { events.push(['complete', value]); }} />
  {:else}
    <Slider range defaultValue={[25, 75]} {style} ariaLabelForHandle={labels} {tooltip}
      onChange={value => { events.push(['change', value]); }}
      onChangeComplete={value => { events.push(['complete', value]); }} />
  {/if}
</ConfigProvider>
<output id="probe-events">{JSON.stringify(events)}</output>
