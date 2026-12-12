// Choosing a full-time movement or CSS-phase at the boundary of the transition. The panel alone
// determines the end of opening and closing Modal. The mask can finish its phase on its own.
import type { CssMotionState } from '../motion/css-motion.dom';
import type { CssMotionEvent } from '../motion/css-motion.types';
import { resolveMotionDurationExpression } from '../motion/motion-duration.dom';
import { parseCssDuration } from '../motion/motion-duration.engine';
import { createModalNamedMotion } from './modal-named-motion.dom';
import {
  getModalMousePoint, getModalPanel, getModalScrollport, getModalTransformOrigin
} from './modal-origin.dom';
import type { ModalMousePosition } from './modal.types';
import type { AliasToken } from '../theme/theme-token.types';

type ModalMotionToken = Pick<AliasToken,
  'motion' | 'motionDurationMid' | 'motionDurationSlow' | 'motionEaseOutCirc' | 'motionEaseInOutCirc'>;

export type ModalMotionPart = 'panel' | 'mask';

export interface ModalMotionSettings {
  token: ModalMotionToken;
  named: boolean;
  masked: boolean;
  forceRender: boolean;
  rootPrefix: string;
  transitionName?: string;
  maskTransitionName?: string;
  mousePosition?: ModalMousePosition | null;
}

export interface ModalMotionCallbacks {
  settled(open: boolean): void;
  paint(part: ModalMotionPart, state: CssMotionState, commit?: boolean): void;
  origin(value: string | undefined): void;
}

const hiddenPanel = { transform: 'scale(0.2)', opacity: '0' };
const shownPanel = { transform: 'scale(1)', opacity: '1' };

/** Resolves a stock duration from the dialog's effective component and provider styles. */
function readStockDuration(
  dialog: HTMLDialogElement,
  style: CSSStyleDeclaration,
  token: ModalMotionToken,
  speed: 'mid' | 'slow'
): number {
  const configured = style.getPropertyValue(`--ant-motion-duration-${speed}`).trim();
  const value = configured || (speed === 'slow' ? token.motionDurationSlow : token.motionDurationMid);
  const fallback = speed === 'slow' ? 300 : 200;
  return parseCssDuration(value) ?? resolveMotionDurationExpression(dialog, value) ?? fallback;
}

/** The built-in effects use WAAPI for the panel and the current mask surface. */
function createModalStockMotion(
  dialog: HTMLDialogElement,
  view: Window & typeof globalThis,
  reducedMotion: MediaQueryList,
  callbacks: ModalMotionCallbacks,
  getMask: () => HTMLElement | undefined
) {
  const panel = getModalPanel(dialog);
  if (!panel) {
    throw new Error('Modal requires a panel');
  }

  const surface = panel;
  let requested: boolean | undefined;
  let panelAnimation: Animation | undefined;
  const maskAnimations = new Set<Animation>();
  let revision = 0;

  /** Removes the effects and makes their pending callbacks obsolete. */
  function cancel() {
    revision++;
    panelAnimation?.cancel();
    for (const animation of maskAnimations) animation.cancel();
    panelAnimation = undefined;
    maskAnimations.clear();
  }

  /** Disabling the movement brings the current panel to the requested visibility. */
  function finish() {
    panelAnimation?.finish();
    for (const animation of maskAnimations) animation.finish();
  }

  /** When you change the system setup, you save the pending panel notification. */
  function handleReducedMotion() {
    if (reducedMotion.matches) finish();
  }

  /** The initial reversal frame is counted until the previous effect is cancelled. */
  function panelStart(open: boolean): Keyframe {
    if (open && !panelAnimation) {
      return hiddenPanel;
    }

    const { transform, opacity } = view.getComputedStyle(surface);
    return { transform, opacity };
  }

  /** Считывает прозрачность обеих поверхностей при возможной смене проекции. */
  function maskStarts(open: boolean, masked: boolean) {
    const surfaces: { node: HTMLElement; pseudoElement?: '::backdrop'; opacity: string }[] = [];
    if (!masked) return surfaces;

    const local = dialog.hasAttribute('data-ant-modal-local-mask');
    const mask = getMask();
    const surface = mask && (local || mask.hasAttribute('data-ant-modal-mask')) ? mask : undefined;
    if (surface) surfaces.push({ node: surface, opacity: readOpacity(surface) });

    const native = (!surface || local)
      && dialog.matches(':modal') && 'pseudoElement' in view.KeyframeEffect.prototype;
    if (native) {
      const opacity = readOpacity(dialog, '::backdrop');
      surfaces.push({ node: dialog, pseudoElement: '::backdrop', opacity });
    }

    return surfaces;

    /** При первом открытии fade начинается с прозрачной маски. */
    function readOpacity(node: HTMLElement, pseudoElement?: string) {
      return open && !maskAnimations.size ? '0' : view.getComputedStyle(node, pseudoElement).opacity;
    }
  }

  /** Removes fill masks after your own transition, even if the panel is still moving. */
  function animateMask(mask: ReturnType<typeof maskStarts>[number], duration: number, open: boolean) {
    const animation = mask.node.animate([{ opacity: mask.opacity }, { opacity: open ? 1 : 0 }], {
      duration,
      pseudoElement: mask.pseudoElement,
      fill: 'both'
    });
    maskAnimations.add(animation);

    /** The old effect does not clear the mask of the new transition. */
    function release() {
      if (maskAnimations.delete(animation)) animation.cancel();
    }

    void animation.finished.then(release, release);
  }

  /** Schedules only the most recently requested transition. The mask does not delay the panel callback. */
  function sync(open: boolean, options: ModalMotionSettings) {
    const { token, masked, mousePosition } = options;
    const enabled = token.motion !== false && !reducedMotion.matches;
    if (requested === open) {
      if (!enabled) finish();
      return;
    }

    const style = view.getComputedStyle(dialog);
    const maskDuration = enabled ? readStockDuration(dialog, style, token, 'mid') : 0;
    const panelDuration = enabled && open
      ? readStockDuration(dialog, style, token, 'slow') : maskDuration;
    const from = enabled && panelDuration > 0 ? panelStart(open) : undefined;
    const masks = enabled && maskDuration > 0 ? maskStarts(open, masked) : [];
    cancel();
    if (open) {
      const point = getModalMousePoint(dialog.ownerDocument, mousePosition);
      callbacks.origin(getModalTransformOrigin(surface, point));
    }
    requested = open;
    const current = revision;

    /** Finishes the phase after DOM update or the end of the animation of the current revision. */
    function settle() {
      if (current === revision) {
        panelAnimation?.cancel();
        panelAnimation = undefined;
        callbacks.settled(open);
      }
    }

    for (const mask of masks) animateMask(mask, maskDuration, open);
    if (!from) {
      queueMicrotask(settle);
      return;
    }

    const animation = surface.animate([from, open ? shownPanel : hiddenPanel], {
      duration: panelDuration,
      easing: open ? token.motionEaseOutCirc : token.motionEaseInOutCirc,
      fill: 'both'
    });
    panelAnimation = animation;
    // Exterior elimination of the effect completes visibility. The reversal has already changed the audit.
    void animation.finished.then(settle, settle);
  }

  reducedMotion.addEventListener('change', handleReducedMotion);
  return {
    sync,
    /** Removes the browser listener and cancels the pending completion. */
    destroy() {
      cancel();
      reducedMotion.removeEventListener('change', handleReducedMotion);
    }
  };
}

/** When changing the mode, it cancels the old engine to the launch of the new phase. */
export function createModalMotion(dialog: HTMLDialogElement, callbacks: ModalMotionCallbacks) {
  const documentView = dialog.ownerDocument.defaultView;
  if (!documentView) {
    throw new Error('Modal requires an active document');
  }
  const view = documentView;
  const reducedMotion = view.matchMedia('(prefers-reduced-motion: reduce)');
  type Driver = { named: true; connection: ReturnType<typeof createModalNamedMotion> }
    | { named: false; connection: ReturnType<typeof createModalStockMotion> };
  let driver: Driver | undefined;
  let requested: boolean | undefined;

  /** A mask with a custom z-index stays inside its layer. */
  function getMask() {
    const selector = ':scope > [data-ant-modal-backdrop], :scope > [data-ant-modal-mask-layer] > [data-ant-modal-backdrop]';
    return getModalScrollport(dialog)?.querySelector<HTMLElement>(selector) ?? undefined;
  }

  /** Identifies closes that can leave the panel animating under its current attachment. */
  function canAnimateClose(options: ModalMotionSettings) {
    if (options.token.motion === false || reducedMotion.matches) {
      return false;
    }
    if (options.named) {
      return options.transitionName !== '';
    }
    const style = view.getComputedStyle(dialog);
    return readStockDuration(dialog, style, options.token, 'mid') > 0;
  }

  /** A new set of names in open Modal applies to the next change of visibility. */
  function sync(open: boolean, options: ModalMotionSettings) {
    if (!driver || (requested !== open && driver.named !== options.named)) {
      driver?.connection.destroy();
      if (options.named) {
        const connection = createModalNamedMotion(
          dialog, view, reducedMotion, requested, callbacks, getMask
        );
        driver = { named: true, connection };
      }
      else {
        const connection = createModalStockMotion(dialog, view, reducedMotion, callbacks, getMask);
        driver = { named: false, connection };
      }
    }
    requested = open;
    driver.connection.sync(open, options);
  }

  /** Native closure cancels the panel. The named mask can stay in leave. */
  function closed() {
    if (!driver?.named || requested !== false) {
      driver?.connection.destroy();
      driver = undefined;
    }
    requested = false;
  }

  /** Dismantling the hidden panel resets its history appear/enter. */
  function reset() {
    driver?.connection.destroy();
    driver = undefined;
    requested = undefined;
  }

  return {
    sync,
    closed,
    reset,
    canAnimateClose,
    /** Events CSS only processes the current named transition. */
    end(part: ModalMotionPart, event: CssMotionEvent) {
      if (driver?.named) driver.connection.end(part, event);
    }
  };
}
