// Shares Ant Design's height and opacity transition between inline lists and panels.
import type { CssMotionConfig } from './css-motion.types';

/** Supplies the Source height measurements and the fallback for a missing transition end. */
export function getCollapseHeightMotion(name: string, motionAppear: boolean): CssMotionConfig {
  return {
    motionName: name,
    motionAppear,
    motionDeadline: 500,
    onAppearStart: collapsedStyle,
    onEnterStart: collapsedStyle,
    onAppearActive: expandedStyle,
    onEnterActive: expandedStyle,
    onLeaveStart: leavingStyle,
    onLeaveActive: collapsedStyle,
    onAppearEnd: stopCollapse,
    onEnterEnd: stopCollapse,
    onLeaveEnd: stopCollapse
  };
}

/** Starts opening and completes closing at a clipped height. */
function collapsedStyle() {
  return { height: 0, opacity: 0 };
}

/** Measures the natural content height while the current frame clips the surface. */
function expandedStyle(element: HTMLElement) {
  return { height: element.scrollHeight, opacity: 1 };
}

/** Starts closing from the height currently displayed, including after an interruption. */
function leavingStyle(element: HTMLElement) {
  return { height: element.offsetHeight };
}

/** Waits for height when opacity finishes first. */
const stopCollapse: NonNullable<CssMotionConfig['onLeaveEnd']> = (_element, event) =>
  'deadline' in event || 'propertyName' in event && event.propertyName === 'height';
