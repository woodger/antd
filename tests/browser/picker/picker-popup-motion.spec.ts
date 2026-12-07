import type { ElementHandle } from '@playwright/test';
import reference from '../../reference/ant-design-picker-popup-motion-reference.json' with { type: 'json' };
import { pickerMotionActions, pickerPopupMotionCases } from '../fixtures/picker-popup-motion-cases';
import { readPickerPopupMotion } from '../picker-popup-motion-metrics';
import { actSelectPopupMotion, type SelectPopupMotionAction } from '../select-popup-motion-driver';
import { advanceTreeSelectMotionFrames, installTreeSelectMotionClock } from '../tree-select-motion-metrics';
import { expect, test } from '../test';

type PickerMotionCapture = typeof reference.cases[number];
type PickerMotionFrame = PickerMotionCapture['initial'] | PickerMotionCapture['steps'][number];

test.use({ viewport: reference.viewport });

for (const sample of pickerPopupMotionCases) {
  test(`Picker popup matches the pinned phases for ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(item => item.name === sample.name);
    if (!expected) {
      throw Error(`Missing picker popup capture for ${sample.name}`);
    }

    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto(`/?fixture=picker-popup-motion&motion=${sample.name}`);
    await expect(page.locator('[data-picker-motion-case]')).toHaveCount(1);
    await page.evaluate(advanceTreeSelectMotionFrames, 0);
    const popup = page.locator('.motion-audit-popup');
    let mounted: ElementHandle<HTMLElement | SVGElement> | undefined;
    let top: string | null = null;
    let editorOpen = Boolean(sample.initialOpen);
    let compareSelection = false;

    /** Checks the measured phase and the lifetime of the visited panel. */
    async function compareFrame(frame: PickerMotionFrame, label: string, action?: SelectPopupMotionAction) {
      const actual = await page.evaluate(readPickerPopupMotion);
      const hasPopup = frame.samePopup !== null;
      const immediateEscape = action?.type === 'escape' && frame.requests.length === 0;
      const phases = immediateEscape ? ['ant-slide-up-leave', 'ant-slide-up-leave-start'] : frame.phases;
      const effects = frame.effects.map(effect => ({
        ...effect,
        name: effect.name?.replace(/^css-[a-z0-9]+-(?=ant(?:Slide|Move))/, '') ?? null
      }));
      expect(actual, label).toMatchObject({
        phases,
        visible: frame.visible,
        position: hasPopup ? 'fixed' : null,
        opacity: frame.opacity,
        effects,
        panelPointerEvents: immediateEscape ? 'none' : frame.panelPointerEvents,
        inert: hasPopup ? !editorOpen : null,
        requests: immediateEscape ? [false] : frame.requests,
        leaks: 0
      });
      expect(actual.editor, label).toMatchObject({
        value: frame.editor?.value, focused: frame.editor?.focused, expanded: String(editorOpen)
      });
      if (compareSelection) {
        expect(actual.editor?.selection, label).toEqual(frame.editor?.selection);
      }

      await expect(popup, label).toHaveCount(hasPopup ? 1 : 0);
      if (hasPopup) {
        mounted ??= await popup.elementHandle();
        expect(await popup.evaluate((node, before) => node === before, mounted), label)
          .toBe(frame.samePopup);
      }
      const draft = frame.draft?.value === 'Initial draft'
        ? { value: 'Initial draft', selection: [0, 0] } : frame.draft;
      expect(actual.draft, label).toEqual(draft);

      if (!frame.visible) {
        if (hasPopup) {
          await expect(popup, label).toHaveAttribute('hidden');
        }
        expect(actual.scaleY, label).toBeNull();
        top = null;
        return;
      }

      expect(actual.placement, label).toBe(frame.placement);
      expect(actual.top, label).toMatch(/^-?\d+(?:\.\d+)?px$/);
      top ??= actual.top;
      expect(actual.top, label).toBe(top);
      // offsetHeight is integral while a layout box can have a fraction of a pixel.
      expect(Math.abs((actual.scaleY ?? -1) - (frame.scaleY ?? -1)), label).toBeLessThanOrEqual(.002);
    }

    await compareFrame(expected.initial, 'initial frame');
    const actions = pickerMotionActions(sample);
    expect(expected.steps).toHaveLength(actions.length);
    for (const [index, action] of actions.entries()) {
      await actSelectPopupMotion(page, 'picker', action);
      await page.evaluate(advanceTreeSelectMotionFrames, 0);
      if (action.type === 'open') editorOpen = true;
      if (action.type === 'close' || action.type === 'escape') editorOpen = false;
      if (action.type === 'caret') compareSelection = true;
      await compareFrame(expected.steps[index], `${index} ${JSON.stringify(action)}`, action);
    }
  });
}

test('Picker finishes leave when its anchor has no layout and keeps the hidden panel', async ({ page }) => {
  await page.addInitScript(installTreeSelectMotionClock);
  await page.goto('/?fixture=picker-popup-motion&motion=date-default');
  const popup = page.locator('.motion-audit-popup');
  const anchor = page.locator('.motion-anchor');
  await actSelectPopupMotion(page, 'picker', { type: 'open' });
  await page.evaluate(advanceTreeSelectMotionFrames, 6);
  await expect(popup).toHaveClass(/ant-slide-up-appear-active/);
  const original = await popup.elementHandle();

  await anchor.evaluate((element: HTMLElement) => { element.hidden = true; });
  await page.evaluate(advanceTreeSelectMotionFrames, 1);
  await expect(popup).toHaveAttribute('hidden');
  await actSelectPopupMotion(page, 'picker', { type: 'close' });
  await page.evaluate(advanceTreeSelectMotionFrames, 4);

  await expect(popup).toHaveAttribute('hidden');
  await expect(popup).toHaveAttribute('inert');
  await expect(popup).not.toHaveClass(/ant-slide-up-leave/);
  await anchor.evaluate((element: HTMLElement) => { element.hidden = false; });
  await actSelectPopupMotion(page, 'picker', { type: 'open' });
  await page.evaluate(advanceTreeSelectMotionFrames, 6);
  await expect(popup).toHaveClass(/ant-slide-up-enter-active/);
  expect(await popup.evaluate((node, previous) => node === previous, original)).toBe(true);
});
