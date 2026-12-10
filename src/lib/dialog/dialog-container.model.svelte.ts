// Owns container selection and native-dialog attachment. The first panel can be prepared in
// a temporary host while presentation waits for the owner's committed destination.
import { createRawSnippet, onMount, tick, untrack } from 'svelte';
import { createAttachmentKey } from 'svelte/attachments';
import { on } from 'svelte/events';
import { useConfig } from '../config-provider/config-context';
import type { GetContainer, GetPopupContainer } from '../types';
import { connectPopupPortal } from '../popup/popup-portal.dom';

interface DialogContainerOptions {
  component: 'modal' | 'drawer' | 'image';
  open: boolean;
  renderContent: boolean;
  forceRender?: boolean;
  getContainer?: GetContainer;
  getPopupContainer?: GetPopupContainer;
  resolveWhenClosed?: boolean;
  portalByDefault?: boolean;
  style?: string;
  onPointerDown?: (event: PointerEvent) => void;
  onPointerUp?: (event: PointerEvent) => void;
  onPointerCancel?: () => void;
}

type DialogTarget = Element | DocumentFragment | false | undefined;
type ContainerChoice = Pick<DialogContainerOptions, 'getContainer' | 'getPopupContainer'>;
const dialogAttachmentKey = createAttachmentKey();

interface InitialPlacement {
  target: DialogTarget;
  waitForHost: boolean;
  detached?: boolean;
}

/** Определяет настройку, которая может менять контейнер без смены значения prop. */
function hasDynamicTarget({ getContainer, getPopupContainer }: DialogContainerOptions) {
  return typeof getContainer === 'string' || typeof getContainer === 'function'
    || getContainer === undefined && Boolean(getPopupContainer);
}

/** Reads the selection before applying fallback, including the two nullish getter results. */
function readDialogTarget(options: DialogContainerOptions): DialogTarget | null {
  const choice = options.getContainer;
  if (choice === undefined) {
    const getter = options.getPopupContainer;
    return getter && (options.component === 'drawer' ? getter(document.body) : getter());
  }
  if (typeof choice === 'string') {
    return choice ? document.querySelector(choice) : null;
  }
  return typeof choice === 'function' ? choice() : choice;
}

/** An unresolved configured container uses the documented body fallback after commit. */
function resolvedDialogTarget(options: ContainerChoice, selection: DialogTarget | null) {
  return selection ?? (options.getContainer !== undefined || options.getPopupContainer
    ? document.body : undefined);
}

/** The first move preserves the SSR DOM. Later target changes recreate the panel like a portal. */
export function createDialogContainer(
  getOptions: () => DialogContainerOptions,
  observeOwnerProps?: () => void
) {
  const config = useConfig();
  let target = $state.raw<DialogTarget>();
  let revision = $state(0);
  let connected = $state(false);
  let connection = $state.raw<ReturnType<typeof connectPopupPortal>>();
  let initialized = false;
  let currentRevision = 0;
  let activePanel: { node: HTMLDialogElement; place: (target: DialogTarget) => void } | undefined;
  let mounted = $state(false);
  let initialPlacement = $state.raw<InitialPlacement>();
  let placementUpdate = $state.raw<object>();
  let ownerCommitted = $state.raw<object>();
  let settledUpdate = $state.raw<object>();
  let lastOpen = false;
  let lastContent = false;
  let lastSelection: (ContainerChoice & { value: DialogTarget | null }) | undefined;
  const initial = untrack(getOptions);
  let detectHydration = $state(initial.renderContent && initial.component !== 'image');
  let hydratedPanel = $state(false);
  const contentReady = $derived(!initialPlacement?.waitForHost || hydratedPanel);
  const portalByDefault = $derived(getOptions().portalByDefault === true);
  onMount(() => { mounted = true; });

  // The marker follows SSR content independently of a browser-only container setting.
  const marker = createRawSnippet(() => {
    let created = false;
    return {
      render() {
        created = true;
        return '<template></template>';
      },
      setup() {
        if (!created) hydratedPanel = true;
      }
    };
  });

  /** Use the last closed selection or capture the first host before the panel renders. */
  function prepareFirstPlacement(options: DialogContainerOptions): InitialPlacement | undefined {
    if (options.getContainer === undefined && !options.getPopupContainer) return;

    if (hasDynamicTarget(options) && !options.open && !options.forceRender) {
      return { target, waitForHost: true };
    }

    const previous = lastSelection;
    const selection = previous && previous.getContainer === options.getContainer
      && previous.getPopupContainer === options.getPopupContainer ? previous.value
      : readDialogTarget(options);

    if (selection === undefined) return { target, waitForHost: true };
    if (selection === null) {
      return { target: document.createElement('div'), waitForHost: false, detached: true };
    }
    return { target: selection, waitForHost: false };
  }

  $effect.pre(() => {
    const options = getOptions();
    const firstContent = options.renderContent && !lastContent;
    const opening = options.open && !lastOpen;
    lastContent = options.renderContent;
    lastOpen = options.open;
    if ((firstContent || opening) && hasDynamicTarget(options)) placementUpdate = {};
    if (!firstContent) return;

    untrack(() => {
      const first = prepareFirstPlacement(options);
      initialPlacement = first;
      // Drawer can already own an empty shell. Move it before rendering the new panel content.
      if (!first?.waitForHost && !hydratedPanel) activePanel?.place(first?.target ?? target);
    });
  });

  /** Смена назначения создаёт новый узел, сохраняя первый перенос SSR-оболочки. */
  function setTarget(next: DialogTarget) {
    const first = initialPlacement;
    const sameBodyFallback = first?.detached && next === document.body;
    const remount = first && !first.waitForHost
      ? first.target !== next && !sameBodyFallback : initialized && next !== target;
    if (remount && !hydratedPanel) {
      // Visibility effects must wait for the new keyed attachment.
      connected = false;
      revision = ++currentRevision;
    }
    else {
      activePanel?.place(next);
    }
    initialized = true;
    target = next;
    initialPlacement = undefined;
    detectHydration = false;
    hydratedPanel = false;
  }

  $effect(() => {
    if (!mounted) {
      return;
    }
    const options = getOptions();
    if (!options.open && options.resolveWhenClosed === false) {
      if (!options.renderContent) lastSelection = undefined;
      return;
    }

    const update = placementUpdate;
    if (update && untrack(() => settledUpdate !== update) && ownerCommitted !== update) {
      // A host in the owner's update can finish its bind:this after the initial attachment.
      let current = true;
      void tick().then(() => { if (current) ownerCommitted = update; });
      return () => { current = false; };
    }

    // The target may mount in the same DOM update as open.
    if (hasDynamicTarget(options)) {
      // A selector or getter can resolve a new target after an owner prop changes.
      observeOwnerProps?.();
    }

    const value = readDialogTarget(options);
    // A closed portal has already checked its getter. An empty selection uses the fallback
    // when it opens, even if that same getter would defer a brand-new portal.
    lastSelection = {
      getContainer: options.getContainer,
      getPopupContainer: options.getPopupContainer,
      value: value ?? null
    };
    const next = resolvedDialogTarget(options, value);
    untrack(() => setTarget(next));
    settledUpdate = update;
  });

  /** Сравнивает результаты одного getter по обе стороны обновления владельца. */
  function captureOwnerUpdate() {
    const panel = activePanel;
    if (!panel?.node.open) return undefined;

    const options = getOptions();
    if (!options.open || !hasDynamicTarget(options)) return undefined;

    // Пассивная метка могла измениться раньше запроса, пока окно ещё было в старом хосте.
    const previous = resolvedDialogTarget(options, readDialogTarget(options));
    return () => {
      void tick().then(() => {
        if (activePanel !== panel) return;

        const current = getOptions();
        const providerChanged = current.getContainer === undefined
          && current.getPopupContainer !== options.getPopupContainer;
        if (!current.open || current.getContainer !== options.getContainer || providerChanged) {
          return;
        }

        const next = resolvedDialogTarget(current, readDialogTarget(current));
        if (next !== previous) untrack(() => setTarget(next));
      });
    };
  }

  /** Перепроверяет контейнер после callback, пока владелец оставляет окно открытым. */
  function notifyOwner(notify: () => void) {
    let refresh: (() => void) | undefined;
    try {
      refresh = captureOwnerUpdate();
    }
    finally {
      notify();
    }

    refresh?.();
  }

  $effect(() => {
    void getOptions().style;
    const current = connection;
    if (current) queueMicrotask(() => current.syncTheme());
  });

  function attach(node: HTMLDialogElement) {
    return untrack(() => {
      const component = getOptions().component;
      const nodeRevision = currentRevision;
      const document = node.ownerDocument;
      const view = document.defaultView!;
      const marker = document.createComment('dialog-container');
      const origin = node.parentElement ?? node;
      node.before(marker);
      let disposePortal: (() => void) | undefined;
      let portalHost: Element | DocumentFragment | undefined;
      let selected: DialogTarget;
      let relocating = false;
      const staticHost = origin.closest<HTMLElement>('[data-ant-modal-static-host]');

      /** Attaches the CSS context after moving the panel, so an early panelRef still points to a detached node. */
      function connectStaticOrigin() {
        if (staticHost && !staticHost.isConnected) document.body.append(staticHost);
      }

      /** Moves the existing DOM while retaining the owner's inline CSS variables. */
      function attachPortal(destination: Element | DocumentFragment) {
        const current = connectPopupPortal(node, {
          getPopupContainer: () => destination,
          origin,
          marker,
          autoLock: false,
          prepareOrigin: staticHost ? connectStaticOrigin : undefined,
          preservePointerEvents: component === 'image',
          // Cleanup of the old keyed panel leaves the DOM being removed out of the original branch.
          get restoreOnDestroy() {
            return nodeRevision === currentRevision && (node.isConnected || relocating);
          },
          get preserveVariables() {
            const style = document.createElement('span').style;
            style.cssText = getOptions().style ?? '';
            return [
              '--ant-svelte-drawer-size',
              ...Array.from(style).filter(name => name.startsWith('--'))
            ];
          }
        });
        connection = current;

        return () => {
          current();
          if (connection === current) connection = undefined;
        };
      }

      /** The nearest native layer keeps nested dialogs in the owner's focus scope. */
      function resolvePortalHost(next: DialogTarget) {
        if (next === false) return undefined;
        if (next) return next;
        if (component === 'image') return origin.closest('dialog, :popover-open') ?? document.body;
        if (portalByDefault) return origin.closest('dialog') ?? document.body;
      }

      let lock: HTMLStyleElement | undefined;
      let lockNonce: string | undefined;

      function sync() {
        const nonce = config.csp?.nonce;
        // The hidden static root is required for CSSOM. The dialog can appear after it is moved.
        if (activePanel?.node === node && nodeRevision === currentRevision) {
          connected = node.isConnected && !node.closest('[data-ant-modal-static-host]');
        }
        // Document :has() cannot see a modal in a ShadowRoot. Native modality still applies.
        const shadowModal = node.isConnected && node.open
          && !node.hasAttribute('data-ant-dialog-unlocked')
          && node.getRootNode() instanceof ShadowRoot;
        if (shadowModal && (!lock || lockNonce !== nonce)) {
          const next = document.createElement('style');
          if (nonce !== undefined) next.nonce = nonce;
          next.dataset.antDialogLock = '';
          next.textContent = 'html { overflow: hidden; }';
          // The policy is checked when a new style element is inserted with the current nonce.
          if (lock) {
            lock.replaceWith(next);
          }
          else {
            document.head.append(next);
          }
          lock = next;
          lockNonce = nonce;
        }
        else if (!shadowModal && lock) {
          lock.remove();
          lock = undefined;
        }
      }
      const observer = new view.MutationObserver(sync);
      let observesDocument: boolean | undefined;

      /** Retains the same shell when placing its first panel or adopting server markup. */
      function place(next: DialogTarget) {
        selected = next;
        const host = resolvePortalHost(next);
        if (portalHost !== host) {
          relocating = true;
          try {
            disposePortal?.();
          }
          finally {
            relocating = false;
          }
          portalHost = host;
          disposePortal = host ? attachPortal(host) : undefined;
        }

        const needDocument = Boolean(next);
        if (observesDocument !== needDocument) {
          observesDocument = needDocument;
          observer.disconnect();
          observer.observe(node, {
            attributes: true,
            attributeFilter: ['open', 'data-ant-dialog-unlocked']
          });
          // A detached container can become connected without changing its reference.
          if (needDocument) observer.observe(document, { childList: true, subtree: true });
        }
        sync();
      }

      activePanel = { node, place };
      place(hydratedPanel ? target : initialPlacement?.target ?? target);
      $effect(() => {
        void portalByDefault;
        if (selected === undefined && component !== 'image') untrack(() => place(undefined));
      });
      $effect(sync);
      // Child handlers run inside the shadow boundary with the original native event targets.
      const listeners = [
        'click', 'keydown', 'keyup', 'focusin', 'focusout'
      ].map(type => on(node, type, () => {}));
      // The root handler also needs the native target before retargeting to the ShadowRoot host.
      listeners.push(
        on(node, 'pointerdown', event => getOptions().onPointerDown?.(event)),
        on(node, 'pointerup', event => getOptions().onPointerUp?.(event)),
        on(node, 'pointercancel', () => getOptions().onPointerCancel?.())
      );

      return () => {
        observer.disconnect();
        for (const remove of listeners) remove();
        lock?.remove();
        disposePortal?.();
        marker.remove();
        if (activePanel?.node === node) {
          activePanel = undefined;
          connected = false;
        }
      };
    });
  }

  return {
    get key() { return revision; },
    get target() { return target; },
    get connected() { return connected && placementUpdate === settledUpdate; },
    get contentReady() { return contentReady; },
    get hydrationMarker() { return detectHydration ? marker : undefined; },
    portalAttributes: { [dialogAttachmentKey]: attach },
    notifyOwner
  };
}
