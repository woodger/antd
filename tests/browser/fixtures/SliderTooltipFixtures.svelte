<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, Slider, TooltipUniqueProvider, type SliderTooltipConfig
  } from '@woodger/antd';
  import reference from './ant-design-slider-tooltip-reference.json';

  interface Profile {
    id: string;
    range?: boolean;
    pinned?: boolean;
    closed?: boolean;
    shared?: boolean;
    separate?: boolean;
    noTitle?: boolean;
    alignPoint?: boolean;
    motion?: boolean;
    name?: string;
    delay?: number;
    providerDelay?: number;
    focusDelay?: number;
    blurDelay?: number;
    reply?: boolean;
    interrupt?: 'close' | 'unmount';
    trigger?: SliderTooltipConfig['trigger'];
    showAction?: SliderTooltipConfig['showAction'];
    hideAction?: SliderTooltipConfig['hideAction'];
  }

  let { initialCase = 'single-default' }: { initialCase?: string } = $props();
  const profiles = reference.cases.map(({ profile }) => profile) as Profile[];
  let selected = $state(untrack(() => initialCase));
  const profile = $derived(profiles.find(item => item.id === selected) ?? profiles[0]);
  let override = $state<boolean>();
  let disabled = $state(false);
  let mounted = $state(true);
  let interrupted = false;
  let events = $state<Array<[string, string | boolean]>>([]);
  const open = $derived(override ?? (profile.pinned ? true : profile.closed ? false : undefined));
  const providerDelay = $derived(profile.shared ? 0 : profile.providerDelay);
  const provider = $derived(providerDelay === undefined ? undefined : {
    mouseEnterDelay: providerDelay, mouseLeaveDelay: providerDelay
  });
  const tooltip = $derived<SliderTooltipConfig>({
    open, disabled, arrow: false, alignPoint: profile.alignPoint,
    unique: profile.separate ? false : undefined,
    trigger: profile.trigger, showAction: profile.showAction, hideAction: profile.hideAction,
    mouseEnterDelay: profile.delay, mouseLeaveDelay: profile.delay,
    focusDelay: profile.focusDelay, blurDelay: profile.blurDelay,
    formatter: profile.noTitle ? null : undefined,
    motion: profile.name === undefined ? undefined : { motionName: profile.name },
    onOpenChange: request,
    afterOpenChange: next => events.push(['after', next])
  });

  function choose(event: Event & { currentTarget: HTMLSelectElement }) {
    if (selected === event.currentTarget.value) {
      return;
    }
    selected = event.currentTarget.value;
    override = undefined;
    disabled = false;
    mounted = true;
    interrupted = false;
    events = [];
  }

  function request(next: boolean) {
    events.push(['request', next]);
    if (profile.reply) override = next;
  }

  function recordAnimation(event: AnimationEvent) {
    const popup = event.target;
    if (!(popup instanceof HTMLElement) || !popup.matches('.ant-slider-tooltip')) {
      return;
    }
    const custom = event.animationName.startsWith('zone');
    const leaving = event.animationName === 'zoneExit' || event.animationName.endsWith('-out');
    events.push([custom ? 'custom' : 'default', leaving ? 'leave' : 'enter']);

    if (!leaving && profile.interrupt && !interrupted) {
      interrupted = true;
      if (profile.interrupt === 'unmount') mounted = false;
      else override = false;
    }
  }
</script>

<style>
  .stage {
    position: absolute;
    left: 170px;
    top: 250px;
    width: 350px;
  }

  .outside {
    position: absolute;
    left: 15px;
    top: 480px;
  }

  :global(.slider-probe-appear-active), :global(.slider-probe-enter-active) {
    animation: zoneEnter 120ms both;
  }

  :global(.slider-probe-leave-active) {
    animation: zoneExit 120ms both;
  }

  @keyframes -global-zoneEnter {
    from { opacity: .2; }
    to { opacity: 1; }
  }

  @keyframes -global-zoneExit {
    from { opacity: 1; }
    to { opacity: .2; }
  }
</style>

<svelte:document onanimationstart={recordAnimation} />

{#snippet slider()}
  {#if profile.range}
    <Slider range defaultValue={[25, 75]} ariaLabelForHandle={['Start', 'End']} {tooltip}/>
  {:else}
    <Slider defaultValue={25} ariaLabelForHandle="Value" {tooltip}/>
  {/if}
{/snippet}

<section id="slider-tooltip-fixture">
  <label>Slider tooltip scenario
    <select value={selected} onchange={choose}>
      {#each profiles as item (item.id)}<option value={item.id}>{item.id}</option>{/each}
    </select>
  </label>
  <button type="button" onclick={() => { override = true; }}>open</button>
  <button type="button" onclick={() => { override = false; }}>close</button>
  <button type="button" onclick={() => { disabled = true; }}>disable</button>
  <button type="button" onclick={() => { disabled = false; }}>enable</button>
  <button type="button" onclick={() => { mounted = false; }}>unmount</button>
  <button type="button" class="outside">Outside</button>
  <output hidden data-testid="slider-tooltip-events">{JSON.stringify(events)}</output>

  <div class="stage">
    {#if mounted}
      {#key selected}
        <ConfigProvider theme={{ token: { motion: Boolean(profile.motion) } }} tooltip={provider}>
          {#if profile.shared}
            <TooltipUniqueProvider>{@render slider()}</TooltipUniqueProvider>
          {:else}
            {@render slider()}
          {/if}
        </ConfigProvider>
      {/key}
    {/if}
  </div>
</section>
