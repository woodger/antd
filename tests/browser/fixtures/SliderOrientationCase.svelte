<script lang="ts">
  import { ConfigProvider, Slider } from '@woodger/antd';
  import { sliderOrientationCases, sliderOrientationClasses } from './slider-orientation-cases';

  let phase = $state(0);
  const props = $derived(sliderOrientationCases[phase]);
  const sliderStyle = {
    width: '240px',
    height: '140px'
  };
</script>

<main data-orientation-phase={phase} style="width:360px">
  <button type="button" onclick={() => { phase += 1; }}>Change Slider orientation</button>
  <ConfigProvider direction="rtl">
    <Slider orientation={props?.orientation} vertical={props?.vertical} defaultValue={30}
      tooltip={false} classNames={sliderOrientationClasses}
      ariaLabelForHandle="Single handle" style={sliderStyle} />
    <Slider orientation={props?.orientation} vertical={props?.vertical} range defaultValue={[15, 75]}
      tooltip={false} classNames={sliderOrientationClasses}
      ariaLabelForHandle={['Range start', 'Range end']} style={sliderStyle} />
  </ConfigProvider>
</main>
