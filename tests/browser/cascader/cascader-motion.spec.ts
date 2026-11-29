import type { ElementHandle } from '@playwright/test';
import reference from '../../reference/ant-design-cascader-motion-reference.json' with { type: 'json' };
import { actSelectPopupMotion, selectPopupMotionActions } from '../select-popup-motion-driver';
import { readSelectPopupMotion } from '../select-popup-motion-metrics';
import { cascaderMotionCases } from '../fixtures/cascader-motion-cases';
import {
  advanceTreeSelectMotionFrames, installTreeSelectMotionClock
} from '../tree-select-motion-metrics';
import { expect, test } from '../test';

type MotionState = typeof reference.cases[number]['steps'][number];

/** Expresses the Source effects in the Native popup's CSS frame. */
function nativeMotionState(state: MotionState) {
  // The unedited native defaultValue starts with the caret at the start of the input.
  const draft = state.draft?.value === 'Initial draft'
    ? { ...state.draft, selection: [0, 0] } : state.draft;
  return {
    ...state,
    draft,
    effects: state.effects.map(effect => {
      // A transform transition hidden by the native placement projection keeps a WAAPI clock.
      if (effect.kind === 'CSSTransition' && effect.property === 'transform') {
        return { ...effect, kind: 'Animation', property: null };
      }

      const name = effect.name?.replace(/^css-[a-z0-9]+-(?=ant(?:Slide|Move))/, '') ?? null;
      return { ...effect, name };
    })
  };
}

test.use({ viewport: { width: 1100, height: 720 } });

for (const sample of cascaderMotionCases) {
  test(`Cascader popup motion matches the pinned ${sample.name} phases`, async ({ page }) => {
    const expected = reference.cases.find(entry => entry.name === sample.name);
    if (!expected) {
      throw new Error(`Missing Cascader motion capture for ${sample.name}`);
    }

    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto(`/?fixture=cascader-motion&motion=${sample.name}`);
    await expect(page.locator('[data-cascader-motion-case]')).toHaveCount(1);
    await page.evaluate(advanceTreeSelectMotionFrames, 0);
    expect(await page.evaluate(readSelectPopupMotion, 'cascader' as const))
      .toEqual(nativeMotionState(expected.initial));

    const popup = page.locator('.motion-audit-popup');
    const draft = popup.locator('[data-motion-draft]');
    let originalPopup: ElementHandle<HTMLElement | SVGElement> | undefined;
    let originalDraft: ElementHandle<HTMLElement | SVGElement> | undefined;
    const actions = selectPopupMotionActions(sample);
    expect(expected.steps).toHaveLength(actions.length);

    for (const [index, action] of actions.entries()) {
      await actSelectPopupMotion(page, 'cascader', action);
      await page.evaluate(advanceTreeSelectMotionFrames, 0);

      const actual = await page.evaluate(readSelectPopupMotion, 'cascader' as const);
      expect(actual, `${index} ${JSON.stringify(action)}`)
        .toEqual(nativeMotionState(expected.steps[index]));

      if (sample.repeat && actual.draft) {
        originalPopup ??= await popup.elementHandle();
        originalDraft ??= await draft.elementHandle();
        expect(await popup.evaluate((node, original) => node === original, originalPopup))
          .toBe(true);
        expect(await draft.evaluate((node, original) => node === original, originalDraft))
          .toBe(true);
      }
    }
  });
}

test('Cascader keeps a closed popup hidden after its trigger becomes visible again', async ({
  page
}) => {
  await page.addInitScript(installTreeSelectMotionClock);
  await page.goto('/?fixture=cascader-motion&motion=custom');
  const anchor = page.locator('.motion-anchor');
  const popup = page.locator('.motion-audit-popup');
  await actSelectPopupMotion(page, 'cascader', { type: 'open' });
  await page.evaluate(advanceTreeSelectMotionFrames, 6);
  await actSelectPopupMotion(page, 'cascader', { type: 'end', target: 'popup', event: 'animationend' });
  await page.evaluate(advanceTreeSelectMotionFrames, 4);
  await expect(popup).toBeVisible();

  await anchor.evaluate((node: HTMLElement) => { node.hidden = true; });
  await page.evaluate(advanceTreeSelectMotionFrames, 1);
  await expect(popup).toBeHidden();
  await actSelectPopupMotion(page, 'cascader', { type: 'close' });
  await page.evaluate(advanceTreeSelectMotionFrames, 0);
  await anchor.evaluate((node: HTMLElement) => { node.hidden = false; });
  await page.evaluate(advanceTreeSelectMotionFrames, 4);

  await expect(popup).toBeHidden();
  await expect(page.getByRole('combobox', { name: 'Cascader motion' }))
    .toHaveAttribute('aria-expanded', 'false');

  await actSelectPopupMotion(page, 'cascader', { type: 'open' });
  await page.evaluate(advanceTreeSelectMotionFrames, 6);

  await expect(popup).toHaveClass(/audit-cascader-enter-active/);
});
