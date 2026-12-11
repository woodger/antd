<script lang="ts">
  import { untrack } from 'svelte';
  import { ConfigProvider, Slider } from '@woodger/antd';
  import type { SliderValueProfile } from '../slider/slider-value-driver';

  let { profile }: { profile: SliderValueProfile } = $props();
  let owner = $state<'local' | 'fixed' | 'accept' | 'empty'>('local');
  let owned = $state.raw<number | number[]>(untrack(() => profile.range
    ? [...profile.fixed] : profile.fixed));
  let revised = $state(false);
  let events = $state.raw<['change' | 'complete', number | number[]][]>([]);
  const defaults = $derived(revised ? profile.revised : profile.initial);
  const provided = $derived(owner === 'empty' ? null : owner === 'local' ? undefined : owned);
  const settings = $derived({
    min: 10,
    max: 100,
    step: 5,
    tooltip: false as const,
    name: 'choice',
    class: revised ? 'revised' : '',
    style: 'width:360px;margin:40px'
  });

  /** Stores the accepted value through the Svelte callback that follows the binding write. */
  function accept(next: number | number[]) {
    if (owner === 'accept') owned = next;
  }

  /** Records the original payload before another event can change the owner. */
  function record(kind: 'change' | 'complete', next: number | number[]) {
    const snapshot = Array.isArray(next) ? [...next] : next;
    events = [...events, [kind, snapshot]];
  }
</script>

<ConfigProvider theme={{ token: { motion: false } }}>
  <label>Slider value owner
    <select bind:value={owner}>
      <option value="local">Local</option>
      <option value="fixed">Decline</option>
      <option value="accept">Accept</option>
      {#if profile.range}<option value="empty">Empty</option>{/if}
    </select>
  </label>
  <button type="button" onclick={() => revised = true}>Revise slider props</button>
  <form id="slider-value-form">
    {#if profile.range && typeof defaults !== 'number'}
      <Slider {...settings} range defaultValue={[...defaults]}
        value={provided === null || Array.isArray(provided) ? provided : undefined}
        onChange={next => record('change', next)} onValueChange={accept}
        onChangeComplete={next => record('complete', next)} />
    {:else if typeof defaults === 'number'}
      <Slider {...settings} defaultValue={defaults}
        value={typeof provided === 'number' ? provided : undefined}
        onChange={next => record('change', next)} onValueChange={accept}
        onChangeComplete={next => record('complete', next)} />
    {/if}
    <button type="reset">Reset owned slider</button>
  </form>
  <output id="slider-value-events" hidden>{JSON.stringify(events)}</output>
</ConfigProvider>
