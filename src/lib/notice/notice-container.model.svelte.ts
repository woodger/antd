// Move notices to the selected DOM container before client content attaches. Visibility,
// theme variables and the queue clock still depend on the original holder.
import { createRawSnippet, tick, untrack } from 'svelte';
import { createAttachmentKey } from 'svelte/attachments';
import { getInlineStyleDeclarations, type InlineStyleLayer } from '../style/inline-style.engine';
import { connectNoticeSurface } from './notice.dom';
import { connectPopupPortal } from '../popup/popup-portal.dom';

type NoticeContainer = HTMLElement | ShadowRoot;
type GetNoticeContainer = () => NoticeContainer | null | undefined;
const noticePortalKey = createAttachmentKey();

interface NoticeContainerOptions {
  owner: object;
  hasNotices: boolean;
  getContainer?: GetNoticeContainer;
  getPopupContainer?: GetNoticeContainer;
  commandRevision: number;
}

interface NoticeSurface {
  node?: HTMLDivElement;
  onVisible: (visible: boolean) => void;
}

interface NoticeDestination {
  owner: object;
  target: NoticeContainer | undefined;
}

/** Resolve the first destination before mounting and recreate the surface when its host changes. */
export function createNoticeContainer(
  readOrigin: () => HTMLElement | undefined,
  readOptions: () => NoticeContainerOptions,
  readSurface: () => NoticeSurface,
  readStyles: () => readonly InlineStyleLayer[]
) {
  let destination = $state.raw<NoticeDestination>();
  let ownerAfterTick = $state.raw<object>();
  let containerKey = $state(0);
  let portal = $state.raw<ReturnType<typeof connectPopupPortal>>();
  const owner = $derived(readOptions().owner);
  const usesPortal = $derived.by(() => {
    const { getContainer, getPopupContainer } = readOptions();
    return Boolean(getContainer || getPopupContainer);
  });
  const ready = $derived(!usesPortal || destination?.owner === owner);
  // The initial queue determines the marker even when the getter exists only in the browser.
  let recognizeServerSurface = $state(untrack(() => readOptions().hasNotices));
  let resumeServerSurface = $state(typeof document === 'undefined');

  // Preserve the original nodes during hydration, when the browser host is still unknown.
  const serverMarker = createRawSnippet(() => {
    let created = false;
    return {
      render() {
        created = true;
        return '<template></template>';
      },
      setup() {
        if (!created) resumeServerSurface = true;
      }
    };
  });

  /** A lookup on an empty holder cannot invalidate a surface that has yet to mount. */
  function setDestination(nextOwner: object | undefined, target: NoticeContainer | undefined) {
    const previous = destination;
    if (!nextOwner) {
      destination = undefined;
      ownerAfterTick = undefined;
      return;
    }
    if (previous?.owner === nextOwner) {
      if (previous.target === target) return;
      containerKey++;
    }
    destination = { owner: nextOwner, target };
  }

  $effect(() => {
    const origin = readOrigin();
    if (!origin) {
      return;
    }

    const { owner, hasNotices, commandRevision, getContainer, getPopupContainer } = readOptions();
    // Commands can discover a new DOM target through an unchanged getter.
    void commandRevision;
    if (hasNotices && (getContainer || getPopupContainer)
      && untrack(() => destination?.owner !== owner) && ownerAfterTick !== owner) {
      // A sibling host can receive bind:this late in the same update as the first open().
      let current = true;
      void tick().then(() => {
        if (current) ownerAfterTick = owner;
      });
      return () => { current = false; };
    }

    const target = getContainer?.() ?? getPopupContainer?.()
      ?? (getContainer || getPopupContainer ? origin.ownerDocument.body : undefined);
    untrack(() => setDestination(hasNotices ? owner : undefined, target));
    recognizeServerSurface = false;
    resumeServerSurface = false;
  });

  /** A spread attachment moves the surface before the authored content's attachments. */
  function attachPortal(node: HTMLDivElement) {
    const origin = readOrigin();
    const resolved = destination;
    const target = resolved?.owner === owner ? resolved.target : undefined;
    if (!origin || !target) {
      return;
    }

    return untrack(() => place(node, origin, target));
  }

  /** Copies theme variables from the holder so a custom host need not be in its theme scope. */
  function place(node: HTMLDivElement, origin: HTMLElement, target: NoticeContainer) {
    const revision = containerKey;
    const marker = node.ownerDocument.createComment('notice-container');
    node.before(marker);
    const connection = connectPopupPortal(node, {
      getPopupContainer: () => target,
      origin,
      marker,
      autoLock: false,
      preservePointerEvents: true,
      get restoreOnDestroy() { return node.isConnected && revision === containerKey; },
      get preserveVariables() {
        const properties = Array.from(getInlineStyleDeclarations(readStyles()), item => item.property);
        return [...properties, '--ant-svelte-notice-viewport-top', '--ant-svelte-notice-viewport-height'];
      }
    });
    portal = connection;

    return () => {
      connection();
      marker.remove();
      if (portal === connection) portal = undefined;
    };
  }

  $effect(() => {
    const { node, onVisible } = readSurface();
    const origin = readOrigin();
    if (node && origin && ready) {
      return untrack(() => connectNoticeSurface(node, origin, onVisible));
    }
  });

  return {
    get key() { return containerKey; },
    get ready() { return ready || resumeServerSurface; },
    get hydrationMarker() { return recognizeServerSurface ? serverMarker : undefined; },
    portalAttributes: { [noticePortalKey]: attachPortal },
    /** Verifies CSS variables after updating your own inline surface layer. */
    syncTheme() { portal?.syncTheme(); }
  };
}
