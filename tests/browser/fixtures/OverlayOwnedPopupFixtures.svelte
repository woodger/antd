<script lang="ts">
  import { ConfigProvider, Popconfirm, Popover, Select, Tooltip } from '@woodger/antd';
  import {
    overlayOwnedPopupCases, overlayOwnedPopupShadowHostId, overlayOwnedPopupTouchCases,
    type OverlayOwnedPopupCase
  } from './overlay-owned-popup-cases';

  const selected = new URLSearchParams(location.search).get('sample');
  const cases = [...overlayOwnedPopupCases, ...overlayOwnedPopupTouchCases];
  const profile: OverlayOwnedPopupCase = cases.find(item => item.id === selected)
    ?? overlayOwnedPopupCases[0];
  const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];
  let open = $state(false);
  let childOpen = $state(false);
  let value = $state<string | undefined>('a');
  let requests = $state<boolean[]>([]);
  const opensChild = Boolean(profile.shared && profile.action === 'click');
  const triggerActions = [profile.action];
  const overlay = $derived({
    open,
    trigger: triggerActions,
    placement: 'bottom' as const,
    destroyOnHidden: true,
    showAction: profile.showAction,
    hideAction: profile.hideAction,
    mouseEnterDelay: profile.enterDelay ?? 0,
    mouseLeaveDelay: profile.leaveDelay,
    classNames: { root: 'owned-overlay-panel' },
    getPopupContainer,
    onOpenChange: requestOpen
  });

  /** Records each request before the owner applies or declines it. */
  function requestOpen(next: boolean) {
    requests.push(next);
    if (next || !profile.rejectClose) {
      open = next;
    }
  }

  /** Opens the child through its editor and retains its list through the selection frame. */
  function keepChildOpen(next: boolean) {
    if (next) {
      childOpen = true;
    }
  }

  /** Puts the two surfaces in separate subtrees of the same document or shadow root. */
  function getPopupContainer(trigger: HTMLElement) {
    const document = trigger.ownerDocument;
    const shadow = document.getElementById(overlayOwnedPopupShadowHostId)?.shadowRoot;
    return shadow?.querySelector<HTMLElement>('[data-owned-overlay-portal]') ?? document.body;
  }
</script>

{#snippet content()}
  <div style="width:190px">
    <button type="button" id="owned-overlay-inset">Overlay inset</button>
    <div>
      <Select aria-label="Portaled choice" open={opensChild ? childOpen : true} virtual={false}
        {value} style="width:150px" {options} {getPopupContainer}
        onOpenChange={opensChild ? keepChildOpen : undefined} onChange={next => value = next} />
    </div>
  </div>
{/snippet}

{#snippet trigger()}
  <button type="button" id="owned-overlay-trigger">Open overlay</button>
{/snippet}

<div id="overlay-owned-popup-fixture">
  <ConfigProvider theme={{ token: { motion: false } }}
    tooltip={profile.shared ? { unique: true } : undefined}>
    <button type="button" id="owned-overlay-open" onclick={() => open = true}>Open by owner</button>
    <button type="button" id="owned-overlay-outside">Outside overlay</button>
    <div style="margin-block:160px">
      {#if profile.kind === 'popover'}
        <Popover {...overlay} {content} unique={profile.shared} children={trigger} />
      {:else if profile.kind === 'popconfirm'}
        <Popconfirm {...overlay} title="Confirm" description={content} unique={profile.shared}
          children={trigger} />
      {:else}
        <Tooltip {...overlay} title={content} children={trigger} />
      {/if}
    </div>
  </ConfigProvider>
  <output id="owned-overlay-value">{value}</output>
  <output id="owned-overlay-requests">{JSON.stringify(requests)}</output>
</div>
