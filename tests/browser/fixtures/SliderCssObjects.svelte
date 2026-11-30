<script lang="ts">
  import { ConfigProvider, Slider, type SliderClassNames } from '@woodger/antd';
  import source from './ant-design-slider-css-object-reference.json';

  const { settings } = source;
  const provider = { ...settings.provider, styles: () => settings.provider.styles };
  const theme = { token: { motion: false } };
  const classNames: SliderClassNames = {
    root: 'probe-root',
    rail: 'probe-rail',
    tracks: 'probe-tracks',
    track: 'probe-track',
    handle: 'probe-handle'
  };
  const tooltip = { open: true, placement: 'bottom' } as const;
  let phase = $state(0);
  let events = $state<string[]>([]);
  let values = $derived(settings.phases[phase]);
  let marks = $derived({
    0: 'Start',
    20: { label: 'Twenty', style: values.mark },
    100: 'End'
  });

  // The property identifies each dot independently of the rendered label.
  function dotStyle(point: number) {
    return { ...settings.baseDot, '--probe-dot': point };
  }

  // Record both public callbacks so style updates are checked for spurious events.
  function append(name: string, event: string, value: number | number[]) {
    events.push(name + ':' + event + ':' + JSON.stringify(value));
  }
</script>

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider slider={provider} {theme}>
  {#each settings.profiles as { name, props } (name)}
    <section id={'probe-' + name} style="width:440px;
      margin:28px">
      {#if Array.isArray(props.defaultValue)}
        <Slider range defaultValue={props.defaultValue} ariaLabelForHandle={props.ariaLabelForHandle}
          {marks} dots step={20} {classNames} style={values.direct} styles={() => values.slots}
          {dotStyle} activeDotStyle={values.activeDot} {tooltip}
          onChange={value => append(name, 'change', value)}
          onChangeComplete={value => append(name, 'complete', value)} />
      {:else}
        <Slider defaultValue={props.defaultValue} ariaLabelForHandle={props.ariaLabelForHandle}
          {marks} dots step={20} {classNames} style={values.direct} styles={() => values.slots}
          {dotStyle} activeDotStyle={values.activeDot} {tooltip}
          onChange={value => append(name, 'change', value)}
          onChangeComplete={value => append(name, 'complete', value)} />
      {/if}
    </section>
  {/each}
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
