<script lang="ts">
  import { ColorPicker, ConfigProvider, type ColorPickerSlots } from '@woodger/antd';
  import source from './ant-design-color-picker-css-object-reference.json';

  const { settings } = source;
  const { format, ...props } = settings.props;
  const colorPicker = { ...settings.colorPicker, styles: () => settings.colorPicker.styles };
  const popover = { ...settings.popover, classNames: { container: 'probe-container' } };
  const theme = { token: { motion: false } };
  const classNames: ColorPickerSlots = {
    root: 'probe-root',
    body: 'probe-body',
    content: 'probe-content',
    description: 'probe-description',
    popup: { root: 'probe-popup' }
  };
  let phase = $state(0);
  let events = $state<string[]>([]);
  let styles = $derived(settings.phases[phase]);
</script>

<button id="probe-update" onclick={() => { phase += 1; }}>Next</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {colorPicker} {popover} {theme}>
  <div style="margin:32px">
    <ColorPicker {...props} format={format === 'hex' ? format : undefined} {classNames}
      style={styles.direct} styles={styles.slots}
      onOpenChange={open => events.push('open:' + open)}
      onChange={(_, value) => events.push('color:' + value)} />
  </div>
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
