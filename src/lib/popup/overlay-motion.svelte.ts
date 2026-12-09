// Connects phases CSSMotion with native popover. Closed content is withheld until notified to the
// owner, and changing the open or destroying the component cancels the outdated notification.
import { tick } from 'svelte';
import { on } from 'svelte/events';
import { useCssMotion } from '../motion/css-motion.svelte';
import type { CssMotionConfig, CssMotionEvent } from '../motion/css-motion.types';
import { inlineStyleText } from '../style/inline-style-layers.engine';
import type { PopupSurfaceOverrides } from './popup-surface.types';

interface OverlayMotionInput {
  visible: boolean;
  forceRender: boolean;
  enabled: boolean;
  defaultName?: string;
  customName?: string;
  surface?: Pick<PopupSurfaceOverrides, 'popupMotion' | 'autoDestroy'>;
  hiddenClassName?: string;
  destroyOnHidden?: boolean;
  background?: boolean;
  preparePosition?: () => void;
  afterOpenChange?: (open: boolean) => void;
}

/** Keeps trigger geometry and the native layer above the CSSMotion phase controller. */
export function useOverlayMotion(
  getPopup: () => HTMLElement | undefined,
  getInput: () => OverlayMotionInput
) {
  let reduced = $state(false);
  let visited = $state(false);
  let opened = $state(false);
  let retained = $state(false);
  let change = $state.raw<{ visible: boolean }>();
  let notified: typeof change;

  $effect(() => {
    const view = getMotionOwner()?.ownerDocument.defaultView;
    if (!view) {
      return;
    }

    const media = view.matchMedia('(prefers-reduced-motion: reduce)');

    // Changing the setting is also valid for the phase already started.
    function update() {
      reduced = media.matches;
    }

    update();
    return on(media, 'change', update);
  });

  const direct = $derived.by(() => {
    const { surface } = getInput();
    return surface !== undefined && Object.hasOwn(surface, 'popupMotion');
  });
  const options = $derived(direct ? getInput().surface?.popupMotion : undefined);
  const config = $derived.by<CssMotionConfig>(() => {
    const { background, defaultName, customName, preparePosition } = getInput();
    if (!direct) {
      const motionName = typeof customName === 'string' ? customName : defaultName;
      return { motionName, motionDeadline: 1000 };
    }

    return {
      ...options,
      // The foreground's open preparation belongs to alignment. The background uses authored hooks.
      onAppearPrepare: background ? options?.onAppearPrepare : preparePosition,
      onEnterPrepare: background ? options?.onEnterPrepare : preparePosition,
      onVisibleChanged: undefined
    };
  });
  const motionName = $derived(config.motionName);
  const builtIn = $derived(motionName !== undefined && motionName === getInput().defaultName);
  const motion = useCssMotion(getMotionOwner, getPopup, () => {
    const { destroyOnHidden, enabled, forceRender, surface, visible } = getInput();
    const usesTriggerLifetime = direct || Boolean(surface && Object.hasOwn(surface, 'autoDestroy'));
    // A disposed Trigger portal mounts CSSMotion again. The native shell survives that reset.
    const inactive = usesTriggerLifetime && destroyOnHidden && !forceRender && !visible && !retained;
    return {
      motion: config,
      present: true,
      visible,
      enabled: enabled && !reduced,
      inactive,
      forced: !usesTriggerLifetime && forceRender,
      settleWithoutAnimation: !direct && builtIn
    };
  });

  $effect.pre(() => {
    const { background, visible, forceRender } = getInput();
    if ((motionName || direct || background) && (visible || forceRender)) {
      visited = true;
    }
    if (visible === (change?.visible ?? false)) {
      return;
    }

    change = { visible };
    if (visible) {
      retained = true;
      opened = true;
    }
  });

  const closed = $derived.by(() => {
    const { destroyOnHidden, forceRender, hiddenClassName, visible } = getInput();
    if (!direct || visible || retained || motion.state.phase) {
      return { renderContent: true };
    }
    if (!forceRender && (!opened || destroyOnHidden)) {
      return { renderContent: false };
    }

    const forced = options && Object.hasOwn(options, 'forceRender')
      ? options.forceRender : forceRender;
    const remove = options && Object.hasOwn(options, 'removeOnLeave')
      ? options.removeOnLeave ?? true : false;
    const hiddenClass = options && Object.hasOwn(options, 'leavedClassName')
      ? options.leavedClassName : hiddenClassName;
    return {
      renderContent: Boolean(forced || !remove && (opened || !hiddenClass)),
      className: !remove && opened ? hiddenClass : undefined
    };
  });

  $effect(() => {
    const current = change;
    if (!getPopup() || !current || current === notified || motion.state.phase) {
      return;
    }

    let active = true;
    // At first Svelte closes the native popover. Snippet is still available from ref to callback.
    void tick().then(() => {
      if (!active || current !== change) {
        return;
      }

      const { background, visible, afterOpenChange } = getInput();
      if (visible !== current.visible || motion.state.phase) {
        return;
      }

      notified = current;
      try {
        if (!background) {
          options?.onVisibleChanged?.(visible);
        }
        afterOpenChange?.(visible);
      }
      finally {
        if (!visible && current === change) retained = false;
      }
    });

    return () => { active = false; };
  });

  // Creates a browser controller at the first display or preliminary render.
  function getMotionOwner() {
    return visited ? getPopup() : undefined;
  }

  return {
    // Leave keeps surfaces in the top layer until the end of the movement.
    get leaving() { return retained && motion.state.phase === 'leave'; },
    // The content is experiencing the removal of the top layer until the callback is completed.
    get retained() { return retained; },
    // The classes are compatible with custom rules for motionName.
    get className() { return motion.state.className ?? closed.className; },
    // The native shell stays mounted when the direct configuration removes the body.
    get renderContent() { return closed.renderContent; },
    get style() { return motion.state.style; },
    get direct() { return direct; },
    // The Source recipe is set up only for the built-in name.
    get zoom() {
      const { phase, step } = motion.state;
      return builtIn && phase && step ? `${phase}-${step}` : undefined;
    },
    // The following align uses the layout without scale and preserves the selected edge.
    get pauseAlignment() {
      return motion.state.step === 'active' || motion.state.phase === 'leave';
    },
    // CSSMotion filters the events of the descendants and at the same time removes the deadline.
    end(event: CssMotionEvent) { motion.end(event); }
  };
}

/** Places phase styles below the final box model, layer and author styles. */
export function getPopupMotionStyle(style: string | undefined, zIndex: number | undefined) {
  return style ? inlineStyleText(style, { boxSizing: 'border-box', zIndex }) : undefined;
}
