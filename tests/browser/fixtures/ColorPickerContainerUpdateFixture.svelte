<script lang="ts">
  import { ColorPicker, ConfigProvider, type Color, type ColorPickerProps } from '@woodger/antd';
  import type { Snippet } from 'svelte';

  const params = new URLSearchParams(globalThis.location?.search);
  const profile = params.get('profile');
  const inherited = params.get('mode') === 'provider';
  const lateHost = profile === 'added' || profile === 'replaced' || profile === 'opening';
  const theme = { token: { motion: false } };
  const presets: ColorPickerProps['presets'] = [{
    label: 'Palette', colors: ['#d84212'], defaultOpen: true
  }];
  const initialDraft = 'Initial draft';
  let updated = $state(false);
  let open = $state(profile !== 'opening');
  let lookedUp = $state(false);
  let events = $state<string[]>([]);
  const value = $derived(profile === 'preset' ? undefined : updated ? '#d84212' : '#1358ad');

  /** Reads the host from the DOM without closing over the controlled color. */
  function lookup(trigger?: HTMLElement) {
    lookedUp = true;
    const doc = trigger?.ownerDocument ?? document;
    const mounted = doc.querySelector<HTMLElement>('[data-palette-target="mounted"]');
    return mounted ?? doc.querySelector<HTMLElement>('[data-palette-target]') ?? doc.body;
  }

  /** Commits the new color and any host change together. */
  function update() {
    updated = true;
    if (profile !== 'closed') open = true;
  }

  /** Retains the public callback order for the uncontrolled preset selection. */
  function record(event: string, color: Color) {
    events.push(`${event}:${color.toHexString().toUpperCase()}`);
  }
</script>

{#snippet panelRender(panel: Snippet)}
  <input aria-label="Palette draft" value={initialDraft} />
  {@render panel()}
{/snippet}

<section id="palette-container-update-fixture">
  {#if profile !== 'replaced' || !updated}
    <div id="palette-host-one" data-palette-host data-palette-target></div>
  {/if}
  <div style="margin:120px">
    <button id="palette-update" type="button" onclick={update}>Update color</button>
    {#if profile === 'closed'}
      <button id="palette-close" type="button" onclick={() => open = false}>Close palette</button>
      <button id="palette-reopen" type="button" onclick={() => open = true}>Reopen palette</button>
    {/if}
    <output id="palette-lookup">{lookedUp}</output>
    <output id="palette-update-events">{JSON.stringify(events)}</output>
    <ConfigProvider {theme} getPopupContainer={inherited ? lookup : undefined}>
      <ColorPicker {open} {value} {presets} {panelRender} showText defaultValue="#1358ad"
        getPopupContainer={inherited ? undefined : lookup}
        onChange={color => record('change', color)}
        onChangeComplete={color => record('complete', color)}
        onOpenChange={next => { open = next; }} />
    </ConfigProvider>
  </div>
  {#if !lateHost || updated}
    <div id="palette-host-two" data-palette-host
      data-palette-target={lateHost ? 'mounted' : undefined}></div>
  {/if}
</section>
