<script lang="ts">
  import { ConfigProvider, Rate, type RateProps } from '@woodger/antd';
  import reference from './ant-design-rate-character-reference.json' with { type: 'json' };

  let { direction }: { direction: 'ltr' | 'rtl'; } = $props();
  const { titles, emphasis, phases } = reference.settings;
  const theme = { token: { motion: false } };
  let phase = $state(0);
  let events = $state<number[]>([]);
  let character = $derived.by<RateProps['character']>(() => {
    const mode = phases[phase];
    if (mode === 'initial' || mode === 'updated') {
      return [titles[phase], [false, 0, [' ', null, detail]]];
    }
    if (mode === 'boolean') return true;
    if (mode === 'null') return null;
    return undefined;
  });
</script>

{#snippet detail()}<b data-probe-symbol>{emphasis[phase]}</b>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change character</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme} {direction}>
  <Rate aria-label="Probe rating" count={3} defaultValue={1.5} allowHalf {character}
    onChange={value => { events.push(value); }} />
</ConfigProvider>
<output id="probe-events">{JSON.stringify(events)}</output>
