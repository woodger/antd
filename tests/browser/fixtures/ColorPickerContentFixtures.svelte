<script lang="ts">
  import { ColorPicker, ConfigProvider, type ColorPickerPreset } from '@woodger/antd';

  let { direction }: { direction: 'ltr' | 'rtl'; } = $props();
  let phase = $state(0);
  let events = $state<string[]>([]);
  const theme = { token: { motion: false } };
  const presets: readonly ColorPickerPreset[] = [
    { key: 'brand', label: ['Brand ', [emblem, ' ', false, 0]], colors: ['#f50'] },
    { key: 'neutral', label: ['Neutral ', [null, 0]], defaultOpen: false, colors: ['#000'] }
  ];

  function record(event: string) {
    events = [...events, event];
  }
</script>

{#snippet emblem()}<strong data-preset-emblem>{phase ? 'Second' : 'First'}</strong>{/snippet}

<button id="probe-update" type="button" onclick={() => { phase += 1; }}>Change palette headings</button>
<output id="probe-phase">{phase}</output>
<ConfigProvider {direction} {theme}>
  <ColorPicker open defaultValue="#1677ff" {presets}
    onChange={(_color, css) => record('change:' + css)}
    onChangeComplete={color => record('complete:' + color.toCssString())} />
</ConfigProvider>
<output id="probe-events">{events.join('|')}</output>
