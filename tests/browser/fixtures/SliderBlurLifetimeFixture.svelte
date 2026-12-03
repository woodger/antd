<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Slider } from '@woodger/antd';
  import type { SliderTooltipConfig } from '@woodger/antd';
  import type { SliderBlurProfile } from '../slider/slider-blur-lifetime-driver';

  let { profile }: { profile: SliderBlurProfile; } = $props();
  let revision = $state(0);
  let mounted = $state(true);

  const tooltip = $derived.by<SliderTooltipConfig>(() => {
    const version = revision;
    return {
      open: true,
      trigger: [],
      hideAction: version === 0 ? ['focus'] : [],
      blurDelay: version === 0 ? profile.delay : 0,
      onOpenChange: next => record(['request', version, next])
    };
  });

  /** Keeps the trace available after the focused Slider is removed. */
  function record(detail: (string | number | boolean)[]) {
    document.dispatchEvent(new CustomEvent('slider-blur-entry', { detail }));
  }

  /** Replaces the action, delay, and callback while the same blur is still being handled. */
  function updateTooltip(event: FocusEvent) {
    if (profile.action === 'remove') {
      return;
    }

    record(['blur', revision, Boolean(event.relatedTarget)]);
    flushSync(() => { revision = 1; });
  }

  /** Reproduces synchronous removal from the value change initiated by a key. */
  function removeOnChange(next: number) {
    if (profile.action !== 'remove') {
      return;
    }

    record(['change', revision, next]);
    flushSync(() => { mounted = false; });
  }
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <main data-slider-blur-fixture>
    <button id="slider-blur-outside" type="button">Next focus target</button>
    <button type="button" onclick={() => { flushSync(() => { revision = 1; }); }}>
      Replace blur settings
    </button>
    {#if mounted}
      {#if profile.range}
        <Slider range defaultValue={[25, 75]} ariaLabelForHandle={['Blur handle', 'Second handle']}
          {tooltip} onBlur={updateTooltip} />
      {:else}
        <Slider defaultValue={25} ariaLabelForHandle="Blur handle" {tooltip}
          onBlur={updateTooltip} onChange={removeOnChange} />
      {/if}
    {/if}
  </main>
</ConfigProvider>
