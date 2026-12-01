<script lang="ts">
  import { ConfigProvider, Slider, type SliderTooltipConfig } from '@woodger/antd';
  import reference from './ant-design-slider-handle-hover-reference.json' with { type: 'json' };

  let { id }: { id: string; } = $props();
  let profile = $derived(reference.settings.profiles.find(item => item.id === id)
    ?? reference.settings.profiles[0]);
  let orientation = $derived<'vertical' | 'horizontal'>(
    profile.orientation === 'vertical' ? 'vertical' : 'horizontal'
  );
  let direction = $derived<'rtl' | 'ltr'>(profile.direction === 'rtl' ? 'rtl' : 'ltr');
  let style = $derived(orientation === 'vertical' ? { margin: 0, height: 280 }
    : { margin: 0, width: 300 });
  let theme = $derived({
    token: { motion: false },
    components: profile.themed ? { Slider: reference.settings.component } : undefined
  });
  let events = $state<Array<[name: string, value: boolean | number]>>([]);
  let ownedValue = $state<number>();
  const ownerValues = new Set(reference.settings.stationarity);
  let tooltip = $derived<SliderTooltipConfig | undefined>(profile.noTooltip ? { formatter: null }
    : profile.requests ? { alignPoint: true, mouseEnterDelay: 0.04, mouseLeaveDelay: 0.04,
        onOpenChange: open => { events.push(['open', open]); } }
      : undefined);
</script>

<ConfigProvider {theme} {direction}>
  <div style="margin: 140px">
    <Slider rootClassName="probe-slider" defaultValue={40} value={ownedValue}
      {style} {tooltip} {orientation}
      reverse={profile.reverse} disabled={profile.disabled} prefixCls={profile.prefix}
      ariaLabelForHandle="Measured handle" onChange={value => { events.push(['change', value]); }}
      onChangeComplete={value => { events.push(['complete', value]); }} />
  </div>
  <output id="probe-events">{JSON.stringify(events)}</output>
  {#each ownerValues as value}
    <button type="button" data-value={value} onclick={() => { ownedValue = value; }}>
      Set Slider to {value}
    </button>
  {/each}
</ConfigProvider>
