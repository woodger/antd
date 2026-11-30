<script lang="ts">
  import { ConfigProvider, InputNumber, type InputNumberSlots } from '@woodger/antd';
  import source from './ant-design-input-number-css-object-reference.json';

  const { settings } = source;
  const provider = { ...settings.provider, styles: () => settings.provider.styles };
  const theme = { token: { motion: false } };
  const classNames: InputNumberSlots = {
    root: 'probe-root',
    prefix: 'probe-prefix',
    suffix: 'probe-suffix',
    input: 'probe-input',
    actions: 'probe-actions'
  };
  let phase = $state(0);
  let events = $state<string[]>([]);
  let styles = $derived(settings.phases[phase]);

  // Publishes the edit trace through the fixture output.
  function append(name: string, event: string) {
    events.push(name + ':' + event);
  }
</script>

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider inputNumber={provider} {theme}>
  {#each settings.profiles as { name, props } (name)}
    <section id={'probe-' + name} style="margin:24px">
      <InputNumber defaultValue={props.defaultValue} prefix={props.prefix} suffix={props.suffix}
        mode={props.mode === 'spinner' ? 'spinner' : undefined} aria-label={name}
        {classNames} style={styles.direct} styles={() => styles.slots}
        onChange={value => append(name, 'change:' + value)}
        onStep={(value, info) => append(
          name,
          'step:' + value + ':' + info.type + ':' + info.emitter
        )} />
    </section>
  {/each}
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
