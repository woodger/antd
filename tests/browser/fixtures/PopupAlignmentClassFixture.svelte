<script lang="ts">
  import { untrack } from 'svelte';
  import {
    AvatarGroup, ConfigProvider, Dropdown, Popconfirm, Popover, Slider, Tabs, Tooltip,
    TypographyParagraph, TooltipUniqueProvider, type TooltipAlignConfig
  } from '@woodger/antd';
  import {
    alignmentClassOffset, alignmentClassPlacements, describeAlignmentClass, getAlignmentClassProfile,
    type AlignmentClassProfile
  } from '../popup/popup-alignment-class-driver';

  let { profile }: { profile: AlignmentClassProfile } = $props();
  const sample = $derived(getAlignmentClassProfile(profile));
  let open = $state(false);
  let moved = $state(false);
  let resolution = $state(untrack(() => sample.late ? '' : 'first'));
  let portal = $state<HTMLDivElement>();

  const items = Array.from({ length: 8 }, (_, index) => ({
    key: String(index), label: 'Overflow tab ' + index
  }));
  const copy = 'A narrow text column needs an ellipsis when its content is too long. '.repeat(4);
  const avatars = [
    { key: 'a', label: 'Avatar A', text: 'A' },
    { key: 'b', label: 'Avatar B', text: 'B' }
  ];
  const resolvers = Object.fromEntries(['first', 'second', 'third'].map(name => [
    name, (align: TooltipAlignConfig) => describeAlignmentClass(align, name)
  ]));

  /** Locates the same consumer-owned portal on open and on further alignments. */
  function getPopupContainer(trigger: HTMLElement) {
    return portal ?? trigger.ownerDocument.body;
  }

  const options = $derived({
    open, placement: 'top' as const, forceRender: true, arrow: false, trigger: ['click'] as const,
    mouseEnterDelay: 0, mouseLeaveDelay: 0, unique: sample.shared,
    rootClassName: 'probe-align-panel',
    getPopupContainer: sample.shared ? undefined : getPopupContainer,
    getPopupClassNameFromAlign: resolvers[resolution],
    ...(sample.custom ? { builtinPlacements: alignmentClassPlacements, align: alignmentClassOffset } : {})
  });
</script>

{#snippet content()}
  <div class="probe-align-content">Alignment label</div>
{/snippet}

{#snippet trigger()}
  <button type="button">Alignment trigger</button>
{/snippet}

{#snippet owner()}
  {#if sample.family === 'dropdown'}
    <Dropdown {...options} transitionName="" popupRender={content} children={trigger} />
  {:else if sample.family === 'tabs'}
    <Tabs {items} classNames={{ popup: { root: 'probe-align-panel' } }} style="width:185px" more={{
      ...options, visible: open, transitionName: '', popupRender: content
    }} />
  {:else if sample.family === 'popover'}
    <Popover {...options} {content} children={trigger} />
  {:else if sample.family === 'popconfirm'}
    <Popconfirm {...options} title="Confirm" description={content} children={trigger} />
  {:else if sample.family === 'typography'}
    <TypographyParagraph id="probe-align-type" style="width:142px" ellipsis={{
      rows: 1, tooltip: { ...options, title: content }
    }}>{copy}</TypographyParagraph>
  {:else if sample.family === 'slider'}
    <Slider style="width:225px" defaultValue={17} tooltip={{ ...options, formatter: () => content }} />
  {:else if sample.family === 'avatar'}
    <AvatarGroup items={avatars} max={{ count: 1, popover: { ...options, content } }} />
  {:else}
    <Tooltip {...options} title={content} children={trigger} />
  {/if}
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <div class="probe-align-controls">
    <button id="probe-align-open" type="button" onclick={() => { open = true; }}>Open</button>
    <button id="probe-align-close" type="button" onclick={() => { open = false; }}>Close</button>
    <button id="probe-align-move" type="button" onclick={() => { moved = true; }}>Move</button>
    <button id="probe-align-replace" type="button" onclick={() => { resolution = 'second'; }}>Replace</button>
    <button id="probe-align-hidden" type="button" onclick={() => { resolution = 'third'; }}>Replace closed</button>
    <button id="probe-align-clear" type="button" onclick={() => { resolution = ''; }}>Clear</button>
  </div>
  <div id="probe-align-stage" style:top={moved ? '8px' : '260px'}>
    {#if sample.shared}
      <TooltipUniqueProvider>{@render owner()}</TooltipUniqueProvider>
    {:else}
      {@render owner()}
    {/if}
  </div>
  <div id="probe-align-portal" bind:this={portal}></div>
</ConfigProvider>

<style>
  .probe-align-controls {
    position: fixed;
    left: 500px;
    top: 0;
  }
  #probe-align-stage {
    position: absolute;
    left: 148px;
  }
  .probe-align-content {
    min-height: 72px;
  }
</style>
