<script lang="ts">
  import {
    Image, type ImageProgressRailProps, type ImageProgressRenderer, type ImageProps
  } from '@woodger/antd';
  import type { Snippet } from 'svelte';
  import {
    imageProgressModes, imageProgressPercents, imageProgressSource, imageProgressStyles,
    type ImageProgressMode
  } from '../image/image-progress-render-driver';

  let mode = $state<ImageProgressMode>('rounded');
  let loaded = $state(false);
  let trace = $state<HTMLOutputElement>();
  const calls: unknown[][] = [];
  const renderer: ImageProgressRenderer = {
    render: (rail, value, props) => renderProgress(rail, value, props)
  };
  let placeholder = $derived<ImageProps['placeholder']>({
    progress: mode === 'resumed' ? false : { percent: imageProgressPercents[mode], render: renderer }
  });

  function renderProgress(
    rail: Snippet | null,
    percent: number,
    props: Readonly<ImageProgressRailProps> | null
  ) {
    const railClass = props?.class ?? null;
    calls.push(['render', percent, railClass]);
    if (mode === 'hidden') {
      return null;
    }

    const clone = rail && percent === 100 ? { rail: {
      class: [railClass, 'test-progress-clone'],
      'data-progress-clone': '',
      style: {
        height: 11,
        '--progress-percent': '44%'
      },
      children: 'Copy'
    } } : null;
    return [rail, [clone, editor], `Rendered progress ${percent}%`, 0];
  }

  function recordLoad() {
    calls.push(['load']);
    loaded = true;
  }

  function publishTrace() {
    if (trace) {
      trace.textContent = JSON.stringify(calls.splice(0));
    }
  }
</script>

{#snippet editor()}<input
  data-progress-editor aria-label="Progress draft" defaultValue="Draft"
/>{/snippet}

<section id="computed-image-progress" data-mode={mode} data-loaded={loaded}>
  <select aria-label="Image loading stage" bind:value={mode}>
    {#each imageProgressModes as stage (stage)}
      <option value={stage}>{stage}</option>
    {/each}
  </select>
  <button type="button" onclick={publishTrace}>Read progress render trace</button>
  <output bind:this={trace} data-progress-trace hidden></output>
  <Image src={imageProgressSource} alt="Prepared image" width={200} height={100}
    prefixCls={mode === 'clamped' ? 'picture' : undefined}
    {placeholder} styles={imageProgressStyles} onLoad={recordLoad} />
</section>
