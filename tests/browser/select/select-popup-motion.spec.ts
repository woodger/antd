import type { ElementHandle } from '@playwright/test';
import reference from '../../reference/ant-design-select-popup-motion-reference.json' with { type: 'json' };
import { selectMotionActions, selectMotionCases } from '../fixtures/select-popup-motion-cases';
import { actSelectPopupMotion } from '../select-popup-motion-driver';
import { readSelectMotionInput, readSelectPopupMotion } from '../select-popup-motion-metrics';
import {
  advanceTreeSelectMotionFrames, installTreeSelectMotionClock
} from '../tree-select-motion-metrics';
import { expect, test } from '../test';

type MotionFrame = typeof reference.cases[number]['steps'][number];

/** Applies the native popup's final disposal and fixed-surface CSS projection. */
function nativeMotionState(state: MotionFrame['motion'], removeAfterLeave: boolean) {
  if (removeAfterLeave && !state.visible && state.expanded === 'false') {
    return { ...state, phases: null, pointerEvents: null, draft: undefined };
  }

  // The unedited Svelte defaultValue starts with the caret at the beginning.
  const draft = state.draft?.value === 'Initial draft'
    ? { ...state.draft, selection: [0, 0] } : state.draft;
  const effects = state.effects.map(effect => {
    // A transform transition projected onto the top layer keeps a WAAPI clock.
    if (effect.kind === 'CSSTransition' && effect.property === 'transform') {
      return { ...effect, kind: 'Animation', property: null };
    }

    const name = effect.name?.replace(/^css-[a-z0-9]+-(?=ant(?:Slide|Move))/, '') ?? null;
    return { ...effect, name };
  });
  return { ...state, draft, effects };
}

test.use({ viewport: reference.viewport });

for (const sample of selectMotionCases) {
  test(`Select family popup matches pinned motion for ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(entry => entry.name === sample.name);
    if (!expected) {
      throw new Error(`Missing Select motion capture for ${sample.name}`);
    }

    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto(`/?fixture=select-popup-motion&motion=${sample.name}`);
    await expect(page.locator('[data-select-motion-case]')).toHaveCount(1);
    await page.evaluate(advanceTreeSelectMotionFrames, 0);

    const popup = page.locator('.motion-audit-popup');
    const draft = popup.locator('[data-motion-draft]');
    const removeAfterLeave = sample.family === 'select' && !sample.draft;
    let firstPopup: ElementHandle<HTMLElement | SVGElement> | undefined;
    let renderedPopup: ElementHandle<HTMLElement | SVGElement> | undefined;
    let firstDraft: ElementHandle<HTMLElement | SVGElement> | undefined;

    /** Checks the frame together with its editor and the lifetime of the original nodes. */
    async function checkFrame(frame: MotionFrame, action: string) {
      const motion = await page.evaluate(readSelectPopupMotion, 'select' as const);
      expect(motion, action).toEqual(nativeMotionState(frame.motion, removeAfterLeave));
      expect(await page.evaluate(readSelectMotionInput), action).toEqual(frame.input);

      if (motion.phases === null) {
        renderedPopup = undefined;
        return;
      }

      if (!renderedPopup) {
        renderedPopup = await popup.elementHandle();
        if (firstPopup) {
          expect(await popup.evaluate((node, first) => node === first, firstPopup), action)
            .toBe(false);
        }
        else firstPopup = renderedPopup;
      }
      expect(await popup.evaluate((node, mounted) => node === mounted, renderedPopup), action)
        .toBe(frame.samePopup);
      if (motion.draft) {
        firstDraft ??= await draft.elementHandle();
        expect(await draft.evaluate((node, first) => node === first, firstDraft), action)
          .toBe(true);
      }
    }

    await checkFrame(expected.initial, 'initial frame');
    const actions = selectMotionActions(sample);
    expect(expected.steps).toHaveLength(actions.length);
    for (const [index, action] of actions.entries()) {
      await actSelectPopupMotion(page, 'select', action);
      await page.evaluate(advanceTreeSelectMotionFrames, 0);
      await checkFrame(expected.steps[index], `${index} ${JSON.stringify(action)}`);
    }
  });
}
