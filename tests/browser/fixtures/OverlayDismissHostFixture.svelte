<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Popconfirm, Popover, Tooltip, enUS } from '@woodger/antd';
  import { overlayDismissProfiles } from '../popup/overlay-dismiss-host-driver';

  const query = new URLSearchParams(location.search);
  const profile = overlayDismissProfiles.find(sample => sample.id === query.get('sample'));
  if (!profile) throw new Error('Missing overlay dismissal profile');

  const { family, host, action, owner, provider, sync, accept } = profile;
  const theme = { token: { motion: false } };
  let open = $state(true);
  let mounted = $state(true);
  let moved = $state(false);
  const events = $state<unknown[][]>([]);
  let resolveConfirmation: (() => void) | undefined;

  /** Resolves the independently mounted host through the same getter throughout the action. */
  function lookup(anchor?: HTMLElement) {
    if (anchor?.id !== 'overlay-dismiss-trigger') throw new Error('Unexpected overlay trigger');
    const document = anchor.ownerDocument;
    return document.querySelector<HTMLElement>('[data-overlay-dismiss-target]') ?? document.body;
  }

  /** Commits the owner update before returning when the profile uses a synchronous setter. */
  function updateHost() {
    if (host !== 'mount' && host !== 'replace') return;

    if (sync) flushSync(() => { moved = true; });
    else moved = true;
  }

  /** Moves the host or accepts the request while recording the component's visibility proposal. */
  function notifyVisibility(next: boolean) {
    events.push(['open', next]);
    if (next) return;

    if (!owner || owner === 'binding') updateHost();
    if (accept === 'close') open = false;
    if (accept === 'unmount') flushSync(() => { mounted = false; });
  }

  /** Rejects the value but allows a Svelte binding setter to update the owner markup. */
  function bindVisibility(next: boolean | undefined) {
    if (owner === 'binding' && next !== undefined) notifyVisibility(next);
  }

  /** Records Cancel independently of the open proposal and the button's own callback. */
  function cancel() {
    events.push(['cancel']);
    if (owner === 'cancel') updateHost();
  }

  /** Keeps the stable callback, including when its result is resolved by a separate control. */
  function confirm() {
    events.push(['confirm']);
    if (owner === 'confirm') updateHost();
    if (action === 'deferred') {
      const pending = new Promise<void>(resolve => { resolveConfirmation = resolve; });
      return pending;
    }
  }

  const cancelButtonProps = {
    onClick: () => {
      events.push(['cancel-click']);
      if (owner === 'cancel-button') updateHost();
    }
  };
  const options = {
    trigger: action === 'leave' ? 'hover' as const : 'click' as const,
    mouseLeaveDelay: 0.05,
    classNames: { root: 'overlay-dismiss-panel' },
    getPopupContainer: provider ? undefined : lookup,
    onOpenChange: owner === 'binding' ? undefined : notifyVisibility
  };
</script>

{#snippet triggerButton()}<button id="overlay-dismiss-trigger" type="button">Trigger</button>{/snippet}
{#snippet draft()}<input aria-label="Overlay draft" value="Initial overlay draft" />{/snippet}

<section id="overlay-dismiss-host-fixture"
  style:position="fixed"
  style:top="160px"
  style:left="120px">
  <ConfigProvider {theme} locale={enUS} getPopupContainer={provider ? lookup : undefined}>
    {#if mounted}
      {#if family === 'Tooltip'}
        <Tooltip {...options} bind:open={() => open, bindVisibility} title={draft} children={triggerButton} />
      {:else if family === 'Popover'}
        <Popover {...options} bind:open={() => open, bindVisibility} title="Owner container"
          content={draft} children={triggerButton} />
      {:else}
        <Popconfirm {...options} bind:open={() => open, bindVisibility} title="Owner container"
          description={draft} onConfirm={confirm} onCancel={cancel} {cancelButtonProps}
          okText="Confirm" cancelText="Cancel" children={triggerButton} />
      {/if}
    {/if}
    {#if !moved || host !== 'replace'}
      <div id="overlay-dismiss-one" data-overlay-dismiss-host
        data-overlay-dismiss-target={!moved || undefined}></div>
    {/if}
    {#if moved || host === 'passive'}
      <div id="overlay-dismiss-two" data-overlay-dismiss-host
        data-overlay-dismiss-target={moved || undefined}></div>
    {/if}
  </ConfigProvider>
  <button id="overlay-dismiss-outside" type="button" style:margin-top="140px">Outside</button>
  <button id="overlay-dismiss-resolve" type="button" onclick={() => resolveConfirmation?.()}>
    Resolve confirmation
  </button>
  <output id="overlay-dismiss-events">{JSON.stringify(events)}</output>
</section>
