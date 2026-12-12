<script lang="ts">
  import { ConfigProvider, FloatButton, FloatButtonGroup, FloatButtonBackTop } from '@woodger/antd';
  import source from './ant-design-float-button-css-object-reference.json';

  const { provider, phases } = source.settings;
  const theme = { token: { motion: false } };
  const floatButtonGroup = { style: provider.style, styles: () => provider.slots };
  const floatButton = { style: provider.button };
  const getTarget = () => document.getElementById('probe-scroll');
  let phase = $state(0);
  let current = $derived(phases[phase]);
  let events = $state<string[]>([]);
</script>

<input id="probe-update" type="hidden" oninput={() => { phase += 1; }} />
<output id="probe-phase">{phase}</output>
<ConfigProvider {theme} {floatButtonGroup} {floatButton}>
  <FloatButton class="probe-float-button" shape="square" content="Top" icon="+"
    styles={() => current.buttonSlots}
    style={{ insetInlineEnd: 40, bottom: 320, ...current.button }} />

  <FloatButtonGroup class="probe-float-flex" shape="circle" styles={() => current.slots}
    style={{ insetInlineEnd: 240, bottom: 100, ...current.group }}>
    <FloatButton icon="1" />
  </FloatButtonGroup>

  <FloatButtonGroup class="probe-float-group" shape="square" trigger="click" content="Menu"
    styles={({ props }) => props.placement === 'top' ? current.slots : undefined}
    style={{ insetInlineEnd: 120, bottom: 180, ...current.group }}
    onOpenChange={open => { events.push('open:' + open); }}
    onclick={() => { events.push('trigger'); }}>
    <FloatButton class="probe-float-child" content="Item" icon="2" style={current.child}
      styles={({ props }) => props.shape === 'square' ? current.childSlots : undefined} />
  </FloatButtonGroup>

  <div id="probe-scroll" style="height:100px;
    overflow:auto">
    <div style="height:700px"></div>
  </div>
  <FloatButtonBackTop class="probe-float-back-top" showProgress visibilityHeight={0}
    target={getTarget} duration={0}
    style={{ insetInlineEnd: 40, bottom: 70, ...current.backTop }} />
  <output id="probe-events">{JSON.stringify(events)}</output>
</ConfigProvider>
