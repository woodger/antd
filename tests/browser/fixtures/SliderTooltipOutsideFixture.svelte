<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Slider, type SliderTooltipConfig } from '@woodger/antd';
  import type { SliderTooltipOutsideProfile } from '../slider/slider-tooltip-outside-driver';

  let { profile }: { profile: SliderTooltipOutsideProfile; } = $props();
  let open = $state(untrack(() => profile.open ?? true));
  let requests = $state<boolean[]>([]);
  const theme = { token: { motion: false } };
  const provider = $derived(profile.provider || profile.shared
    ? { trigger: profile.provider, unique: profile.shared } : undefined);
  const tooltip = $derived<SliderTooltipConfig>({
    open, arrow: false, trigger: profile.trigger,
    ...(profile.action ? { action: profile.action } : {}),
    showAction: profile.showAction, hideAction: profile.hideAction,
    mask: profile.mask, maskClosable: !profile.mask,
    onOpenChange: request
  });

  function request(next: boolean) {
    requests.push(next);
    if (profile.accept) open = next;
  }
</script>

<ConfigProvider {theme} tooltip={provider}>
  <button type="button" id="slider-outside-before">Before</button>
  <div id="slider-outside-owner" style:width="300px" style:margin="80px">
    {#if profile.range}
      <Slider range defaultValue={[30, 65]} ariaLabelForHandle={['Amount', 'End']} {tooltip} />
    {:else}
      <Slider defaultValue={30} ariaLabelForHandle="Amount" {tooltip} />
    {/if}
  </div>
  {#if profile.otherRange}
    <div id="slider-outside-other" style:width="300px" style:margin="80px">
      <Slider range defaultValue={[20, 70]} ariaLabelForHandle={['Other start', 'Other end']}
        tooltip={false} />
    </div>
  {/if}
  <button type="button" id="slider-outside-button" onmousedown={event => event.preventDefault()}>
    Outside
  </button>
  <output id="slider-outside-events">{JSON.stringify(requests)}</output>
</ConfigProvider>
