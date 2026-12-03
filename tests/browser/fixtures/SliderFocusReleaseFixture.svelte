<script lang="ts">
  import { ConfigProvider, Slider, type SliderTooltipConfig } from '@woodger/antd';
  import { sliderFocusReleaseCases } from '../slider/slider-focus-release-driver';

  const id = new URLSearchParams(location.search).get('sample');
  const sample = sliderFocusReleaseCases.find(value => value.id === id);
  if (!sample) throw new Error('Missing slider focus release case');
  const theme = { token: { motion: false } };
  const tooltip: SliderTooltipConfig = {
    arrow: false,
    open: sample.mode === 'pinned' ? true : undefined,
    formatter: sample.action === 'drag' ? () => 'Dragged value' : undefined
  };
</script>

<section id="slider-focus-release-fixture" style="padding: 120px">
  <ConfigProvider {theme}>
    <div id="slider-release-stage" style="width: 350px">
      {#if sample.mode === 'single'}
        <Slider defaultValue={25} ariaLabelForHandle="Value" {tooltip} />
      {:else}
        <Slider range defaultValue={[25, 75]} ariaLabelForHandle={['Lower', 'Upper']} {tooltip} />
      {/if}
    </div>
  </ConfigProvider>
  <button id="release-target" type="button" style="margin-top: 100px"
    onmousedown={event => event.preventDefault()}>Release without moving focus</button>
</section>
