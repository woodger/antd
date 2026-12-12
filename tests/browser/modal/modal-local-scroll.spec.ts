import reference from '../../reference/ant-design-modal-local-scroll-reference.json' with { type: 'json' };
import { modalClipPaintStyle, readModalClipPaint } from '../fixtures/modal-ancestor-clip-cases';
import { modalLocalLayoutViewport } from '../fixtures/modal-local-layout-cases';
import {
  localModalEndIsVisible, modalLocalScrollCases, readModalLocalScroll
} from '../fixtures/modal-local-scroll-cases';
import { expect, test } from '../test';

test.use({ viewport: modalLocalLayoutViewport });

/** Compares the position of the panel's border origin, independent of its measured height. */
function expectOrigin(actual: number[], expected: number[]) {
  expect(Math.max(...actual.map((value, index) => Math.abs(value - expected[index]))))
    .toBeLessThan(0.5);
}

for (const sample of modalLocalScrollCases) {
  test(`Modal scrolls within the React wrapper for ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(item => item.name === sample.name);
    if (!expected) throw new Error(`Missing Modal scroll reference for ${sample.name}`);

    await page.goto(`/modal-layout.html?profile=local-${sample.name}`);
    await page.addStyleTag({ content: modalClipPaintStyle });
    const opener = page.getByRole('button', { name: 'Open local Modal' });
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Local Modal' });
    const editor = dialog.getByRole('textbox', { name: 'Local draft' });
    const endControl = dialog.getByRole('button', { name: 'Last local control' });
    const original = await dialog.elementHandle();
    await editor.fill('Keep my draft');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 7));
    await expect.poll(async () => (await page.evaluate(readModalLocalScroll)).viewportHeight)
      .toBe(expected.before.viewportHeight);

    const before = await page.evaluate(readModalLocalScroll);
    expectOrigin(before.origin, expected.before.origin);
    expect(before.panelWidth).toBe(expected.before.panelWidth);
    // The ordinary Svelte panel retains its existing local header and body metrics.
    if (sample.autoHeight) {
      const extraHeight = before.panelHeight - expected.before.panelHeight;
      expect(before.scrollRange).toBe(expected.before.scrollRange + extraHeight);
    }
    else {
      expect(before.panelHeight).toBe(expected.before.panelHeight);
      expect(before.scrollRange).toBeGreaterThan(before.panelHeight - before.viewportHeight);
    }
    expect(await readModalClipPaint(page, [sample.outside])).toEqual([expected.outsidePaint]);

    await page.mouse.move(...sample.wheelPoint);
    await page.mouse.wheel(0, 120);
    await expect.poll(async () => (await page.evaluate(readModalLocalScroll)).scrollTop)
      .toBe(expected.wheel.scrollTop);
    const wheel = await page.evaluate(readModalLocalScroll);
    expectOrigin(wheel.origin, expected.wheel.origin);
    expect(wheel.pageScroll).toBe(expected.wheel.pageScroll);

    await page.mouse.wheel(0, 1400);
    await expect.poll(async () => (await page.evaluate(readModalLocalScroll)).scrollTop)
      .toBe(before.scrollRange);
    expect(await endControl.evaluate(localModalEndIsVisible)).toBe(expected.visibleAtEnd);
    expect(await dialog.evaluate((node, old) => node === old, original)).toBe(true);
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('Keep my draft');
    expect(await editor.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd]))
      .toEqual([2, 7]);

    await page.mouse.wheel(0, -1400);
    await expect.poll(async () => (await page.evaluate(readModalLocalScroll)).scrollTop).toBe(0);
    await page.keyboard.press('Tab');
    await expect(endControl).toBeFocused();
    await expect.poll(() => endControl.evaluate(localModalEndIsVisible)).toBe(expected.visibleWithKeyboard);
    await expect.poll(async () => (await page.evaluate(readModalLocalScroll)).scrollTop)
      .toBeGreaterThan(0);

    await page.mouse.click(...sample.maskPoint);
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

test('resizing a local Modal switches its scroll surface without replacing the editor', async ({ page }) => {
  await page.goto('/modal-layout.html?profile=local-scroll-centered');
  await page.getByRole('button', { name: 'Open local Modal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Local Modal' });
  const editor = dialog.getByRole('textbox', { name: 'Local draft' });
  const original = await editor.elementHandle();
  await editor.fill('Resize the host');
  await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 6));
  await expect.poll(async () => (await page.evaluate(readModalLocalScroll)).viewportHeight).toBe(340);
  await page.mouse.move(125, 225);
  await page.mouse.wheel(0, 120);
  await expect.poll(async () => (await page.evaluate(readModalLocalScroll)).scrollTop).toBe(120);

  const host = page.locator('#local-modal-host');
  await host.evaluate(node => { node.style.height = '640px'; });
  await expect.poll(async () => {
    const current = await page.evaluate(readModalLocalScroll);
    return Math.abs(current.origin[1] - (130 + (640 - current.panelHeight) / 2));
  }).toBeLessThan(1);

  await host.evaluate(node => { node.style.height = '340px'; });
  await expect.poll(async () => (await page.evaluate(readModalLocalScroll)).viewportHeight).toBe(340);
  expect((await page.evaluate(readModalLocalScroll)).scrollTop).toBe(0);
  expect(await editor.evaluate((node, old) => node === old, original)).toBe(true);
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue('Resize the host');
  expect(await editor.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd]))
    .toEqual([1, 6]);
});

test('the local mask still receives native pointer events after scrolling', async ({ page }) => {
  await page.goto('/modal-layout.html?profile=local-scroll-mask');
  const host = page.locator('#local-modal-host');
  await host.evaluate(node => { node.setAttribute('dir', 'rtl'); });
  await page.addStyleTag({ content: modalClipPaintStyle });
  await page.getByRole('button', { name: 'Open local Modal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Local Modal' });
  const editor = dialog.getByRole('textbox', { name: 'Local draft' });
  const points = [[125, 145], [125, 455]] as const;
  await editor.focus();
  expectOrigin((await page.evaluate(readModalLocalScroll)).origin, [290, 130]);
  expect(await readModalClipPaint(page, points)).toEqual(['mask', 'mask']);

  await page.mouse.move(...points[0]);
  await page.mouse.wheel(0, 120);
  await expect.poll(async () => (await page.evaluate(readModalLocalScroll)).scrollTop).toBe(120);
  const end = (await page.evaluate(readModalLocalScroll)).scrollRange;
  await page.mouse.wheel(0, 1400);
  await expect.poll(async () => (await page.evaluate(readModalLocalScroll)).scrollTop).toBe(end);
  expect(await readModalClipPaint(page, points)).toEqual(['mask', 'mask']);
  await page.mouse.click(...points[0]);

  await expect(host).toHaveAttribute('data-mask-presses', '1');
  await expect(dialog).toBeVisible();
  await expect(editor).toBeFocused();
});

test('the local scroll viewport reveals the control focused when the dialog opens', async ({ page }) => {
  await page.goto('/modal-layout.html?profile=local-scroll-centered');
  await page.addStyleTag({ content: 'body { min-height: 2000px; }' });
  const endControl = page.getByRole('button', { name: 'Last local control', includeHidden: true });
  await endControl.evaluate((node: HTMLButtonElement) => { node.autofocus = true; });

  await page.getByRole('button', { name: 'Open local Modal' }).click();

  await expect(endControl).toBeFocused();
  await expect.poll(() => endControl.evaluate(localModalEndIsVisible)).toBe(true);
  expect((await page.evaluate(readModalLocalScroll)).pageScroll).toBe(0);
});

for (const width of ['fit-content', 'max-content']) {
  test(`Modal width ${width} follows live content in its local scroll viewport`, async ({ page }) => {
    await page.goto(`/modal-layout.html?profile=local-scroll-${width}`);
    await page.getByRole('button', { name: 'Open local Modal' }).click();
    const editor = page.getByRole('textbox', { name: 'Local draft' });
    await editor.focus();
    await expect.poll(async () => (await page.evaluate(readModalLocalScroll)).viewportHeight).toBe(340);
    const originalWidth = (await page.evaluate(readModalLocalScroll)).panelWidth;

    await editor.evaluate(node => { node.style.width = '450px'; });

    await expect.poll(async () => {
      const sample = await page.evaluate(readModalLocalScroll);
      return sample.panelWidth >= 480 && Math.abs(sample.origin[0] - (430 - sample.panelWidth / 2)) < 0.5;
    }).toBe(true);
    await expect(editor).toBeFocused();

    await editor.evaluate(node => { node.style.removeProperty('width'); });
    await expect.poll(async () => (await page.evaluate(readModalLocalScroll)).panelWidth).toBe(originalWidth);
  });
}
