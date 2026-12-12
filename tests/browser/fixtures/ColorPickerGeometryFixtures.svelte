<script lang="ts">
  import { ColorPicker, ConfigProvider, enUS } from '@woodger/antd';
  import {
    colorPickerGeometryButton, colorPickerGeometryCases, colorPickerGeometryFrame,
    colorPickerGeometryPresets, colorPickerGeometrySpace
  } from './color-picker-geometry-cases';

  const params = new URLSearchParams(typeof window === 'undefined' ? '' : location.search);
  const sample = colorPickerGeometryCases.find(entry => entry.name === params.get('sample'));
  const theme = { token: { motion: params.has('motion') } };
  let container = $state<HTMLDivElement>();
  let selected = $state('#1677ff');

  // The same portal stays visible while its scroll container changes size and scroll offset.
  function getContainer() {
    return container ?? document.body;
  }
</script>

{#snippet contents()}
  <div style={`position:absolute;${sample?.anchor}`}>
    <ColorPicker defaultValue="#1677ff" presets={colorPickerGeometryPresets}
      placement={sample?.placement} autoAdjustOverflow={sample?.adjust}
      getPopupContainer={sample?.body ? undefined : getContainer}
      styles={sample?.popupStyle ? { popup: { root: sample.popupStyle } } : undefined}
      classNames={theme.token.motion ? { popup: { root: 'motion-audit-popup' } } : undefined}
      onChange={color => { selected = color.toHexString(); }}>
      <button id="geometry-anchor" style={colorPickerGeometryButton}>Choose color</button>
    </ColorPicker>
  </div>
{/snippet}

{#if sample}
  <ConfigProvider {theme} locale={enUS}>
    <section id="color-picker-geometry-fixture" style="height:1550px;">
      <output aria-label="Current color">{selected}</output>
      <div id="geometry-frame" style={colorPickerGeometryFrame + sample.frame}>
        <div style={colorPickerGeometrySpace}>
          {#if sample.wrapper}
            <div bind:this={container} id="geometry-portal" style={sample.wrapper}>
              {@render contents()}
            </div>
          {:else}
            <div bind:this={container} id="geometry-portal" style="
              position:absolute;
              inset:0;
            ">
              {@render contents()}
            </div>
          {/if}
        </div>
      </div>
    </section>
  </ConfigProvider>
{/if}
