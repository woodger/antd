import type { Page } from '@playwright/test';
import { colorPickerMotionReference as reference } from '../../reference/color-picker-motion-reference';
import { captureColorPickerMotion } from '../color-picker-motion-driver';
import { colorPickerMotionCases } from '../fixtures/color-picker-motion-cases';
import { advanceTreeSelectMotionFrames, installTreeSelectMotionClock } from '../tree-select-motion-metrics';
import { expect, test } from '../test';

test.use({ viewport: reference.viewport });

/** Mounts one case with real CSS effects paused on the public animation timeline. */
async function selectCase(page: Page, name: string) {
  await page.addInitScript(installTreeSelectMotionClock);
  await page.goto(`/?fixture=color-picker-motion&motion=${name}`);
  await expect(page.locator('[data-color-motion-trigger]')).toBeVisible();
}

for (const sample of colorPickerMotionCases) {
  test(`ColorPicker follows the pinned popup motion for ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(entry => entry.profile === sample.name);
    if (!expected) {
      throw Error(`Missing ColorPicker motion reference for ${sample.name}`);
    }

    await selectCase(page, sample.name);
    const frames = await captureColorPickerMotion(page, sample);
    expect(frames.map(frame => frame.step)).toEqual(expected.frames.map(frame => frame.step));
    let openedAt: (string | undefined)[] | null = null;

    for (const [index, { step, state }] of frames.entries()) {
      const source = expected.frames[index].state;
      const effect = source.effect.map(item => ({
        ...item,
        name: item.name?.replace(/^css-\w+-antZoomBig(In|Out)$/, (_, direction: string) =>
          `ant-overlay-zoom-${direction.toLowerCase()}`) ?? null
      }));
      const leaving = source.phases.some(name => name.endsWith('-leave'));
      // The untouched native input starts with a zero caret. An edited draft keeps its selection.
      const draft = source.draft?.value === 'Initial draft'
        ? { ...source.draft, selection: [0, 0] } : source.draft;
      const label = `${sample.name} ${step}`;

      expect(state, label).toMatchObject({
        // The native popover keeps its server shell when destroyOnHidden removes the payload.
        node: 1,
        visible: source.visible,
        phases: source.phases,
        effect,
        scale: source.scale,
        opacity: source.opacity,
        portal: source.portal,
        inert: source.visible ? leaving : null,
        draft,
        requests: source.requests
      });

      if (step === 'appear' || step === 'enter') openedAt = state.position;
      if (state.visible) expect(state.position, label).toEqual(openedAt);
    }
  });
}

test('ColorPicker moves focus out of the leaving panel and waits to destroy its contents',
  async ({ page }) => {
    await selectCase(page, 'destroy');
    const trigger = page.locator('[data-color-motion-trigger]');
    const popup = page.locator('.motion-audit-popup');
    const draft = popup.getByRole('textbox', { name: 'Palette draft' });
    await trigger.click();
    await page.evaluate(advanceTreeSelectMotionFrames, 8);
    await popup.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    await draft.focus();

    await page.keyboard.press('Escape');
    await page.evaluate(advanceTreeSelectMotionFrames, 8);

    await expect(trigger).toBeFocused();
    await expect(popup).toHaveAttribute('inert', '');
    await expect(popup).toHaveClass(/ant-zoom-big-leave-active/);
    await expect(popup.locator('[data-color-motion-draft]')).toHaveCount(1);

    await popup.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);

    await expect(popup).toBeHidden();
    await expect(popup.locator('[data-color-motion-draft]')).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

test('ColorPicker releases the hidden payload without animation when reduced motion is requested',
  async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await selectCase(page, 'destroy');
    const frames = await captureColorPickerMotion(page, { name: 'destroy', destroy: true, motion: false });

    expect(frames.every(frame => !frame.state.effect.length && !frame.state.phases.length)).toBe(true);
    expect(frames.at(-1)?.state).toMatchObject({ visible: false, draft: null, requests: [true, false, true, false] });
  });
