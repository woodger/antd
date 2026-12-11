// Connects the picker portal with the support DOM and transfers the keyboard focus when the panel is changed.
import { onDestroy, tick, untrack, type Snippet } from 'svelte';
import { createPopupContainer } from '../popup/popup-container.model.svelte.js';
import { getPopupActiveElement, isPopupFocusWithin } from '../popup/popup.dom';
import { createPopupCssMotion } from '../popup/popup-css-motion.model.svelte';
import { createOverlayStyle } from '../popup/overlay-style.model.svelte';
import { connectPickerPopup } from './picker-popup.dom';
import { createPickerPaintMotionProbe, getPickerMotionEffect } from './picker-popup-paint-motion.dom';
import { pickerPopupAnchorWidth, pickerPopupViewportWidth } from './picker-popup-portal.dom';
import type { DatePickerFocusEvent, DatePickerMode, DatePickerProps } from './date-picker.types';
import type { DatePickerPanel, PickerModeFooter, PickerPanelRender } from './picker-components.types';

interface PickerPopupContainerOptions {
  popupId: string;
  reference?: HTMLElement;
  getPopupContainer?: (trigger: HTMLElement) => HTMLElement | ShadowRoot;
  themeStyle?: string;
}

interface PickerPopupMotionOptions {
  readonly open: boolean;
  readonly shown: boolean;
  readonly name: string;
  readonly rootPrefix: string;
  readonly enabled: boolean;
}

/** Keeps the last rendered panel view during leave and while the popup is hidden. */
export function retainPickerPanelView<View extends object>(open: () => boolean, read: () => View) {
  let previous = $state.raw<View>();
  const view = $derived(open() ? read() : previous ?? read());

  $effect.pre(() => {
    if (open()) previous = view;
  });

  return () => view;
}

/** Retains a panel slot's input at its render site, including lazy owner validation. */
export function retainPickerRenderValue<Value>(open: () => boolean, read: () => Value) {
  let previous: { value: Value } | undefined;
  return () => {
    if (open() || !previous) {
      previous = { value: read() };
    }

    return previous.value;
  };
}

interface PickerPanelRenderView {
  mode: DatePickerMode;
  panelRender?: PickerPanelRender;
  renderExtraFooter?: PickerModeFooter<DatePickerMode>;
}

/** Uses retained popup inputs while keeping state read by the authored renderer live. */
export function createPickerPanelRender(
  readView: () => PickerPanelRenderView,
  readOrigin: () => Snippet
) {
  const panel = $derived.by(() => {
    const { panelRender } = readView();
    if (panelRender && typeof panelRender !== 'function') {
      return panelRender.render(readOrigin());
    }
  });
  const footer = $derived.by(() => {
    const { mode, renderExtraFooter } = readView();
    if (renderExtraFooter && typeof renderExtraFooter !== 'function') {
      return renderExtraFooter.render(mode);
    }
  });
  const hasFooter = $derived.by(() => {
    if (typeof readView().renderExtraFooter === 'function') {
      return true;
    }
    const content = footer;
    return content != null && content !== false && content !== '';
  });

  return {
    /** The panel result is read at the panel container, before mounting the origin. */
    get panel() { return panel; },
    /** Reuses the value already read to determine whether the extra footer is present. */
    get footer() { return footer; },
    /** A Snippet owns its markup. Producer results follow rc-picker's renderability rules. */
    get hasFooter() { return hasFooter; }
  };
}

/** Separates panel events from selector events when the panel is mounted inside it. */
export function pickerSelectorEventPath(event: MouseEvent, popup?: HTMLElement) {
  const path = event.composedPath();
  return popup && path.includes(popup) ? undefined : path;
}

/** The wrapper's spread lets an own undefined override the default slide-up name. */
export function pickerPopupMotionName(props: Pick<DatePickerProps, 'transitionName'>, root: string) {
  return Object.hasOwn(props, 'transitionName') ? props.transitionName ?? '' : `${root}-slide-up`;
}

/** An open panel adopts the focus on the current available day or time item. */
export function focusPickerPanel(popup: HTMLElement | undefined, mode: DatePickerMode, date: string) {
  if (!popup) {
    return false;
  }
  const preferred = mode === 'time'
    ? '[data-picker-time-cell-selected] button:not(:disabled)'
    : mode === 'date' || mode === 'week' ? `[data-picker-date="${date}"]:not(:disabled)`
    : 'button[data-picker-date][tabindex="0"]:not(:disabled)';
  const fallback = mode === 'time'
    ? '[data-picker-time-value] button:not(:disabled)' : 'button[data-picker-date]:not(:disabled)';
  const control = popup.querySelector<HTMLElement>(preferred)
    ?? popup.querySelector<HTMLElement>(fallback)
    ?? popup.querySelector<HTMLElement>([
      '[data-picker-authored-panel] :is(button, input, textarea, select):not(:disabled)',
      '[data-picker-authored-panel] :is(a[href], [tabindex]):not([tabindex="-1"])'
    ].join(','));

  control?.focus();
  return control !== null;
}

/** Keeps focus inside the popup when its focused control becomes disabled. */
export function restoreDisabledPickerPanelFocus(event: DatePickerFocusEvent) {
  const { currentTarget, target } = event;
  if (!(target instanceof Element) || !target.hasAttribute('disabled')) {
    return false;
  }

  currentTarget.focus({ preventScroll: true });
  return true;
}

interface PickerPanelFocusOptions {
  popup?: HTMLElement;
  mode: DatePickerMode;
  date: string;
  enabled: boolean;
  editor?: HTMLElement;
}

/** Translates the focus only when the previously focused cell of the current popup is removed. */
export function preservePickerPanelFocus(read: () => PickerPanelFocusOptions) {
  let previous = untrack(() => {
    const { mode, enabled } = read();
    return { mode, enabled };
  });
  let movingFrom: Element | undefined;
  $effect.pre(() => {
    const { popup, mode, enabled } = read();
    const old = previous;
    previous = { mode, enabled };
    if (!(enabled || old.enabled) || mode === old.mode || !popup) {
      return;
    }
    const active = getPopupActiveElement(popup);
    if (!active?.closest('[data-picker-date], [data-picker-time-value]') || !popup.contains(active)) {
      return;
    }
    movingFrom = active;
    void tick().then(() => {
      if (movingFrom !== active) {
        return;
      }
      movingFrom = undefined;

      if (!popup.isConnected || active.isConnected) {
        return;
      }
      const current = read();
      if (current.popup !== popup) {
        return;
      }
      const focused = getPopupActiveElement(popup);
      if (!focused || focused === popup.ownerDocument.body) {
        if (!focusPickerPanel(popup, current.mode, current.date)) {
          current.editor?.focus();
        }
      }
    });
  });

  return {
    /** Removing a cell can fire focusout before the new panel receives focus. */
    get moving() {
      return movingFrom !== undefined;
    }
  };
}

/** Хранит панель после закрытия в её контейнере и ведёт выравнивание во время анимации. */
export function createPickerPopup(
  getOptions: () => PickerPopupContainerOptions,
  motionOptions: PickerPopupMotionOptions,
  observePanelView: () => void
) {
  let target = $state<HTMLElement | ShadowRoot>();
  let alignment: ReturnType<typeof connectPickerPopup> | undefined;
  let closeFrame: { view: Window; id: number } | undefined;
  let processingOutsideClose = $state(false);
  let retainPanel = $state(false);
  let panelKey = $state(0);
  let targetCommitted = false;
  let containerRevision = $state(0);
  onDestroy(cancelClose);
  const motion = createPopupCssMotion({
    get visible() { return motionOptions.open; },
    get hidden() { return !motionOptions.shown; },
    get name() { return motionOptions.name; },
    get enabled() { return motionOptions.enabled; },
    get alignment() { return alignment; }
  });
  const frame = $derived(motion.state);
  const present = $derived(motionOptions.open || (retainPanel && frame.present));
  const rendered = $derived(motionOptions.open || retainPanel);
  const popupStyle = $derived([frame.style, getOptions().themeStyle].filter(Boolean).join(';')
    || undefined);
  const style = createOverlayStyle(() => [popupStyle]);
  let styleNode: HTMLElement | undefined;

  $effect.pre(() => {
    if (motionOptions.open) {
      retainPanel = true;
      // An owner can reopen before the previous panel's blur finishes on the next frame.
      cancelClose();
    }
  });

  /** A confirmed action or a return of focus supersedes a pending outside close. */
  function cancelClose() {
    if (closeFrame) {
      closeFrame.view.cancelAnimationFrame(closeFrame.id);
      closeFrame = undefined;
    }
  }

  /** Coalesces outside events using the connected anchor while the owner can be unmounting. */
  function scheduleClose(root: HTMLElement | undefined, close: () => void) {
    const view = root?.ownerDocument.defaultView;
    if (!root?.isConnected || !view) {
      return;
    }

    cancelClose();
    const id = view.requestAnimationFrame(() => {
      closeFrame = undefined;
      if (!root.isConnected) return;

      // An owner can flush its updates or remove the picker inside the close callback.
      processingOutsideClose = true;
      try {
        close();
      }
      finally {
        processingOutsideClose = false;
      }
    });
    closeFrame = { view, id };
  }

  /** The standard slide names share the projected plane with the popup alignment. */
  function getSlide() {
    const { name, rootPrefix } = motionOptions;
    if (name === `${rootPrefix}-slide-up`) return 'up';
    if (name === `${rootPrefix}-slide-down`) return 'down';
  }

  /** Preserves the panel on first placement and releases it if a closed picker changes hosts. */
  function setTarget(next: HTMLElement | ShadowRoot | undefined, commitsTarget = true) {
    untrack(() => {
      const open = motionOptions.open;
      if (next !== target) {
        if (!open) retainPanel = false;
        if (targetCommitted) panelKey += 1;
      }

      if (open && commitsTarget) targetCommitted = true;
      target = next;
    });
  }

  /** Передаёт getter корень пикера и применяет найденное назначение. */
  function resolve(trigger?: HTMLElement) {
    // Only a zero-argument getter is invoked before the root ref is available, matching rc-trigger.
    const next = getOptions().getPopupContainer!(trigger!);
    setTarget(next, trigger !== undefined);
    return next;
  }

  /** Перечитывает getter, когда фокус или отклонённый запрос оставляет прежнюю фазу. */
  function refreshAfterInteraction(action: 'focus' | 'open' | 'close') {
    untrack(() => {
      const staysInPhase = action === 'close' ? motionOptions.open : !present;
      if (staysInPhase && getOptions().getPopupContainer) {
        containerRevision += 1;
      }
    });
  }

  $effect.pre(() => {
    const { reference, getPopupContainer } = getOptions();
    if (!getPopupContainer) {
      setTarget(undefined);
    }
    else if (motionOptions.open && !reference && !getPopupContainer.length) resolve(undefined);
  });

  const portal = createPopupContainer(() => {
    const options = getOptions();
    return {
      ...options,
      open: motionOptions.open,
      rendered,
      getPopupContainer: options.getPopupContainer ? resolve : undefined,
      preserveVariables: [pickerPopupAnchorWidth, pickerPopupViewportWidth]
    };
  }, () => {
    observePanelView();
    void containerRevision;
  });

  /** The selector's attachment runs before the adjacent panel's authored content. */
  function preparePortal(reference: HTMLElement) {
    const { getPopupContainer, popupId } = getOptions();
    if (!rendered || !getPopupContainer) return;

    void panelKey;
    const node = reference.nextElementSibling;
    const view = reference.ownerDocument.defaultView;
    if (view && node instanceof view.HTMLDivElement && node.id === popupId) {
      portal.prepareSurface(node, reference);
    }
  }

  /** Styles only the current keyed panel when a container change replaces its node. */
  function attachStyle(node: HTMLElement) {
    const detach = style.attach(node);
    styleNode = node;
    return () => {
      if (styleNode === node) {
        styleNode = undefined;
        detach();
      }
    };
  }

  /** Keeps inactive inline footer controls out of the selector's form after leave. */
  function attachFormBoundary(node: HTMLElement) {
    $effect(() => {
      if (present || target || !node.isConnected) {
        return;
      }

      const form = node.closest('form');
      const host = form?.parentNode;
      if (!form || !host) {
        return;
      }

      /** Moves the same controls within the document while preserving their state. */
      function move(parent: ParentNode, before: ChildNode | null) {
        if (typeof parent.moveBefore === 'function') {
          parent.moveBefore(node, before);
        }
        else {
          parent.insertBefore(node, before);
        }
      }

      const marker = node.ownerDocument.createComment('picker-form-popup');
      node.before(marker);
      move(host, form.nextSibling);

      return () => {
        const origin = marker.parentNode;
        if (origin && marker.isConnected && node.isConnected) {
          move(origin, marker.nextSibling);
        }
        else {
          node.remove();
        }
        marker.remove();
      };
    });
  }

  /** Connects one surface to the current CSS frame and releases the matching alignment. */
  function connect(
    popup: HTMLElement, root: HTMLElement,
    props: Parameters<typeof connectPickerPopup>[2],
    options: Pick<Parameters<typeof connectPickerPopup>[3],
      'preserveFocus' | 'onOwnedFocus' | 'onOwnedBlur' | 'onDismiss' | 'onVisibilityChange'
      | 'onPlacement'>
  ) {
    const getAuthoredStyle = () => getOptions().themeStyle;
    const usesPaintOnlyMotion = createPickerPaintMotionProbe(popup, getAuthoredStyle);
    let viewportMotion: string | undefined;
    const current = connectPickerPopup(popup, root, props, {
      ...options,
      get interactive() { return motionOptions.open; },
      getMotion: () => frame,
      getSlide,
      canProject() {
        const name = getCustomMotionName();
        return !name || (name !== viewportMotion && usesPaintOnlyMotion(name, frame.revision));
      },
      releaseProjectionForMotion() {
        const name = getCustomMotionName();
        if (!name || getPickerMotionEffect(popup) !== 'geometry') {
          return false;
        }

        // Selectors such as :popover-open can start effects only on the actual panel.
        viewportMotion = name;
        return true;
      },
      getTarget: portal.getTarget,
      getAuthoredStyle,
      applyPosition(value, projection) {
        if (styleNode === popup) style.position(value, projection);
      }
    });
    alignment = current;

    /** Built-in slides compose with the portal plane without reading authored CSS. */
    function getCustomMotionName() {
      const { enabled, name } = motionOptions;
      return enabled && name && getSlide() === undefined ? name : undefined;
    }

    /** Disposes geometry after the surface or its portal is released. */
    return () => {
      if (alignment === current) alignment = undefined;
      current();
    };
  }

  return {
    portal, preparePortal, connect, attachStyle, attachFormBoundary, attachMotion: motion.attach,
    scheduleClose, cancelClose, refreshAfterInteraction,
    get style() { return popupStyle; },
    get key() { return panelKey; },
    get target() { return target; },
    get processingOutsideClose() { return processingOutsideClose; },
    get frame() { return frame; },
    get present() { return present; },
    get rendered() { return rendered; }
  };
}

/** When replacing the contents, leaves the focus in the panel until the old button is removed. */
export function retainPickerReplacementFocus<DateType extends object>(getOptions: () => {
  popup?: HTMLElement;
  panel?: DatePickerPanel<DateType>;
  count: number;
  prefix: string;
}) {
  let previous = untrack(getOptions);
  $effect.pre(() => {
    const current = getOptions();
    const { popup, panel, count, prefix } = current;
    const replaced = popup === previous.popup && (panel !== previous.panel
      || panel && count < previous.count);
    previous = current;
    if (!replaced || !popup?.isConnected) {
      return;
    }
    const active = getPopupActiveElement(popup);
    const owners = Array.from(popup.getElementsByClassName(`${prefix}-panel`));
    if (active && owners.some(owner => owner.contains(active))) {
      const first = owners[0];
      if (first instanceof HTMLElement) {
        untrack(() => first.focus({ preventScroll: true }));
      }
    }
  });
}

/** A label delegates focus to its control, and an explicit tabindex also supports mouse focus. */
function canFocusPickerContent(target: HTMLElement) {
  return !target.matches(':disabled') && (target.tabIndex >= 0 || target.isContentEditable
    || target.matches('[tabindex], label'));
}

/** Lets authored controls receive focus while built-in navigation keeps the editor active. */
export function keepPickerEditorFocus(
  path: readonly EventTarget[], popup: HTMLElement, allowNestedEditors: boolean
) {
  let canFocus = false;
  let originalCellControl = false;

  for (const target of path) {
    if (target === popup) break;
    if (!(target instanceof HTMLElement)) continue;
    if (target.hasAttribute('data-picker-authored-panel')) {
      return false;
    }
    if (target.hasAttribute('data-picker-authored-content')) {
      return originalCellControl || !canFocus;
    }
    // panelRender may wrap the default layout. Its built-in controls keep their own focus behavior.
    if (target.hasAttribute('data-picker-panel-layout')) {
      return true;
    }
    if (allowNestedEditors && (target.matches('input, textarea, select') || target.isContentEditable)) {
      return false;
    }

    canFocus ||= canFocusPickerContent(target);
    originalCellControl ||= target.matches('button[data-picker-date], button[data-picker-time-control]');
  }

  return true;
}

/** Records the focused node before the owner finishes removing it from a live popup. */
export function pickerBlurredAuthoredControl(event?: FocusEvent, popup?: HTMLElement) {
  if (!event || !popup) {
    return undefined;
  }

  const path = event.composedPath();
  const control = path[0];
  if (!(control instanceof HTMLElement)) return undefined;

  if (!path.includes(popup)) {
    return isPopupFocusWithin(popup, control) ? control : undefined;
  }
  return keepPickerEditorFocus(path, popup, false) ? undefined : control;
}
