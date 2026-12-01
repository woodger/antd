<script lang="ts">
  import { ConfigProvider, Rate, Segmented } from '@woodger/antd';
  import source from './ant-design-rate-segmented-css-object-reference.json';

  const { settings } = source;
  const segmented = { ...settings.provider.segmented, styles: () => settings.provider.segmented.styles };
  const theme = { token: { motion: false } };
  let phase = $state(0);
  let events = $state<string[]>([]);
  let styles = $derived(settings.phases[phase]);

  // Records value changes while subsequent style phases run with the same controls.
  function append(name: string, value: number | string) {
    events.push(name + ':' + value);
  }
</script>

{#snippet icon()}<span aria-hidden="true">●</span>{/snippet}

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider rate={settings.provider.rate} {segmented} {theme}>
  {@const options = [
    { value: 'view', label: 'View', icon },
    { value: 'edit', label: 'Edit', icon },
    { value: 'archive', label: 'Archive', disabled: true }
  ]}
  <div>
    <Rate count={4} defaultValue={2} aria-label="Quality" class="probe-rate" style={styles.rate}
      onChange={value => append('rate', value)} />
  </div>
  <Segmented {options} defaultValue="view" aria-label="Mode" classNames={{
    root: 'probe-segmented',
    item: 'probe-item',
    label: 'probe-label',
    icon: 'probe-icon'
  }} styles={() => styles.segmented.slots} style={styles.segmented.direct}
    onChange={value => append('segmented', value)} />
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
