import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-picker-document-plane-reference.json' with { type: 'json' };
import {
  clickPickerDocumentAction, editPickerDocumentDraft, openPickerDocumentPanel,
  pickerDocumentCases, pickerDocumentTallHeight,
  pickerDocumentViewport, readPickerDocumentFrame, tabToPickerDocumentAction, updatePickerDocumentZoom,
  wheelPickerDocumentPanel
} from '../picker-document-plane-driver';
import { expect, test } from '../test';

type Frame = Awaited<ReturnType<typeof readPickerDocumentFrame>>;
type Capture = { initial: Frame; updated?: Frame; wheel?: Frame; keyboard?: Frame };
const source: Record<string, Capture> = reference.cases;
const surface = '.ant-picker-dropdown';
const { locale, timezoneId } = reference.reference;

test.use({ locale, timezoneId });

/** Compares actual edges while allowing fractional CSS viewport rounding. */
function expectGeometry(actual: Frame, expected: Frame) {
  for (const key of ['anchor', 'popup', 'panel'] as const) {
    expect(actual[key]).toHaveLength(expected[key].length);
    for (const [index, coordinate] of actual[key].entries()) {
      expect(Math.abs(coordinate - expected[key][index]), `${key} coordinate ${index}`)
        .toBeLessThanOrEqual(1);
    }
  }
  expect(actual.placement).toBe(expected.placement);
  expect(actual.focus).toBe(expected.focus);
}

/** Measures the actual root range, including an initially complete single-screen page. */
async function documentScrollRange(page: Page) {
  return page.evaluate(() => {
    const root = document.scrollingElement;
    if (!root) throw new Error('Missing the scrollable document');
    return root.scrollHeight - root.clientHeight;
  });
}

for (const profile of pickerDocumentCases) {
  test(`matches the published picker under ${profile.name}`, async ({ page }) => {
    const expected = source[profile.name];
    if (!expected) throw new Error('Missing the React measurement for ' + profile.name);

    await page.setViewportSize({
      ...pickerDocumentViewport,
      height: profile.tall ? pickerDocumentTallHeight : pickerDocumentViewport.height
    });
    await page.goto('/picker-document-plane.html?case=' + profile.name);
    const beforeOpen = await documentScrollRange(page);
    await openPickerDocumentPanel(page);

    const initial = await readPickerDocumentFrame(page);
    const popup = page.locator(surface);
    expectGeometry(initial, expected.initial);

    if (profile.update !== undefined) {
      if (!expected.updated) throw new Error('Missing the live zoom measurement');
      const original = await popup.elementHandle();
      const draft = page.getByLabel('Panel draft');
      await editPickerDocumentDraft(page);

      await updatePickerDocumentZoom(page, profile.update);

      expectGeometry(await readPickerDocumentFrame(page), expected.updated);
      await expect(draft).toHaveValue('Retain this picker draft');
      expect(await draft.evaluate((input: HTMLInputElement) => [
        input.selectionStart, input.selectionEnd
      ])).toEqual([2, 7]);
      expect(await popup.evaluate((node, previous) => node === previous, original)).toBe(true);
    }

    if (profile.tall) {
      if (!expected.wheel || !expected.keyboard) throw new Error('Missing the short viewport measurements');
      expect(beforeOpen).toBe(0);
      expect(initial.scrollRange).toBeGreaterThan(0);
      expect(Math.abs(initial.scrollRange - expected.initial.scrollRange)).toBeLessThanOrEqual(1);
      expect(initial.hit).toBe(false);

      await wheelPickerDocumentPanel(page, initial.scrollRange);
      const wheel = await readPickerDocumentFrame(page);
      expectGeometry(wheel, expected.wheel);
      expect(wheel.hit).toBe(true);
      await clickPickerDocumentAction(page, wheel.action);
      const actions = page.locator('#picker-document-actions');
      await expect(actions).toHaveText('1');

      await tabToPickerDocumentAction(page);
      const keyboard = await readPickerDocumentFrame(page);
      expect(keyboard.focus).toBe(expected.keyboard.focus);
      expect(keyboard.hit).toBe(true);
      await page.keyboard.press('Enter');
      await expect(actions).toHaveText('2');

      await page.mouse.click(pickerDocumentViewport.width - 35, 30);
      await expect(popup).toHaveAttribute('hidden');
      expect(await documentScrollRange(page)).toBe(beforeOpen);
    }
  });
}
