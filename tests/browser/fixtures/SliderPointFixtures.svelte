<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, Slider, TooltipUniqueProvider, type SliderTooltipConfig, type TooltipConfig
  } from '@woodger/antd';
  import reference from './ant-design-slider-point-reference.json';

  let { initialCase = 'single-hover' }: { initialCase?: string } = $props();
  let selected = $state(untrack(() => initialCase));
  let pointOverride = $state<boolean>();
  let openOverride = $state<boolean>();
  let events = $state<Array<['change' | 'complete', number | number[]]>>([]);
  const sample = $derived(reference.observations.find(({ id }) => id === selected)
    ?? reference.observations[0]);
  const point = $derived(pointOverride ?? sample.point ?? true);
  const pinned = $derived(openOverride ?? sample.locked ?? false);
  const tooltip = $derived<SliderTooltipConfig>({
    alignPoint: point, open: pinned ? true : undefined, arrow: false,
    placement: 'top', autoAdjustOverflow: false
  });
  const provider = $derived.by<TooltipConfig | undefined>(() => {
    if (sample.shared) {
      return { mouseEnterDelay: 0, mouseLeaveDelay: 0 };
    }
    if (sample.trigger === 'focus') {
      return { trigger: 'focus' };
    }
    if (sample.id === 'single-reactive') {
      return {
        classNames: ({ props }) => ({
          root: props.alignPoint ? 'slider-point-enabled' : 'slider-point-disabled'
        })
      };
    }
  });

  function choose(event: Event & { currentTarget: HTMLSelectElement }) {
    selected = event.currentTarget.value;
    events = [];
    pointOverride = undefined;
    openOverride = undefined;
  }

  function record(kind: 'change' | 'complete', value: number | number[]) {
    events.push([kind, value]);
  }
</script>

<style>
  .slider-point-stage {
    margin: 132px 0 0 128px;
    width: 360px;
  }
</style>

{#snippet slider()}
  {#if sample.mode === 'single'}
    <Slider ariaLabelForHandle="Scalar point" defaultValue={25} step={5} style="margin:0"
      {tooltip} onChange={value => record('change', value)}
      onChangeComplete={value => record('complete', value)} />
  {:else}
    <Slider range ariaLabelForHandle={['Start point', 'End point']}
      defaultValue={[25, 75]} step={5} style="margin:0"
      {tooltip} onChange={values => record('change', values)}
      onChangeComplete={values => record('complete', values)} />
  {/if}
{/snippet}

<section id="slider-point-fixture">
  <label>Slider point scenario
    <select value={selected} onchange={choose}>
      {#each reference.observations as { id } (id)}
        <option value={id}>{id}</option>
      {/each}
    </select>
  </label>
  <button type="button" onclick={() => { pointOverride = !point; }}>Toggle Slider point</button>
  <button type="button" onclick={() => { openOverride = !pinned; }}>Toggle pinned tooltips</button>
  <output data-testid="slider-point-events" hidden>{JSON.stringify(events)}</output>
  {#key selected}
    <ConfigProvider theme={{ token: { motion: false } }} tooltip={provider}>
      <div class="slider-point-stage">
        {#if sample.shared}
          <TooltipUniqueProvider>{@render slider()}</TooltipUniqueProvider>
        {:else}
          {@render slider()}
        {/if}
      </div>
    </ConfigProvider>
  {/key}
</section>
