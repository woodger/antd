<script lang="ts">
  import { untrack } from 'svelte';
  import {
    AvatarGroup, ConfigProvider, Dropdown, FloatButton, Form, FormItem, Menu, Popconfirm, Popover,
    Rate, Segmented, Slider, Table, Tabs, Tooltip, TypographyParagraph, TooltipUniqueProvider
  } from '@woodger/antd';
  import { getPopupStretchProfile, type PopupStretchProfile } from '../popup/popup-stretch-driver';

  let { profile, initialOpen = false }: { profile: PopupStretchProfile; initialOpen?: boolean; } = $props();
  const sample = $derived(getPopupStretchProfile(profile));
  let open = $state(untrack(() => initialOpen));
  let stretch = $state<string | undefined>(
    untrack(() => sample.late ? undefined : 'width height minWidth minHeight')
  );
  let size = $state({ width: 144.25, height: 66.5 });
  let preset = $state<'override' | 'percent' | 'clear' | 'contentBox'>();
  let rescaled = $state(false);
  let portal = $state<HTMLDivElement>();
  const authored = {
    override: {
      width: 122,
      height: 74,
      minWidth: 96,
      minHeight: 0,
      maxWidth: 480
    },
    percent: {
      width: '50%',
      height: '25%',
      minWidth: 96,
      minHeight: 0,
      maxWidth: 480
    },
    clear: {
      width: null,
      height: null,
      minWidth: '',
      minHeight: null
    },
    contentBox: {
      boxSizing: 'content-box',
      padding: 12
    }
  };
  const items = Array.from({ length: 8 }, (_, index) => ({
    key: String(index), label: 'Overflow tab ' + index
  }));
  const copy = 'A narrow text column needs an ellipsis when its content is too long. '.repeat(4);
  const avatars = [
    { key: 'a', label: 'Avatar A', text: 'A' },
    { key: 'b', label: 'Avatar B', text: 'B' }
  ];
  const customPortal = $derived(Boolean(sample.transform || sample.kind === 'relative'));
  const avatarSize = $derived(size.width === 144.25 ? 32 : size.width === 98.25 ? 24 : 160);

  /** Provides the containing block used by the original popup when a case owns one. */
  function getPopupContainer(trigger: HTMLElement) {
    return portal ?? trigger.ownerDocument.body;
  }

  /** Accepts the owner's public request, including the context-menu case. */
  function requestOpen(next: boolean) {
    open = next;
  }

  const options = $derived({
    open, stretch, forceRender: true, unique: sample.shared, arrow: false,
    rootClassName: 'probe-stretch-popup', placement: 'bottomLeft' as const,
    trigger: sample.point ? ['contextMenu'] as const : ['click'] as const,
    alignPoint: sample.point, hideAction: [], onOpenChange: requestOpen,
    getPopupContainer: customPortal ? getPopupContainer : undefined,
    styles: preset ? { root: authored[preset] } : undefined,
    motion: sample.motion ? { motionName: 'probe-stretch-motion' } : undefined
  });
</script>

{#snippet content()}
  <div class="probe-stretch-content">Popup content</div>
{/snippet}

{#snippet trigger()}
  <button id="probe-stretch-trigger" type="button" style:width={size.width + 'px'}
    style:height={size.height + 'px'}>Popup trigger</button>
{/snippet}

{#snippet owner()}
  {@const tooltip = { ...options, title: content }}
  {#if sample.family === 'dropdown'}
    <Dropdown {...options} transitionName="" popupRender={content} children={trigger} />
  {:else if sample.family === 'tabs'}
    <Tabs {items} classNames={{ popup: { root: 'probe-stretch-popup' } }} style="width:185px" more={{
      ...options, visible: open, transitionName: '', popupRender: content
    }} />
  {:else if sample.family === 'popover'}
    <Popover {...options} {content} children={trigger} />
  {:else if sample.family === 'popconfirm'}
    <Popconfirm {...options} title="Confirm" description={content} children={trigger} />
  {:else if sample.family === 'typography'}
    <TypographyParagraph id="probe-stretch-trigger"
      style={{ width: size.width, height: size.height, lineHeight: '22px' }}
      ellipsis={{ rows: 1, tooltip: { ...options, title: content } }}>{copy}</TypographyParagraph>
  {:else if sample.family === 'avatar'}
    <AvatarGroup items={avatars} size={avatarSize}
      max={{ count: 1, popover: { ...options, title: null, content } }} />
  {:else if sample.range}
    <Slider range style="width:260px" defaultValue={[20, 72]} tooltip={{ ...options, formatter: () => content }} />
  {:else if sample.family === 'slider'}
    <Slider style="width:260px" defaultValue={18} tooltip={{ ...options, formatter: () => content }} />
  {:else if sample.family === 'form'}
    <Form><FormItem label="Field" {tooltip}><input /></FormItem></Form>
  {:else if sample.family === 'segmented'}
    <Segmented options={[{ value: 'one', label: 'Option', tooltip }]} />
  {:else if sample.family === 'rate'}
    <Rate count={1} style={`font-size:${size.width / 4}px`} tooltips={[tooltip]} />
  {:else if sample.family === 'float'}
    <FloatButton {tooltip} />
  {:else if sample.family === 'menu'}
    <Menu mode="inline" inlineCollapsed items={[{ key: 'one', label: 'Option' }]} {tooltip} />
  {:else if sample.family === 'table'}
    <Table mode="server" dataSource={[{ key: 'row', name: 'Row' }]} pagination={false} columns={[{
      key: 'name', dataIndex: 'name', title: 'Name', sorter: true,
      showSorterTooltip: { ...tooltip, target: 'sorter-icon' }
    }]} />
  {:else}
    <Tooltip {...options} title={content} children={trigger} />
  {/if}
{/snippet}

<ConfigProvider theme={{ token: { motion: sample.motion } }}>
  <div id="probe-stretch-controls">
    <button id="probe-stretch-open" type="button" onclick={() => { open = true; }}>Open</button>
    <button id="probe-stretch-close" type="button" onclick={() => { open = false; }}>Close</button>
    <button id="probe-stretch-small" type="button"
      onclick={() => { size = { width: 98.25, height: 54.75 }; }}>Small</button>
    <button id="probe-stretch-wide" type="button"
      onclick={() => { size = { width: 386, height: 170 }; }}>Wide</button>
    <button id="probe-stretch-roomy" type="button"
      onclick={() => { size = { width: 269.5, height: 145 }; }}>Roomy</button>
    <button id="probe-stretch-minimum" type="button"
      onclick={() => { stretch = 'minWidth minHeight'; }}>Minimum</button>
    <button id="probe-stretch-exact" type="button"
      onclick={() => { stretch = 'width height'; }}>Exact</button>
    <button id="probe-stretch-width-min" type="button"
      onclick={() => { stretch = 'width minHeight'; }}>Exact width and minimum height</button>
    <button id="probe-stretch-height-min" type="button"
      onclick={() => { stretch = 'minWidth height'; }}>Minimum width and exact height</button>
    <button id="probe-stretch-remove" type="button" onclick={() => { stretch = undefined; }}>Remove</button>
    <button id="probe-stretch-override" type="button" onclick={() => { preset = 'override'; }}>Override</button>
    <button id="probe-stretch-percent" type="button" onclick={() => { preset = 'percent'; }}>Percent</button>
    <button id="probe-stretch-clear-styles" type="button" onclick={() => { preset = 'clear'; }}>Clear CSS</button>
    <button id="probe-stretch-default-styles" type="button"
      onclick={() => { preset = undefined; }}>Default CSS</button>
    <button id="probe-stretch-content-box" type="button"
      onclick={() => { preset = 'contentBox'; }}>Content box</button>
    <button id="probe-stretch-rescale" type="button" onclick={() => { rescaled = true; }}>Rescale</button>
  </div>
  <div id="probe-stretch-stage">
    {#if sample.shared}
      <TooltipUniqueProvider>{@render owner()}</TooltipUniqueProvider>
    {:else}
      {@render owner()}
    {/if}
  </div>
  <div id="probe-stretch-portal" bind:this={portal}
    style:transform={rescaled ? 'scale(1.12, 0.9)' : sample.transform}
    style:zoom={sample.zoom?.toString()}></div>
</ConfigProvider>

<style>
  #probe-stretch-stage {
    position: absolute;
    left: 285px;
    top: 158px;
  }
  #probe-stretch-portal {
    position: absolute;
    left: 100px;
    top: 100px;
    width: 522px;
    height: 465px;
    transform-origin: 0 0;
    pointer-events: none;
  }
  button#probe-stretch-trigger {
    box-sizing: border-box;
  }
  .probe-stretch-content {
    width: 88px;
    height: 34px;
  }
</style>
