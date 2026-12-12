<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Dropdown, type DropdownOpenChangeInfo, type TooltipAlignConfig }
    from '@woodger/antd';
  import {
    getDropdownAnchorOptions, type DropdownAnchorProfile
  } from '../dropdown/dropdown-anchor-options-driver';

  let { profile, unmountDuringAlignment = false }: {
    profile: DropdownAnchorProfile;
    unmountDuringAlignment?: boolean;
  } = $props();
  const options = $derived(getDropdownAnchorOptions(profile));
  const top = $derived(profile === 'flipped-element' ? 12 : 100);
  const theme = { token: { motion: false } };
  let mounted = $state(true);
  let width = $state(240);
  let calls = $state(0);
  let alignment = $state('');
  let events = $state<Array<[boolean, DropdownOpenChangeInfo['source']]>>([]);

  /** Records the aligned surface and optionally removes it during a subsequent layout update. */
  function onPopupAlign(popup: HTMLElement, align: TooltipAlignConfig) {
    calls += 1;
    alignment = JSON.stringify({ panel: popup.classList.contains('dropdown-anchor-probe'),
      points: align.points, offset: align.offset });

    if (unmountDuringAlignment && width === 300) {
      flushSync(() => { mounted = false; });
    }
  }
</script>

<style>
  #dropdown-anchor-grow, #dropdown-anchor-away {
    position: absolute;
    left: 12px;
  }
  #dropdown-anchor-grow {
    top: 350px;
  }
  #dropdown-anchor-away {
    top: 420px;
  }
  #dropdown-anchor-button {
    position: absolute;
    left: 90px;
    height: 38px;
    border: 0;
  }
  .probe-content {
    width: 62px;
    height: 30px;
    background: white;
  }
</style>

<ConfigProvider {theme}>
  <button id="dropdown-anchor-grow" type="button" onclick={() => { width = 300; }}>
    Grow trigger
  </button>
  <button id="dropdown-anchor-away" type="button">Away</button>
  {#if mounted}
    <Dropdown {...options} {onPopupAlign} onOpenChange={(open, info) => {
      events.push([open, info.source]);
    }}>
      {#snippet popupRender()}<div class="probe-content">Panel</div>{/snippet}
      <button id="dropdown-anchor-button" type="button" style:width={`${width}px`}
        style:top={`${top}px`}>Open</button>
    </Dropdown>
  {/if}
  <output id="dropdown-anchor-align" hidden>{alignment}</output>
  <output id="dropdown-anchor-events" hidden>{JSON.stringify(events)}</output>
  <output id="dropdown-anchor-calls" hidden>{calls}</output>
</ConfigProvider>
