<script lang="ts">
  import { ConfigProvider, Slider } from '@woodger/antd';
  import {
    getSliderTooltipOptions, sliderTooltipTheme, type SliderTooltipStyleProfile
  } from '../slider/slider-tooltip-styles-driver';

  let { profile }: { profile: SliderTooltipStyleProfile } = $props();
  const theme = { token: { motion: false } };
  const style = { width: 320, margin: 100 };
  let phase = $state(0);
  const tooltip = $derived(getSliderTooltipOptions(profile, phase));
</script>

<ConfigProvider {theme} tooltip={sliderTooltipTheme}>
  <button id="probe-update" type="button" onclick={() => { phase += 1; }}>Update</button>
  {#if profile === 'pinned-range' || profile === 'active-range'}
    <Slider range defaultValue={[25, 75]} {style} {tooltip} />
  {:else}
    <Slider defaultValue={25} {style} {tooltip} />
  {/if}
</ConfigProvider>
