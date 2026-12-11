<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ColorPicker, ConfigProvider, enUS, type ColorPickerPanelRender, type ColorPickerTextRender
  } from '@woodger/antd';
  import {
    colorProducerDefault, colorProducerPresets, type ColorProducerPanel
  } from '../color-picker-render-producer-driver';

  let { panel, initiallyOpen = false }: { panel: ColorProducerPanel; initiallyOpen?: boolean; } = $props();
  let open = $state(untrack(() => initiallyOpen));
  let events = $state<string[]>([]);
  const theme = { token: { motion: false } };

  /** Accepts open requests so a hydrated, initially open picker can still dismiss itself. */
  function onOpenChange(next: boolean) {
    events.push('open:' + next);
    open = next;
  }

  const showText: ColorPickerTextRender = {
    /** Uses the actual Color to choose the trigger content after each preset click. */
    render(color) {
      const hex = color.toHexString().toLowerCase();
      if (hex === colorProducerDefault) {
        return 0;
      }
      if (hex === '#ff5500') {
        return [label, [' ', hex, ' / ', 0, false]];
      }
      return null;
    }
  };

  const panelRender: ColorPickerPanelRender = {
    /** Keeps the default composition, reverses the controls, or replaces them all. */
    render(original, { components }) {
      if (panel === 'empty') {
        return null;
      }

      const content = panel === 'parts' ? [components.Presets, components.Picker] : [original];
      return [panelHeading, content, 0, false];
    }
  };
</script>

{#snippet label()}<strong data-produced-color-label>Color</strong>{/snippet}
{#snippet panelHeading()}
  <label data-produced-color-panel>Palette note<input aria-label="Palette note" /></label>
{/snippet}

<ConfigProvider locale={enUS} {theme}>
  <ColorPicker {open} {onOpenChange} defaultValue={colorProducerDefault} presets={colorProducerPresets}
    {showText} {panelRender}
    onChange={(_color, css) => events.push('change:' + css)}
    onChangeComplete={color => events.push('complete:' + color.toCssString())} />
</ConfigProvider>
<output data-color-producer-events>{JSON.stringify(events)}</output>
