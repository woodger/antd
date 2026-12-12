// FloatButton animates one node at a time. Each transition has a revision so a canceled exit
// cannot remove the node after a subsequent enter.
import { readMotionDuration } from '../motion/motion-duration.dom';

// Drive the group transition in the node's own window and return its motion controls.
export function createFloatButtonMotion(
  node: Element,
  menu: boolean,
  remove: () => void,
  initialTarget?: boolean,
  getRootPrefix: () => string = () => 'ant'
) {
  const view = node.ownerDocument.defaultView!;
  const reduced = view.matchMedia('(prefers-reduced-motion: reduce)');
  let active = true;
  let target = initialTarget;
  let animation: Animation | undefined;
  let revision = 0;
  // Cancels the retention of the styles of the current animation and disables its completion.
  function cancel() {
    revision++;
    animation?.cancel();
    animation = undefined;
  }
  // Finishes the current movement when the reduced motion is switched on.
  function reduce() {
    if (reduced.matches)
      animation?.finish();
  }
  reduced.addEventListener('change', reduce);
  return {
    // When changing the direction retains the current calculated styles, and after leaving causes remove.
    sync(visible: boolean, motionEnabled: boolean) {
      if (!active) {
        return;
      }
      if (target === visible) {
        if (!visible && !animation)
          remove();
        return;
      }
      target = visible;
      const style = view.getComputedStyle(node);
      const from = animation ? {
        opacity: style.opacity,
        ...(menu ? { transform: style.transform } : {})
      } : undefined;
      cancel();
      const durationProperty = menu ? '--ant-motion-duration-slow' : '--ant-motion-duration-mid';
      const defaultDuration = menu ? 300 : 200;
      // The provider can disable motion even when a component or style supplies a duration.
      const duration = motionEnabled && !reduced.matches
        ? readMotionDuration(node, style.getPropertyValue(durationProperty), defaultDuration) : 0;
      if (!duration) {
        if (!visible)
          remove();
        return;
      }
      const shift = menu
        ? style.getPropertyValue(`--${getRootPrefix().replace(/\./g, '')}-float-btn-list-transform-start`).trim()
        || 'translate(0,40px)'
        : 'none';
      const current = revision;
      animation = node.animate([
        from ?? {
          opacity: visible ? '0' : '1',
          ...(menu ? { transform: visible ? shift : 'none' } : {})
        },
        {
          opacity: visible ? '1' : '0',
          ...(menu ? { transform: visible ? 'none' : shift } : {})
        }
      ], { duration, easing: menu ? 'ease' : 'linear', fill: 'both' });
      void animation.finished.then(() => {
        if (!active || revision !== current) {
          return;
        }
        cancel();
        if (!visible)
          remove();
      }, () => { });
    },
    // Removes the media listener and cancels the movement when the node is destroyed.
    destroy() {
      active = false;
      cancel();
      reduced.removeEventListener('change', reduce);
    }
  };
}
