<script lang="ts">
  import {
    ConfigProvider, Popconfirm, Popover, Slider, Tooltip, TypographyText, TooltipUniqueProvider,
    type SliderTooltipConfig, type TooltipProps
  } from '@woodger/antd';
  import type { PopupSurfaceProfile } from '../popup/popup-surface-driver';

  let { profile }: { profile: PopupSurfaceProfile; } = $props();
  let stage = $state(0);
  let requests = $state.raw<boolean[]>([]);
  const overrides = [
    {},
    { popupClassName: 'override-root', popupStyle: { fontSize: 24, paddingLeft: 7, width: 160 } },
    { popupClassName: '', popupStyle: {} },
    { popupClassName: undefined, popupStyle: undefined },
    {}
  ] satisfies Pick<TooltipProps, 'popupClassName' | 'popupStyle'>[];
  const surface = $derived({
    ...overrides[stage],
    open: profile === 'shared' ? undefined : true,
    rootClassName: 'authored-root',
    classNames: { root: 'semantic-root', container: 'semantic-container' },
    styles: {
      root: { fontSize: 19, paddingTop: 9, zIndex: 660 },
      container: { paddingBottom: 8, lineHeight: 1.2 }
    },
    zIndex: 612,
    mouseEnterDelay: 0,
    mouseLeaveDelay: 0
  });
  const overlay = $derived(sliderOptions(stage));
  const requestOptions: SliderTooltipConfig = {
    open: false,
    formatter: null,
    overlay: 'Override',
    trigger: 'focus',
    onOpenChange: next => { requests = [...requests, next]; }
  };
  const forcedOptions = $derived<SliderTooltipConfig>({
    open: false,
    forceRender: true,
    fresh: stage === 2,
    formatter: stage === 0 ? () => 0 : () => '',
    overlay: stage === 0 ? 'Override' : 'Updated'
  });
  const sliderStyle = { width: '300px', margin: '55px 64px' };

  /** Keeps the authored formatter and its overlay distinct while the thumb value stays fixed. */
  function sliderOptions(step: number): SliderTooltipConfig {
    const options: SliderTooltipConfig = {
      open: profile === 'active-range' ? undefined : true,
      formatter: value => `value ${value}`
    };
    switch (step) {
      case 1: return { ...options, overlay: 'Override' };
      case 2: return { ...options, overlay: { render: () => 'Produced' } };
      case 3: return { ...options, overlay: 'Override', formatter: () => 0 };
      case 4: return { ...options, overlay: 'Override', formatter: () => null };
      case 5: return { ...options, overlay: { render: () => null } };
      case 6: return { ...options, overlay: 'Override', formatter: null };
      case 7: return { ...options, overlay: false };
      default: return options;
    }
  }
</script>

{#snippet triggerButton()}
  <button type="button" id="popup-surface-trigger">Trigger</button>
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <button type="button" id="popup-surface-next" onclick={() => { stage += 1; }}>Advance</button>
  <output hidden id="popup-surface-stage">{stage}</output>
  <output hidden id="popup-surface-requests">{JSON.stringify(requests)}</output>
  <div style:margin="100px 120px">
    {#if profile === 'tooltip'}
      <Tooltip {...surface} title="Tooltip" color="#422653" children={triggerButton} />
    {:else if profile === 'popover'}
      <Popover {...surface} title="Popover" content="Details" children={triggerButton} />
    {:else if profile === 'popconfirm'}
      <Popconfirm {...surface} title="Confirm" children={triggerButton} />
    {:else if profile === 'slider'}
      <Slider defaultValue={35} tooltip={surface} style={sliderStyle} />
    {:else if profile === 'typography'}
      <TypographyText id="popup-surface-trigger" style={{ width: '100px' }}
        ellipsis={{ tooltip: { ...surface, title: 'Tooltip' } }}>
        Text that overflows the available width
      </TypographyText>
    {:else if profile === 'shared'}
      <TooltipUniqueProvider>
        <Tooltip {...surface} title="Shared" trigger="hover" children={triggerButton} />
      </TooltipUniqueProvider>
    {:else if profile === 'requests'}
      <Slider defaultValue={35} tooltip={requestOptions} style={sliderStyle} />
    {:else if profile === 'force-render'}
      <Slider defaultValue={35} tooltip={forcedOptions} style={sliderStyle} />
    {:else if profile === 'single'}
      <Slider defaultValue={35} tooltip={overlay} style={sliderStyle} />
    {:else}
      <Slider range defaultValue={[30, 70]} tooltip={overlay} style={sliderStyle} />
    {/if}
  </div>
</ConfigProvider>
