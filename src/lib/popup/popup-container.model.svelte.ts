import { untrack } from 'svelte';
import { connectPopupPortal } from './popup-portal.dom';

interface PopupContainerOptions {
  open: boolean;
  rendered?: boolean;
  reference?: Element;
  getPopupContainer?: (trigger: HTMLElement) => HTMLElement | ShadowRoot;
  themeStyle?: string;
  preserveVariables?: readonly string[];
}

/** Resolves a popup destination while keeping its existing surface and local state. */
export function createPopupContainer(
  getOptions: () => PopupContainerOptions,
  observePopupInputs?: () => void
) {
  let visited = false;
  let rendered = true;
  // При очистке Svelte читает предыдущие значения runes, поэтому новое назначение хранится отдельно.
  let resolvedTarget: HTMLElement | ShadowRoot | undefined;
  let container = $state<HTMLElement | ShadowRoot>();
  let connection = $state.raw<ReturnType<typeof connectPopupPortal>>();

  $effect.pre(() => {
    // Cleanup needs the new presence flag before Svelte removes the previous branch.
    rendered = getOptions().rendered !== false;
  });

  // Resolve the host after Svelte commits DOM mounted in the same owner update.
  $effect(() => {
    const options = getOptions();
    visited ||= options.open;

    const reference = options.reference;
    let nextTarget: typeof resolvedTarget;
    if (visited && reference && options.getPopupContainer) {
      // Результат стабильного getter может измениться при обновлении данных меню.
      observePopupInputs?.();
      // rc-trigger passes the actual DOM trigger, including SVG, despite the upstream HTMLElement type.
      nextTarget = options.getPopupContainer(reference as HTMLElement) ?? reference.ownerDocument.body;
    }

    resolvedTarget = nextTarget;
    container = nextTarget;
  });

  $effect(() => {
    void getOptions().themeStyle;
    const current = connection;
    // Component-theme attachments must finish updating your own variables.
    if (current) queueMicrotask(() => current.syncTheme());
  });

  /** Moves the surface to the current portal target and releases it when the target changes. */
  function attach(node: HTMLElement) {
    const target = container;
    if (!target) {
      return;
    }

    return untrack(() => {
      const reference = getOptions().reference!;
      const origin = node.parentElement ?? reference as HTMLElement;
      const marker = node.ownerDocument.createComment('popup-container');
      node.before(marker);
      const current = connectPopupPortal(node, {
        getPopupContainer: () => target,
        reference: reference as HTMLElement,
        origin,
        marker,
        autoLock: false,
        get restoreOnDestroy() {
          // При переносе нужно сохранить исходное место, даже если прежний хост уже удалён.
          return rendered && (node.isConnected || resolvedTarget !== target);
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
      connection = current;
      return () => {
        current();
        marker.remove();
        if (connection === current) connection = undefined;
      };
    });
  }

  return Object.assign(attach, {
    /** Reads the resolved target without invoking the caller's container getter again. */
    getTarget: () => container
  });
}
