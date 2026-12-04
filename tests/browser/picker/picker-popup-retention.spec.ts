import type { ElementHandle } from '@playwright/test';
import reference from '../../reference/ant-design-picker-popup-retention-reference.json'
  with { type: 'json' };
import { pickerPopupRetentionCases } from '../fixtures/picker-popup-motion-cases';
import { drainSelectSurface } from '../select-surface-driver';
import { advanceTreeSelectMotionFrames, installTreeSelectMotionClock } from '../tree-select-motion-metrics';
import { expect, test } from '../test';

test.use({ viewport: reference.setup.viewport });

for (const sample of pickerPopupRetentionCases) {
  const capture = reference.cases.find(entry => entry.name === sample.name);
  if (!capture) {
    throw new Error(`Missing published picker measurement for ${sample.name}`);
  }
  const frames = capture.react;

  test(`Picker retains visited DOM and footer state for ${sample.name}`, async ({ page }) => {
    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto(`/?fixture=picker-popup-motion&motion=${sample.name}`);
    const popup = page.locator('.motion-audit-popup');
    const footer = popup.getByLabel('Picker footer draft', { exact: true });
    const open = page.locator('[data-picker-motion-open]');
    const close = page.locator('[data-picker-motion-close]');
    let originalPopup: ElementHandle<HTMLElement | SVGElement> | null;
    let originalFooter: ElementHandle<HTMLElement | SVGElement> | null;

    /** Keeps the recorded visibility, callback, and DOM identity checks at each lifecycle boundary. */
    async function expectFrame(step: string) {
      const frame = frames.find(entry => entry.step === step);
      if (!frame) {
        throw new Error(`Missing published picker frame for ${step}`);
      }

      await expect(popup, step).toHaveCount(frame.popup ? 1 : 0);
      if (frame.popup) {
        expect(await popup.evaluate((node, original) => node === original, originalPopup), step)
          .toBe(frame.samePopup);
        expect(await footer.evaluate((node, original) => node === original, originalFooter), step)
          .toBe(frame.sameFooter);
        await expect(footer, step).toHaveValue(frame.footer ?? '');
        expect(await footer.evaluate((node: HTMLInputElement) => [
          node.selectionStart, node.selectionEnd
        ]), step).toEqual(frame.caret);
        expect(await popup.evaluate(node =>
          node.parentElement?.classList.contains('motion-popup-host')), step).toBe(frame.portal);

        if (frame.visible) {
          await expect(popup, step).toBeVisible();
          const columns = popup.locator('.ant-picker-time-panel-column');
          expect(await columns.evaluateAll(nodes => nodes.map(node => node.scrollTop)), step)
            .toEqual(frame.scroll);
        }
        else {
          await expect(popup, step).toHaveAttribute('hidden');
          await expect(popup, step).toHaveAttribute('inert');
          expect(await popup.evaluate(node => node.matches(':popover-open')), step).toBe(false);
          await expect(footer, step).not.toBeFocused();
        }
      }

      const fields = page.locator('.motion-anchor input:not([data-motion-draft])');
      expect(await fields.evaluateAll((nodes: HTMLInputElement[]) => nodes.map(node => node.value)), step)
        .toEqual(frame.values);
      await expect(page.locator('[data-picker-motion-case] output'), step)
        .toHaveText(JSON.stringify(frame.requests));
    }

    await page.evaluate(advanceTreeSelectMotionFrames, 2);
    await expectFrame('initial');
    const pendingFrames = () => page.evaluate(() =>
      Reflect.get(window, 'treeSelectMotionFrameClock').pending() as number);
    const idleFrames = await pendingFrames();

    await open.dispatchEvent('click');
    await page.evaluate(advanceTreeSelectMotionFrames, 40);
    originalPopup = await popup.elementHandle();
    originalFooter = await footer.elementHandle();
    await footer.fill('Edited footer');
    await footer.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 6));
    const minute = popup.locator('.ant-picker-time-panel-column[aria-label="minute"]');
    if (sample.family === 'time' || sample.family === 'time-range') {
      await minute.evaluate(node => { node.scrollTop = 112; });
    }
    await expectFrame('edited');

    await close.dispatchEvent('click');
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    await expectFrame('closed');
    expect(await pendingFrames()).toBe(idleFrames);

    await open.dispatchEvent('click');
    await page.evaluate(advanceTreeSelectMotionFrames, 40);
    await expectFrame('reopened');

    await close.dispatchEvent('click');
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    await page.locator('[data-picker-retention-update]').dispatchEvent('click');
    await page.evaluate(advanceTreeSelectMotionFrames, 2);
    await expectFrame('updated-while-closed');
    expect(await pendingFrames()).toBe(idleFrames);

    await open.dispatchEvent('click');
    await page.evaluate(advanceTreeSelectMotionFrames, 40);
    await expectFrame('reopened-with-new-value');

    await close.dispatchEvent('click');
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    await page.locator('[data-picker-retention-remove]').dispatchEvent('click');
    await page.evaluate(advanceTreeSelectMotionFrames, 2);
    await expectFrame('removed');
    expect(await pendingFrames()).toBe(idleFrames);
  });

  test(`Picker defers a new cell renderer until reopening for ${sample.name}`, async ({ page }) => {
    await page.goto(`/?fixture=picker-popup-motion&motion=${sample.name}&closed-hooks`);
    const popup = page.locator('.motion-audit-popup');
    const open = page.locator('[data-picker-motion-open]');
    const close = page.locator('[data-picker-motion-close]');
    const readCalls = page.locator('[data-picker-retention-read-hooks]');
    const counter = page.locator('[data-picker-retention-hooks]');

    await open.dispatchEvent('click');
    await expect(popup).toBeVisible();
    await close.dispatchEvent('click');
    await expect(popup).toHaveAttribute('hidden');

    await page.locator('[data-picker-retention-update]').dispatchEvent('click');
    await readCalls.dispatchEvent('click');
    await expect(counter).toHaveText(String(capture.cellRenderCalls.react.whileClosed));

    await open.dispatchEvent('click');
    await expect(popup).toBeVisible();
    await readCalls.dispatchEvent('click');
    expect(Number(await counter.textContent())).toBeGreaterThan(0);
  });

  if (!sample.portal) {
    test(`Picker excludes an inactive footer from FormData for ${sample.name}`, async ({ page }) => {
      await page.goto(`/?fixture=picker-popup-motion&motion=${sample.name}&form`);
      const form = page.locator('[data-picker-retention-form]');
      const open = page.locator('[data-picker-motion-open]');
      const close = page.locator('[data-picker-motion-close]');
      const popup = page.locator('.motion-audit-popup');
      const footer = popup.getByLabel('Picker footer draft', { exact: true });

      /** Reads the editor strings and validation state from the browser's form owner. */
      function readForm() {
        return form.evaluate((node: HTMLFormElement) => {
          const data = new FormData(node);
          return {
            selection: data.getAll('selection'), footer: data.get('footer'), valid: node.checkValidity()
          };
        });
      }

      const initial = await readForm();
      expect(initial.selection).toEqual(frames[0].values);
      await open.dispatchEvent('click');
      await footer.fill('');
      const originalFooter = await footer.elementHandle();
      expect(await readForm()).toEqual({ ...initial, footer: '', valid: false });

      await close.dispatchEvent('click');
      await expect(popup).toHaveAttribute('hidden');
      await expect.poll(readForm).toEqual({ ...initial, footer: null, valid: true });
      expect(await footer.evaluate((node, original) => node === original, originalFooter)).toBe(true);

      await open.dispatchEvent('click');
      await drainSelectSurface(page);
      await expect(footer).toBeVisible();
      expect(await readForm()).toEqual({ ...initial, footer: '', valid: false });
      expect(await footer.evaluate((node, original) => node === original, originalFooter)).toBe(true);
      await expect(page.locator('[data-picker-motion-case] output')).toHaveText('[]');

      await close.dispatchEvent('click');
      await expect(popup).toHaveAttribute('hidden');
      await page.locator('[data-picker-retention-remove]').dispatchEvent('click');
      await expect(popup).toHaveCount(0);
    });
  }
}
