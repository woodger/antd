<script lang="ts">
  import { ConfigProvider, Slider, type SliderMarks } from '@woodger/antd';
  import reference from './ant-design-slider-mark-content-reference.json'
    with { type: 'json' };

  let { profile }: { profile: string; } = $props();
  const { labels, titles, emphases, styles } = reference.settings;
  const theme = { token: { motion: false } };
  const style = { width: 340, margin: 100 };
  const tooltip = { open: false };
  let phase = $state(0);
  let events = $state<Array<[string, number | number[]]>>([]);
  let marks = $derived<SliderMarks>({
    0: 0,
    20: [titles[phase], [false, 0, [null, ' dB']]],
    40: { label: ['Add ', [emphasis, false]], style: styles[phase] },
    50: null,
    60: [null, [false]],
    80: true,
    100: 'Finish'
  });
</script>

{#snippet emphasis()}<em data-probe-choice>{emphases[phase]}</em>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change labels</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme}>
  {#if profile === 'single'}
    <Slider defaultValue={0} {style} ariaLabelForHandle={labels[0]} {tooltip} step={null}
      dots {marks}
      onChange={value => { events.push(['change', value]); }}
      onChangeComplete={value => { events.push(['complete', value]); }} />
  {:else}
    <Slider range defaultValue={[0, 100]} {style} ariaLabelForHandle={labels} {tooltip}
      step={null} dots {marks}
      onChange={value => { events.push(['change', value]); }}
      onChangeComplete={value => { events.push(['complete', value]); }} />
  {/if}
</ConfigProvider>
<output id="probe-events">{JSON.stringify(events)}</output>
