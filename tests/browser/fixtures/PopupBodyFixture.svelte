<script lang="ts">
  import {
    ConfigProvider, Popconfirm, Popover, Slider, Tooltip, TypographyText, TooltipUniqueProvider,
    type SliderTooltipConfig, type TooltipProps
  } from '@woodger/antd';
  import type { PopupBodyProfile, PopupBodyServerState } from '../popup/popup-body-driver';

  type BodyOptions = Pick<TooltipProps, 'id' | 'rootClassName' | 'arrow' | 'popupStyle'
    | 'open' | 'trigger' | 'mouseEnterDelay' | 'mouseLeaveDelay' | 'onPopupClick' | 'onOpenChange'
    | 'popup' | 'fresh' | 'destroyOnHidden' | 'forceRender'> & { classNames: { container: string } };

  let { profile, onProduce, serverState }: {
    profile: PopupBodyProfile;
    onProduce?: () => void;
    serverState?: PopupBodyServerState;
  } = $props();
  let stage = $state(0);
  let events = $state.raw<string[]>([]);
  const cache = $derived(profile.endsWith('-cache'));
  const noTitle = $derived(profile.endsWith('-empty'));
  const shared = $derived(profile === 'shared');
  const title = $derived(noTitle ? '' : 'Built-in');
  const defaultNames = { container: 'default-container' };
  const sliderStyle = { width: '300px', margin: '50px 80px' };
  const options = $derived.by(makeOptions);
  const thumbTooltip = $derived<SliderTooltipConfig>(stage === 5
    ? { ...options, formatter: () => '' } : options);

  /** Keeps the owner and body events in native dispatch order. */
  function record(event: string) {
    events = [...events, event];
  }

  /** Exposes direct body states without changing the owner or trigger identity. */
  function makeOptions(): BodyOptions {
    const base: BodyOptions = {
      id: profile === 'pinned-range' ? undefined : 'popup-body-panel',
      rootClassName: 'popup-body-probe',
      classNames: defaultNames,
      arrow: false,
      popupStyle: { minWidth: 60, minHeight: 18 },
      open: shared || profile === 'active-range' ? undefined : true,
      trigger: shared ? 'hover' : 'click',
      mouseEnterDelay: 0,
      mouseLeaveDelay: 0,
      onPopupClick: () => record('popup'),
      onOpenChange: next => { if (noTitle) record(next ? 'open' : 'close'); }
    };
    if (serverState) {
      return {
        ...base, open: serverState === 'open', forceRender: serverState === 'forced',
        popup: { render: () => {
          onProduce?.();
          return 'DirectSSRToken';
        } }
      };
    }
    if (cache) {
      const label = ['Before', 'First', 'Second', 'Fresh', 'Removed', 'Forced'][stage];
      return {
        ...base, open: stage === 1, fresh: stage === 3, destroyOnHidden: stage >= 4,
        forceRender: stage === 5, popup: { render: () => {
          onProduce?.();
          return [draftEditor, label];
        } }
      };
    }
    if (noTitle) return { ...base, open: stage !== 0, popup: 'Replacement' };
    if (shared) return { ...base, popup: stage === 0 ? 'Shared first' : 'Shared next' };

    switch (stage) {
      case 1: return { ...base, popup: authored };
      case 2: return { ...base, popup: { render: () => ['Computed ', 0] } };
      case 3: return { ...base, popup: undefined };
      case 4: return { ...base, popup: false };
      case 5: return { ...base, popup: 0 };
      default: return base;
    }
  }
</script>

{#snippet triggerButton()}
  <button id="popup-body-trigger" type="button">Trigger</button>
{/snippet}
{#snippet authored()}
  <button data-direct-body type="button" onclick={() => record('body')}>Authored</button>
{/snippet}
{#snippet draftEditor()}
  <input data-popup-draft aria-label="Draft" defaultValue="Initial" />
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }}>
  <button id="popup-body-next" type="button" onclick={() => { stage += 1; }}>Change</button>
  <output id="popup-body-stage" hidden>{stage}</output>
  <output id="popup-body-log" hidden>{JSON.stringify(events)}</output>
  <div style:margin="100px 120px">
    {#if profile === 'popover' || profile === 'popover-cache' || profile === 'popover-empty'}
      <Popover {...options} {title} content={noTitle ? undefined : 'Details'}
        aria-label={noTitle ? undefined : 'Popover details'} children={triggerButton} />
    {:else if profile === 'popconfirm' || profile === 'popconfirm-empty'}
      <Popconfirm {...options} {title} okText="Confirm" cancelText="Cancel"
        onConfirm={() => record('confirm')} children={triggerButton} />
    {:else if profile === 'slider'}
      <Slider defaultValue={35} tooltip={thumbTooltip} style={sliderStyle} />
    {:else if profile === 'pinned-range' || profile === 'active-range'}
      <Slider range defaultValue={[30, 70]} tooltip={thumbTooltip} style={sliderStyle} />
    {:else if profile === 'typography'}
      <TypographyText id="popup-body-trigger" style={{ width: '100px' }}
        ellipsis={{ tooltip: { ...options, title } }}>Text that overflows the available width</TypographyText>
    {:else if shared}
      <TooltipUniqueProvider><Tooltip {...options} {title} children={triggerButton} /></TooltipUniqueProvider>
    {:else}
      <Tooltip {...options} {title} children={triggerButton} />
    {/if}
  </div>
</ConfigProvider>
