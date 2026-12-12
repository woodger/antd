import { onDestroy, tick, untrack } from 'svelte';
import { createAttachmentKey } from 'svelte/attachments';
import type { PopupPoint } from './popup-geometry.dom';
import { connectPopupPortal } from './popup-portal.dom';

type PopupHost = HTMLElement | ShadowRoot;
const preparePopupKey = createAttachmentKey();

interface PopupContainerOptions {
  open: boolean;
  rendered?: boolean;
  reference?: Element;
  getPopupContainer?: (trigger: HTMLElement) => PopupHost;
  restoreOnDestroy?: boolean;
  onContainerResolved?: (target: PopupHost | undefined, previous: PopupHost | undefined) => void;
  themeStyle?: string;
  preserveVariables?: readonly string[];
}

/** Передаёт getter фактический триггер, который может быть SVG. */
function resolveTarget(options: PopupContainerOptions, reference: Element) {
  return options.getPopupContainer?.(reference as HTMLElement) ?? reference.ownerDocument.body;
}

/** Resolves a popup destination while keeping its existing surface and local state. */
export function createPopupContainer(
  getOptions: () => PopupContainerOptions,
  observePopupInputs?: () => void,
  getTriggerPoint?: () => PopupPoint | undefined
) {
  let visited = false;
  let rendered = true;
  // При очистке Svelte читает предыдущие значения runes, поэтому новое назначение хранится отдельно.
  let resolvedTarget: PopupHost | undefined;
  let container = $state<PopupHost>();
  let initialTarget = $state.raw<{ host: PopupHost; settling?: boolean }>();
  const surfaceTarget = $derived(initialTarget?.host ?? container);
  let connection = $state.raw<{ node: HTMLElement; syncTheme: () => void }>();
  let prepared: { node: HTMLElement; target: PopupHost; detach: () => void } | undefined;
  let triggerRevision = $state(0);
  let pendingVisibilityClose: object | undefined;
  let committedOwner: Pick<PopupContainerOptions, 'reference' | 'getPopupContainer'> | undefined;

  /** Записывает цель до снятия предыдущего подключения, чтобы оно могло вернуть узел. */
  function setTarget(
    target: typeof resolvedTarget, onResolved?: PopupContainerOptions['onContainerResolved']
  ) {
    const previous = resolvedTarget;
    resolvedTarget = target;
    if (onResolved) untrack(() => onResolved(target, previous));
    container = target;

    const first = untrack(() => initialTarget);
    if (target && first && !first.settling) {
      first.settling = true;
      // Даём временной панели завершить первый монтаж до смены хоста.
      void tick().then(() => {
        if (initialTarget === first) initialTarget = undefined;
      });
    }
  }

  /** Хранит результат getter без аргументов до первого монтажа временной панели. */
  function setInitialTarget(host?: PopupHost) {
    initialTarget = host ? { host } : undefined;
  }

  $effect.pre(() => {
    // Cleanup needs the new presence flag before Svelte removes the previous branch.
    rendered = getOptions().rendered !== false;
  });

  // Resolve the host after Svelte commits DOM mounted in the same owner update.
  $effect(() => {
    const options = getOptions();
    visited ||= options.open;

    const { reference, getPopupContainer } = options;
    committedOwner = { reference, getPopupContainer };
    let nextTarget: typeof resolvedTarget;
    if (visited && reference && getPopupContainer) {
      // Результат стабильного getter может измениться при обновлении данных меню.
      observePopupInputs?.();
      void triggerRevision;
      nextTarget = resolveTarget(options, reference);
    }

    setTarget(nextTarget, options.onContainerResolved);
  });

  /** Seeds the first custom destination before a popup's descendants run their mount effects. */
  function prepareFirstTarget(reference: Element) {
    if (visited) return;

    const options = getOptions();
    if (!options.open || !options.getPopupContainer) return;

    visited = true;
    const nextTarget = resolveTarget(options, reference);
    setTarget(nextTarget, options.onContainerResolved);
  }

  if (getTriggerPoint) {
    $effect(() => {
      if (!getTriggerPoint()) return;

      const { reference, getPopupContainer } = untrack(getOptions);
      const view = reference?.ownerDocument.defaultView;
      if (!reference || !view || !getPopupContainer) return;

      // Pointer entry or context-menu capture can run before the child's host-changing handler.
      const frame = view.requestAnimationFrame(() => {
        const current = getOptions();
        if (reference.isConnected && current.open && current.reference === reference
          && current.getPopupContainer === getPopupContainer) triggerRevision += 1;
      });
      return () => view.cancelAnimationFrame(frame);
    });
  }

  /** Resolves again after the owner's DOM commits, while the original trigger is still in use. */
  function refreshAfterTick(
    reference: Element,
    getter: NonNullable<PopupContainerOptions['getPopupContainer']>,
    previous: typeof resolvedTarget,
    includeRetained = false
  ) {
    void tick().then(() => {
      if (!connection) return;
      const current = getOptions();
      const present = includeRetained ? current.rendered !== false : current.open;
      if (!present || current.reference !== reference || current.getPopupContainer !== getter) {
        return;
      }

      const next = resolveTarget(current, reference);
      if (next !== previous) setTarget(next, current.onContainerResolved);
    });
  }

  /** Запоминает текущий хост до обработчика и проверяет его после обновления DOM. */
  function captureOwnerUpdate(options: PopupContainerOptions, includeRetained: boolean) {
    const { open, rendered, reference, getPopupContainer } = options;
    const active = open || includeRetained && rendered !== false && connection !== undefined;
    if (!active || !reference || !getPopupContainer) return undefined;

    const previous = resolveTarget(options, reference);
    return () => refreshAfterTick(reference, getPopupContainer, previous, includeRetained);
  }

  /** Перепроверяет назначение после того, как callback владельца обновит DOM. */
  function notifyOwner(callback: () => void, includeRetained = false) {
    const options = getOptions();
    let refresh: (() => void) | undefined;
    try {
      refresh = captureOwnerUpdate(options, includeRetained);
    }
    finally {
      callback();
    }

    refresh?.();
  }

  /** После запроса закрытия сравнивает новый хост с фактическим местом панели. */
  function notifyVisibilityOwner(next: boolean, publish: () => void) {
    if (next) {
      if (connection) notifyOwner(publish, true);
      else publish();
      return;
    }

    // Removing a focused trigger can fire blur after Svelte pauses its derived values.
    // Use the owner of the rendered popup and recheck its identity after the callback.
    const options = connection ? committedOwner : undefined;
    const previous = resolvedTarget;
    const request = {};
    pendingVisibilityClose = request;
    try {
      publish();
    }
    finally {
      // Размонтирование из обработчика может вызвать blur в том же обновлении.
      void tick().then(() => {
        if (pendingVisibilityClose === request) pendingVisibilityClose = undefined;
      });
    }

    if (options?.reference && options.getPopupContainer) {
      refreshAfterTick(options.reference, options.getPopupContainer, previous);
    }
  }

  /** Follows the owner's pending render after a command, including replacement of a detached host. */
  function refreshAfterOwnerUpdate() {
    if (!connection) return;

    const options = getOptions();
    const { rendered, reference, getPopupContainer } = options;
    if (rendered === false || !reference || !getPopupContainer) return;

    // A marker changed before the owner renders does not commit the submenu's next destination.
    const previous = resolvedTarget && !resolvedTarget.isConnected
      ? resolvedTarget : resolveTarget(options, reference);
    refreshAfterTick(reference, getPopupContainer, previous, true);
  }

  $effect(() => {
    void getOptions().themeStyle;
    const current = connection;
    // Component-theme attachments must finish updating your own variables.
    if (current) queueMicrotask(() => current.syncTheme());
  });

  /** Connects one surface to a resolved container and its original theme scope. */
  function place(node: HTMLElement, target: PopupHost, reference: Element) {
    const options = getOptions();
    const origin = node.parentElement ?? reference as HTMLElement;
    const marker = node.ownerDocument.createComment('popup-container');
    node.before(marker);
    const disconnect = connectPopupPortal(node, {
      getPopupContainer: () => target,
      reference: reference as HTMLElement,
      origin,
      marker,
      autoLock: false,
      get restoreOnDestroy() {
        // При переносе нужно сохранить исходное место, даже если прежний хост уже удалён.
        return options.restoreOnDestroy !== false && rendered
          && (node.isConnected || resolvedTarget !== target);
      },
      get preserveVariables() {
        const style = node.ownerDocument.createElement('span').style;
        style.cssText = getOptions().themeStyle ?? '';
        // The coordinates and CSS-derived arrow variables belong to the surface itself.
        return [
          '--arrow-x',
          '--arrow-y',
          '--ant-tooltip-valid-offset-x',
          '--ant-tooltip-arrow-offset-x',
          '--ant-tooltip-arrow-background-color',
          '--ant-tooltip-overlay-color',
          ...(getOptions().preserveVariables ?? []),
          ...Array.from(style).filter(name => name.startsWith('--'))
        ];
      }
    });
    const current = { node, syncTheme: disconnect.syncTheme };
    connection = current;

    return () => {
      disconnect();
      marker.remove();
      if (connection === current) connection = undefined;
    };
  }

  /** Moves the shell before mounted descendants run and leaves cleanup to its attachment. */
  function prepareSurface(node: HTMLElement, reference: Element) {
    untrack(() => {
      if (!initialTarget) prepareFirstTarget(reference);
    });
    const target = surfaceTarget;
    if (!target || (prepared?.node === node && prepared.target === target)) return;

    prepared?.detach();
    const detach = untrack(() => place(node, target, reference));
    prepared = { node, target, detach };
  }

  /** Attribute attachments run before child effects. The final attachment owns teardown. */
  function prepareAttributes() {
    return {
      [preparePopupKey](node: HTMLElement) {
        const { open, getPopupContainer, reference: trigger } = getOptions();
        const reference = trigger ?? (initialTarget ? node.parentElement : undefined);
        if (!open || !getPopupContainer || !reference) {
          return;
        }

        untrack(() => {
          if (connection?.node !== node) prepareSurface(node, reference);
        });
      }
    };
  }

  onDestroy(() => {
    initialTarget = undefined;
    prepared?.detach();
  });

  /** Owns the shell's portal connection after its descendants are initialized. */
  function attach(node: HTMLElement) {
    const target = surfaceTarget;
    return untrack(() => {
      if (prepared?.node === node) {
        const initial = prepared;
        prepared = undefined;
        if (initial.target === target) return initial.detach;
        initial.detach();
      }

      const reference = getOptions().reference;
      if (target && reference) return place(node, target, reference);
    });
  }

  return Object.assign(attach, {
    /** Reads the resolved target without invoking the caller's container getter again. */
    getTarget: () => surfaceTarget,
    setInitialTarget,
    /** Проверяет, держит ли первая оболочка временный хост. */
    hasInitialTarget: () => initialTarget !== undefined,
    prepareAttributes,
    prepareSurface,
    captureOwnerUpdate: (includeRetained = false) => captureOwnerUpdate(getOptions(), includeRetained),
    notifyOwner,
    notifyVisibilityOwner,
    /** Отличает blur из текущего закрытия от самостоятельного перехода фокуса. */
    hasPendingVisibilityClose: () => pendingVisibilityClose !== undefined,
    refreshAfterOwnerUpdate
  });
}
