<script lang="ts">
  import {
    ConfigProvider, Popover, Slider, Tooltip, TypographyParagraph, TooltipUniqueProvider
  } from '@woodger/antd';
  import type reference from '../../reference/ant-design-tooltip-popup-click.json';

  let { profile }: { profile: (typeof reference.cases)[number]['profile']; } = $props();
  let owner = $state('first');
  let events = $state<Array<(string | number | boolean)[]>>([]);
  let portal = $state<HTMLDivElement>();
  const theme = { token: { motion: false } };
  const longText = 'This paragraph must wrap onto several lines before its hint is shown. '.repeat(4);
  const actions = ['normal', 'prevent', 'stop'];
  const sliderValues: [number, number] = [25, 75];
  const options = $derived.by(() => {
    const listenerOwner = owner;
    return {
      open: true,
      trigger: [] as const,
      arrow: false,
      rootClassName: 'delegation-probe-popup',
      mouseEnterDelay: 0,
      mouseLeaveDelay: 0,
      onPopupClick: (event: MouseEvent) => recordPopupClick(event, listenerOwner),
      getPopupContainer: profile.portal
        ? (trigger: HTMLElement) => portal ?? trigger.ownerDocument.body : undefined,
      unique: profile.separate ? false : profile.kind === 'popover' && profile.shared
        ? true : undefined
    };
  });

  /** Keeps the slider grip focused and avoids starting a drag from the popup. */
  function stopFocus(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
  }

  /** Records the effect of each child handler before the event can reach the popup. */
  function recordContentClick(event: MouseEvent, action: string, value: string | number) {
    if (action === 'prevent') event.preventDefault();
    if (action === 'stop') event.stopPropagation();
    events.push(['content', owner, action, value, event.defaultPrevented]);
  }

  /** Records the surface that owns the current native click. */
  function recordPopupClick(event: MouseEvent, listenerOwner: string) {
    const target = event.target;
    const surface = event.currentTarget;
    const label = target instanceof Node ? target.textContent ?? '' : '';
    const onSurface = surface instanceof Element && surface.classList.contains('delegation-probe-popup');
    events.push(['popup', listenerOwner, label, event.defaultPrevented, onSurface, event.button]);
  }
</script>

{#snippet content(value: string | number)}
  <div>
    {#each actions as action (action)}
      <button type="button" onmousedown={stopFocus}
        onclick={event => recordContentClick(event, action, value)}>{action} {value}</button>
    {/each}
  </div>
{/snippet}
{#snippet textContent()}{@render content('text')}{/snippet}
{#snippet firstThumb()}{@render content(25)}{/snippet}
{#snippet secondThumb()}{@render content(75)}{/snippet}

{#snippet control()}
  {#if profile.kind === 'slider'}
    {@const tooltip = {
      ...options,
      open: profile.slider === 'active-range' ? undefined : true,
      formatter: (value: number) => value === 25 ? firstThumb : secondThumb
    }}
    {#if profile.slider === 'single'}
      <Slider defaultValue={25} style={{ width: 460 }} {tooltip} />
    {:else}
      <Slider range defaultValue={sliderValues} style={{ width: 460 }} {tooltip} />
    {/if}
  {:else if profile.kind === 'typography'}
    <TypographyParagraph children={longText} style={{ width: 220 }}
      ellipsis={{ rows: 1, onEllipsis() {}, tooltip: { ...options, title: textContent } }} />
  {:else if profile.kind === 'popover'}
    <Popover {...options} content={textContent}>
      <button type="button">Delegated trigger</button>
    </Popover>
  {:else}
    <Tooltip {...options} title={textContent}><button type="button">Delegated trigger</button></Tooltip>
  {/if}
{/snippet}

<button id="probe-replace" type="button" onclick={() => { owner = 'updated'; }}>Replace popup listener</button>
<output id="probe-events" hidden>{JSON.stringify(events)}</output>
<div style="margin:180px 150px 100px">
  <ConfigProvider {theme}>
    {#if profile.shared}<TooltipUniqueProvider>{@render control()}</TooltipUniqueProvider>
    {:else}{@render control()}{/if}
  </ConfigProvider>
</div>
<div id="probe-portal" bind:this={portal}></div>
