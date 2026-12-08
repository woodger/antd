<script lang="ts">
  import { ConfigProvider, Rate } from '@woodger/antd';
  import {
    rateTooltipHost, rateTooltipOptions, type RateTooltipEvent, type RateTooltipProfile
  } from '../rate/rate-tooltip-anchor-driver';

  let { profile, nativeDefaults = false, styled = false }: {
    profile: RateTooltipProfile;
    nativeDefaults?: boolean;
    styled?: boolean;
  } = $props();
  const theme = { token: { motion: false, marginXS: 11 } };
  let phase = $state(0);
  let events = $state<RateTooltipEvent[]>([]);
  const tooltip = $derived(nativeDefaults ? undefined : { mouseEnterDelay: 0, mouseLeaveDelay: 0 });
  const tooltips = $derived.by(() => {
    if (styled) {
      return [{ title: 'Styled first', class: 'authored-trigger', style: '--probe-trigger:red' }];
    }
    if (nativeDefaults) {
      return ['First', 'Second', 'Third'];
    }
    return rateTooltipOptions(profile, phase, emit, rateTooltipHost);
  });

  /** Stores both the rating requests and the tooltip callbacks in their original order. */
  function emit(event: RateTooltipEvent) {
    events.push(event);
  }
</script>

<ConfigProvider {theme} {tooltip}>
  <button id="rate-tooltip-next" type="button" onclick={() => { phase += 1; }}>Update</button>
  <button id="rate-tooltip-outside" type="button">Outside rating</button>
  <div style="margin:90px">
    <Rate id="rate-anchor" count={3} defaultValue={1} {tooltips}
      onChange={value => emit(['change', value])} />
  </div>
  <div id="rate-tooltip-portal"></div>
  <output id="rate-tooltip-events" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>
