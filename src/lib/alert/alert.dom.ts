// Manages completion of Alert dismissal. Coordinates WAAPI, reduced motion, and node removal by the
// calling component.
import { readMotionDuration } from '../motion/motion-duration.dom';

export { focusAfterNotice as focusAfterAlert } from '../notice/notice.dom';

// Captures geometry and styles before changing height. Returns a dismissal cancellation callback
// for the component lifecycle.
export function closeAlert(root: HTMLElement, enabled: boolean, onHidden: () => void) {
  const view = root.ownerDocument.defaultView!;
  const reducedMotion = view.matchMedia('(prefers-reduced-motion: reduce)');
  const style = view.getComputedStyle(root);
  const duration = enabled && !reducedMotion.matches
    ? readMotionDuration(root, style.getPropertyValue('--ant-motion-duration-slow'), 300) : 0;
  let motion: Animation | undefined;
  let disposed = false;

  // Detaches the media listener and cancels the current animation, including its retained end styles.
  function dispose() {
    disposed = true;
    reducedMotion.removeEventListener('change', handleReducedMotion);
    motion?.cancel();
    motion = undefined;
  }

  // Releases resources before notifying the component once that it is hidden.
  function finish() {
    if (disposed) {
      return;
    }

    dispose();
    onHidden();
  }

  // Finishes a running animation when reduced motion is enabled.
  function handleReducedMotion() {
    if (reducedMotion.matches)
      motion?.finish();
  }

  if (duration === 0) {
    finish();
  }
  else {
    reducedMotion.addEventListener('change', handleReducedMotion);
    motion = root.animate([
      {
        height: `${root.getBoundingClientRect().height}px`,
        minHeight: '0px',
        opacity: style.opacity,
        paddingTop: style.paddingTop,
        paddingBottom: style.paddingBottom,
        marginTop: style.marginTop,
        marginBottom: style.marginBottom,
        borderTopWidth: style.borderTopWidth,
        borderBottomWidth: style.borderBottomWidth
      },
      {
        height: '0px',
        minHeight: '0px',
        opacity: 0,
        paddingTop: '0px',
        paddingBottom: '0px',
        marginTop: '0px',
        marginBottom: '0px',
        borderTopWidth: '0px',
        borderBottomWidth: '0px'
      }
    ], {
      duration,
      easing: style.getPropertyValue('--ant-motion-ease-in-out-circ').trim()
        || 'cubic-bezier(0.78, 0.14, 0.15, 0.86)',
      fill: 'both'
    });
    void motion.finished.then(finish, () => { });
  }

  return dispose;
}
