// Connects the picker portal with the support DOM and transfers the keyboard focus when the panel is changed.
import { tick, untrack } from 'svelte';
import { createPopupContainer } from '../popup/popup-container.model.svelte.js';
import { getPopupActiveElement } from '../popup/popup.dom';
import { createPopupCssMotion } from '../popup/popup-css-motion.model.svelte';
import { connectPickerPopup } from './picker-popup.dom';
import type { DatePickerMode, DatePickerProps } from './date-picker.types';
import type { DatePickerPanel } from './picker-components.types';

interface PickerPopupContainerOptions {
  reference?: HTMLElement;
  getPopupContainer?: (trigger: HTMLElement) => HTMLElement | ShadowRoot;
  themeStyle?: string;
}

interface PickerPopupMotionOptions {
  readonly open: boolean;
  readonly shown: boolean;
  readonly name: string;
  readonly enabled: boolean;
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

interface PickerPanelFocusOptions {
  popup?: HTMLElement;
  mode: DatePickerMode;
  date: string;
  controlled: boolean;
  editor?: HTMLElement;
}

/** Translates the focus only when the previously focused cell of the current popup is removed. */
export function preservePickerPanelFocus(read: () => PickerPanelFocusOptions) {
  let previous = untrack(() => {
    const { mode, controlled } = read();
    return { mode, controlled };
  });
  let movingFrom: Element | undefined;
  $effect.pre(() => {
    const { popup, mode, controlled } = read();
    const old = previous;
    previous = { mode, controlled };
    if (!(controlled || old.controlled) || mode === old.mode || !popup) {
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

      const current = read();
      if (!popup.isConnected || current.popup !== popup || active.isConnected) {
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

/** Keeps the portal aligned until leave completes and preserves the keyed container lifetime. */
export function createPickerPopup(
  getOptions: () => PickerPopupContainerOptions, motionOptions: PickerPopupMotionOptions
) {
  let target = $state<HTMLElement | ShadowRoot>();
  let alignment: ReturnType<typeof connectPickerPopup> | undefined;
  const motion = createPopupCssMotion({
    get visible() { return motionOptions.open; },
    get hidden() { return !motionOptions.shown; },
    get name() { return motionOptions.name; },
    get enabled() { return motionOptions.enabled; },
    get alignment() { return alignment; }
  });
  const frame = $derived(motion.state);
  const present = $derived(motionOptions.open || frame.present);

  /** Updates the key only when the caller actually resolves a different portal target. */
  function resolve(trigger?: HTMLElement) {
    // Only a zero-argument getter is invoked before the root ref is available, matching rc-trigger.
    const next = getOptions().getPopupContainer!(trigger!);
    target = next;
    return next;
  }

  $effect.pre(() => {
    const { reference, getPopupContainer } = getOptions();
    if (!getPopupContainer) {
      target = undefined;
    }
    else if (motionOptions.open && !reference && !getPopupContainer.length) resolve(undefined);
  });

  const portal = createPopupContainer(() => {
    const options = getOptions();
    return {
      ...options,
      open: motionOptions.open,
      rendered: present,
      getPopupContainer: options.getPopupContainer ? resolve : undefined
    };
  });

  /** Connects one surface to the current CSS frame and releases the matching alignment. */
  function connect(
    popup: HTMLElement, root: HTMLElement,
    props: Parameters<typeof connectPickerPopup>[2],
    options: Omit<Parameters<typeof connectPickerPopup>[3], 'getMotion' | 'interactive'>
  ) {
    const current = connectPickerPopup(popup, root, props, {
      ...options,
      get interactive() { return motionOptions.open; },
      getMotion: () => frame
    });
    alignment = current;

    /** Disposes geometry after the surface or its portal is released. */
    return () => {
      if (alignment === current) alignment = undefined;
      current();
    };
  }

  return {
    portal, connect, attachMotion: motion.attach,
    get target() { return target; },
    get frame() { return frame; },
    get present() { return present; }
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

/** Author's panels and editors themselves manage the focus of their controls. */
export function keepPickerEditorFocus(
  event: PointerEvent, popup: HTMLElement | undefined, allowNestedEditors: boolean
) {
  for (const target of event.composedPath()) {
    if (target === popup) break;
    if (!(target instanceof HTMLElement)) continue;
    if (target.hasAttribute('data-picker-authored-panel')
      || allowNestedEditors
        && (target.matches('input, textarea, select') || target.isContentEditable)) {
      return false;
    }
  }
  return true;
}
