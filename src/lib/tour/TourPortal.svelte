<script lang="ts">
  import { untrack } from 'svelte';
  import { createAttachmentKey } from 'svelte/attachments';
  import type { Snippet } from 'svelte';
  import { useConfig } from '../config-provider/config-context';
  import { connectTourPortal } from './tour-portal.dom';
  import type { TourProps } from './tour.types';

  let {
    children,
    origin,
    getPopupContainer,
    observeOwner,
    reference,
    popup = false,
    onReady
  }: {
    children: Snippet;
    origin?: HTMLElement;
    getPopupContainer?: TourProps['getPopupContainer'];
    observeOwner: () => void;
    reference?: HTMLElement;
    popup?: boolean;
    onReady?: (ready: boolean) => void;
  } = $props();
  const config = useConfig();
  let destination = $state<HTMLElement>();
  let mode = $state<'inline' | 'modal' | 'portal'>('portal');
  // Атрибут переносит слой до запуска эффектов пользовательского содержимого.
  const portalAttributes = { [createAttachmentKey()]: attach };

  $effect(() => {
    const source = origin;
    const trigger = popup ? reference : undefined;
    if (!source || (popup && !trigger)) {
      return;
    }

    // Lookup runs after the same update has committed any newly mounted host.
    observeOwner();
    const getter = getPopupContainer;
    const inline = getter === false;
    const modal = getter || inline ? null : source.closest<HTMLDialogElement>('dialog:modal');
    const custom = getter ? untrack(() => trigger ? getter(trigger) : getter()) : undefined;

    destination = inline ? source : custom ?? modal ?? source.ownerDocument.body;
    mode = inline ? 'inline' : modal ? 'modal' : 'portal';
  });

  /** Connects the surface using the resolved host without replaying the consumer's getter. */
  function attach(element: HTMLElement) {
    const source = origin;
    const target = destination;
    const currentMode = mode;
    if (!source || !target) {
      return;
    }

    return untrack(() => {
      const marker = source.ownerDocument.createComment('tour-portal');
      element.before(marker);

      const getContainer = currentMode === 'inline' ? false
        : currentMode === 'modal' ? undefined : () => target;
      const dispose = connectTourPortal(element, {
        getPopupContainer: getContainer,
        reference: popup ? reference : undefined,
        autoLock: !popup,
        lockNonce: config.csp?.nonce,
        origin: source,
        marker,
        // Restore on an option change at the same host. A replacement disposes its layer.
        get restoreOnDestroy() { return element.isConnected && destination === target; }
      });

      if (!popup) {
        $effect(() => dispose.syncLockNonce(config.csp?.nonce));
      }

      onReady?.(true);
      return () => untrack(() => {
        onReady?.(false);
        dispose();
        marker.remove();
      });
    });
  }
</script>

{#if destination}
  {#key destination}
    <div class="ant-svelte-theme" style={`display:contents;${config.themeStyle ?? ''}`}
      data-ant-theme={config.theme.mode} data-ant-primary={config.theme.primary}
      data-ant-compact={config.theme.compact || undefined}
      {...portalAttributes}>{@render children()}</div>
  {/key}
{/if}
