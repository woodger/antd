import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../../reference/ant-design-modal-local-layout-reference.json' with { type: 'json' };
import {
  modalLocalLayoutCases, modalLocalLayoutMovedPoint, modalLocalLayoutOutsidePoint,
  modalLocalLayoutViewport, readModalLocalLayout, readModalMaskPaint
} from '../fixtures/modal-local-layout-cases';

/** The natural-height case retains the library's existing title and body metrics. */
async function expectPanelBox(page: Page, expected: number[], autoHeight = false) {
  const [left, top, width, height] = expected;
  await expect.poll(async () => {
    const actual = await page.evaluate(readModalLocalLayout);
    if (autoHeight) {
      const [x, y, w, h] = actual;
      return Math.max(Math.abs(x - left), Math.abs(y + h / 2 - (top + height / 2)), Math.abs(w - width));
    }
    return Math.max(...actual.map((value, index) => Math.abs(value - expected[index])));
  }).toBeLessThan(0.3);
}

for (const sample of modalLocalLayoutCases) {
  test(`Modal follows React panel and backdrop geometry for ${sample.name}`, async ({ page }) => {
    const result = reference.cases.find(item => item.name === sample.name);
    if (!result) throw new Error(`Missing local Modal reference for ${sample.name}`);

    await page.setViewportSize(modalLocalLayoutViewport);
    await page.goto(`/modal-layout.html?profile=local-${sample.name}`);
    const opener = page.getByRole('button', { name: 'Open local Modal' });
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Local Modal' });
    await expect(dialog).toBeVisible();
    await expect(page.locator('#local-modal-host dialog:modal')).toHaveCount(1);
    await expectPanelBox(page, result.panel, sample.autoHeight);
    const paint = await readModalMaskPaint(page, [modalLocalLayoutOutsidePoint, sample.maskPoint]);
    expect(paint).toEqual(result.maskPaint);

    await page.mouse.click(...modalLocalLayoutOutsidePoint);
    if (result.outsideCloses) {
      await expect(dialog).toBeHidden();
      await opener.click();
    }
    else {
      await expect(dialog).toBeVisible();
    }

    await page.mouse.click(...sample.maskPoint);
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

test('moving and resizing the transformed Modal host retains the panel and editor', async ({ page }) => {
  const sample = modalLocalLayoutCases.find(item => item.name === 'portal');
  const result = reference.cases.find(item => item.name === 'portal');
  if (!sample?.liveHostStyle || !result?.update) {
    throw new Error('Missing the live Modal portal reference');
  }

  await page.setViewportSize(modalLocalLayoutViewport);
  await page.goto('/modal-layout.html?profile=local-portal');
  const opener = page.getByRole('button', { name: 'Open local Modal' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Local Modal' });
  const before = await dialog.elementHandle();
  const editor = dialog.getByRole('textbox', { name: 'Local draft' });
  await editor.fill('Retained draft');
  await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 8));

  await page.locator('#local-modal-host').evaluate((host, style) => {
    host.style.cssText += `;${style}`;
  }, sample.liveHostStyle);

  await expectPanelBox(page, result.update.panel);
  const paint = await readModalMaskPaint(page, [sample.maskPoint, modalLocalLayoutMovedPoint]);
  expect(paint).toEqual(result.update.maskPaint);
  expect(await dialog.evaluate((node, previous) => node === previous, before)).toBe(true);
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue('Retained draft');
  expect(await editor.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd]))
    .toEqual([2, 8]);

  await page.mouse.click(...sample.maskPoint);
  await expect(dialog).toBeVisible();
  await page.mouse.click(...modalLocalLayoutMovedPoint);
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('centers the existing dialog again when its natural height changes', async ({ page }) => {
  const result = reference.cases.find(item => item.name === 'natural');
  if (!result) throw new Error('Missing the natural-height Modal reference');

  await page.setViewportSize(modalLocalLayoutViewport);
  await page.goto('/modal-layout.html?profile=local-natural');
  await page.getByRole('button', { name: 'Open local Modal' }).click();
  await expectPanelBox(page, result.panel, true);
  const dialog = page.getByRole('dialog', { name: 'Local Modal' });
  const editor = dialog.getByRole('textbox', { name: 'Local draft' });
  const initial = await page.evaluate(readModalLocalLayout);
  await editor.fill('Retained draft');
  await editor.evaluate(node => { node.style.height = '85px'; });

  await expectPanelBox(page, result.panel, true);
  const updated = await page.evaluate(readModalLocalLayout);
  expect(updated[3]).toBeGreaterThan(initial[3]);
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue('Retained draft');
});

test('removing the transform restores viewport sizing on the same Modal', async ({ page }) => {
  const sample = modalLocalLayoutCases.find(item => item.name === 'portal');
  const result = reference.cases.find(item => item.name === 'portal');
  if (!sample?.liveHostStyle || !result?.update) {
    throw new Error('Missing the restored Modal portal reference');
  }

  await page.setViewportSize(modalLocalLayoutViewport);
  await page.goto('/modal-layout.html?profile=local-portal');
  await page.getByRole('button', { name: 'Open local Modal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Local Modal' });
  const before = await dialog.elementHandle();
  await expectPanelBox(page, result.panel);

  await page.locator('#local-modal-host').evaluate(host => { host.style.transform = 'none'; });

  await expectPanelBox(page, result.update.restoredPanel);
  expect(await dialog.evaluate((node, previous) => node === previous, before)).toBe(true);
  await page.mouse.click(...modalLocalLayoutOutsidePoint);
  await expect(dialog).toBeHidden();
});
