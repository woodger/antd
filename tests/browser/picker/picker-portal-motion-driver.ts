import type { Page } from '@playwright/test';
import { readPickerPortalGeometry } from '../picker-portal-metrics.ts';
import { advanceTreeSelectMotionFrames, setTreeSelectMotionTime }
  from '../tree-select-motion-metrics.ts';

export const pickerPortalMotionProfiles = [
  { sample: 'date-scale', name: 'author-fade', end: 'animationend' },
  { sample: 'range-rotation', name: 'author-fade', end: 'animationend' },
  { sample: 'time-scale', name: 'author-dissolve', end: 'transitionend' },
  { sample: 'time-range-rtl', name: 'author-dissolve', end: 'transitionend' }
] as const;

export type PickerPortalMotionProfile = (typeof pickerPortalMotionProfiles)[number];

export const pickerPortalMotionCss = `
  @keyframes picker-author-appear {
    from { opacity: .25; }
    to { opacity: 1; }
  }
  @keyframes picker-author-leave {
    from { opacity: 1; }
    to { opacity: .25; }
  }
  .motion-audit-popup.author-fade-appear-active,
  .motion-audit-popup.author-fade-enter-active {
    animation: picker-author-appear 240ms linear both;
  }
  .motion-audit-popup.author-fade-leave-active,
  .motion-audit-popup.author-dissolve-leave-active {
    animation: picker-author-leave 240ms linear both;
  }
  .motion-audit-popup.author-dissolve-appear-start,
  .motion-audit-popup.author-dissolve-enter-start {
    opacity: .25;
  }
  .motion-audit-popup.author-dissolve-appear-active,
  .motion-audit-popup.author-dissolve-enter-active {
    opacity: 1;
    transition: opacity 240ms linear;
  }
`;

/** Measures the same panel and CSS effect as it opens, settles and leaves. */
export async function observePickerPortalMotion(page: Page, profile: PickerPortalMotionProfile) {
  const editors = page.locator('.picker-portal-stage .ant-picker input');
  const editor = profile.sample === 'time-range-rtl' ? editors.last() : editors.first();
  const panel = page.locator('.picker-portal-target > .motion-audit-popup');
  await editor.click();
  await page.evaluate(advanceTreeSelectMotionFrames, 10);
  const original = await panel.elementHandle();

  /** Reads geometry along with the authored opacity, motion phase and retained node identity. */
  async function readFrame() {
    const geometry = await page.evaluate(readPickerPortalGeometry);
    const state = await panel.evaluate((element, before) => {
      const css = getComputedStyle(element);
      return {
        opacity: Number(css.opacity),
        phase: Array.from(element.classList).find(name => /-(appear|enter|leave)-active$/.test(name))
          ?? null,
        samePanel: element === before
      };
    }, original);
    if (!geometry) throw new Error('Missing Picker portal geometry during ' + JSON.stringify(state));
    return { geometry, ...state };
  }

  /** Completes the native CSS effect without waiting for an uncontrolled wall clock. */
  async function finish(event: 'animationend' | 'transitionend') {
    await page.evaluate(setTreeSelectMotionTime, 239.9);
    await panel.dispatchEvent(event, { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 8);
  }

  /** Flushes layout notifications while the authored effect is paused at its midpoint. */
  async function motionFrame() {
    await page.evaluate(setTreeSelectMotionTime, 120);
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    return readFrame();
  }

  try {
    const opening = await motionFrame();
    await finish(profile.end);
    const settled = await readFrame();
    await editor.press('Escape');
    await page.evaluate(advanceTreeSelectMotionFrames, 10);
    const leaving = await motionFrame();
    await finish('animationend');
    const hidden = await panel.evaluate((element, before) => ({
      samePanel: element === before,
      hidden: (element as HTMLElement).hidden || getComputedStyle(element).display === 'none'
    }), original);
    return { opening, settled, leaving, hidden };
  }
  finally {
    await original.dispose();
  }
}
