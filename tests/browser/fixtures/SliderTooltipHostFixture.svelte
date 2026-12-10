<script lang="ts">
  import { ConfigProvider, Slider, enUS } from '@woodger/antd';
  import type { SliderTooltipConfig } from '@woodger/antd';
  import { sliderTooltipHostProfiles } from '../slider/slider-tooltip-host-driver';

  const query = new URLSearchParams(location.search);
  const profile = sliderTooltipHostProfiles.find(sample => sample.id === query.get('sample'));
  if (!profile) throw new Error('Missing Slider tooltip host profile');

  const { mode, action, owner, removeHost, provider, controlled, dynamic, keyboard, atLimit } = profile;
  const theme = { token: { motion: false } };
  const initialSingle = atLimit ? 100 : 40;
  const initialRange = [30, 70];
  const marks = action === 'mark' ? { 60: 'Sixty' } : undefined;
  const step = action === 'drag' ? 5 : 1;
  let scalar = $state(initialSingle);
  let interval = $state.raw(initialRange);
  let moved = $state(false);
  const events = $state<unknown[][]>([]);

  /** Looks up the destination without replacing the getter or taking a Svelte dependency. */
  function lookup(anchor?: HTMLElement) {
    const document = anchor?.ownerDocument ?? globalThis.document;
    return document.querySelector<HTMLElement>('[data-slider-host-target]') ?? document.body;
  }

  /** Mounts the destination only from the registered owner callback. */
  function changeHost(phase: typeof owner) {
    if (phase !== owner) return;

    const fixture = document.getElementById('slider-tooltip-host-fixture');
    if (fixture?.hasAttribute('data-host-armed')) moved = true;
  }

  /** Records the attempted value independently of acceptance by the owner. */
  function change(value: number | number[] | null) {
    events.push(['change', value]);
    changeHost('change');
  }

  /** Applies owner changes that are triggered at completion instead of during input. */
  function complete(value: number | number[] | null) {
    events.push(['complete', value]);
    changeHost('complete');
  }

  const tooltip: SliderTooltipConfig = {
    open: mode === 'active' ? undefined : true,
    trigger: action === 'escape' || action === 'click' ? 'click' : 'hover',
    getPopupContainer: provider ? undefined : lookup,
    formatter: value => dynamic ? `Value ${value}` : fixed,
    onOpenChange: open => {
      events.push(['open', open]);
      if (!open) changeHost('visibility');
    },
    onMouseEnter: owner === 'hover' ? () => {
      events.push(['hover']);
      changeHost('hover');
    } : undefined
  };
</script>

{#snippet fixed()}
  Fixed content<input class="slider-host-draft" aria-label="Tooltip draft" value="Initial draft" />
{/snippet}

<section id="slider-tooltip-host-fixture"
  style:position="fixed"
  style:top="170px"
  style:left="100px"
  style:width="400px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={provider ? lookup : undefined}>
    {#if mode}
      <Slider range defaultValue={initialRange} value={controlled ? interval : undefined}
        {tooltip} {keyboard} {step} onChange={change} onChangeComplete={complete} />
    {:else}
      <Slider defaultValue={initialSingle} value={controlled ? scalar : undefined}
        {tooltip} {keyboard} {marks} {step} onChange={change} onChangeComplete={complete} />
    {/if}
    {#if !moved || !removeHost}
      <div id="slider-host-one" data-slider-host data-slider-host-target={!moved || undefined}></div>
    {/if}
    {#if moved || !owner}
      <div id="slider-host-two" data-slider-host data-slider-host-target={moved || undefined}></div>
    {/if}
  </ConfigProvider>
  <button id="set-slider-value" type="button" onclick={() => {
    scalar = 55;
    interval = [30, 85];
  }}>Apply value</button>
  <output id="slider-host-events">{JSON.stringify(events)}</output>
</section>
