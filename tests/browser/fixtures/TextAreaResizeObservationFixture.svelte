<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, TextArea } from '@woodger/antd';
  import {
    resizeObservationCommands, resizeObservationRows, resizeObservationStyle,
    resizeObservationText, type ResizeObservationProfile
  } from '../input/textarea-resize-observation-driver';

  let { profile }: { profile: ResizeObservationProfile; } = $props();
  let autoSize = $state(untrack(() => profile === 'autosize'));
  let value = $state(resizeObservationText.short);
  let scaled = $state(false);
  let color = $state<string>();
  let width = $state<number>(resizeObservationStyle.width);
  let resizes = $state<[number, number][]>([]);
  const style = $derived({
    ...resizeObservationStyle, width, color, transform: scaled ? 'scale(1.5)' : undefined
  });
  const actions = {
    scale: () => { scaled = true; },
    paint: () => { color = '#153e62'; },
    widen: () => { width = 240; },
    unscale: () => { scaled = false; },
    grow: () => { value = resizeObservationText.long; },
    shrink: () => { value = resizeObservationText.short; },
    'toggle-autosize': () => { autoSize = !autoSize; }
  };

  /** Records geometry reported by the public callback. */
  function recordResize({ width, height }: { width: number; height: number; }) {
    resizes.push([width, height]);
  }
</script>

<div>
  {#each resizeObservationCommands as command (command)}
    <button type="button" data-resize-observation={command} onclick={actions[command]}>
      {command}
    </button>
  {/each}
</div>
<ConfigProvider theme={{ token: { motion: false } }}>
  <TextArea id="resize-observation-editor" bind:value {style}
    autoSize={autoSize ? resizeObservationRows : false} onResize={recordResize} />
</ConfigProvider>
<output id="resize-observation-events">{JSON.stringify(resizes)}</output>
