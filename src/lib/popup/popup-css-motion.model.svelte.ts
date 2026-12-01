// Connects the retained popup's motion to its current alignment and cancels work on detach.
import { flushSync, tick, untrack } from 'svelte';
import { connectPopupCssMotion, type PopupCssMotionState } from './popup-css-motion.dom';

interface PopupCssMotionOptions {
  readonly visible: boolean;
  readonly name: string;
  readonly enabled: boolean;
  readonly hidden?: boolean;
  readonly alignment?: { refreshFrame(): void; forceAlign(): void };
}

/** Shares rc-motion phase and attachment state between popup owners. */
export function createPopupCssMotion(options: PopupCssMotionOptions) {
  let state = $state.raw<PopupCssMotionState>({
    revision: 0, running: false, present: false, renderReady: true
  });
  let controller: ReturnType<typeof connectPopupCssMotion> | undefined;
  // Owners that release their node after leave still reopen with enter.
  let opened = false;

  $effect(() => {
    if (state.status !== 'leave' || !options.hidden) {
      return;
    }

    const current = controller;
    const motionRevision = state.revision;
    queueMicrotask(() => {
      if (controller === current && !options.visible && options.hidden) {
        current?.finishHiddenLeave(motionRevision);
      }
    });
  });

  /** Retains one controller across opening and closing while the popup node is mounted. */
  function attach(node: HTMLElement) {
    const current = connectPopupCssMotion(node, {
      previouslyOpened: opened,
      /** Publish the CSS phase before projecting its coordinates in the same frame. */
      publish(next, commit) {
        state = next;
        if (commit) flushSync();
        queueMicrotask(() => {
          if (controller === current) options.alignment?.refreshFrame();
        });
      },
      /** Wait for the phase markup before measuring an appearing or entering surface. */
      async prepare() {
        await tick();
        if (controller === current) options.alignment?.forceAlign();
        await Promise.resolve();
      },
      /** Resumes geometry updates when an opening phase settles. */
      visibleChanged(visible) {
        if (visible) options.alignment?.forceAlign();
      }
    });
    controller = current;

    $effect(() => {
      const { visible, name, enabled } = options;
      untrack(() => {
        current.sync(visible, name, enabled);
        opened ||= visible;
      });
    });

    /** Drops queued frames and listeners owned by this specific node. */
    return () => {
      current.destroy();
      if (controller === current) controller = undefined;
    };
  }

  return {
    attach,
    /** Exposes the controller that owns the active animation end event. */
    get current() { return controller; },
    /** Supplies the phase classes and rendered visibility for this owner. */
    get state() { return state; }
  };
}
