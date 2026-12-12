import reference from '../../reference/ant-design-modal-ancestor-clip-reference.json' with { type: 'json' };
import {
  editModalAncestorClip, modalAncestorClipCases, modalClipPaintStyle, readModalClipPaint
} from '../fixtures/modal-ancestor-clip-cases';
import {
  modalLocalLayoutViewport, readModalLocalLayout, readModalPixels
} from '../fixtures/modal-local-layout-cases';
import { expect, test } from '../test';

test.use({ viewport: modalLocalLayoutViewport });

for (const sample of modalAncestorClipCases) {
  test(`Modal matches the React paint and dismissal region for ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(item => item.name === sample.name);
    if (!expected) throw new Error(`Missing Modal clip reference for ${sample.name}`);

    await page.goto(`/modal-layout.html?profile=local-${sample.name}`);
    await page.addStyleTag({ content: modalClipPaintStyle });
    const opener = page.getByRole('button', { name: 'Open local Modal' });
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Local Modal' });
    const original = await dialog.elementHandle();
    await expect(page.locator('#local-modal-host dialog:modal')).toHaveCount(1);
    await expect.poll(() => readModalClipPaint(page, sample.points)).toEqual(expected.before);

    const editor = dialog.getByRole('textbox', { name: 'Local draft' });
    await editor.fill('Keep the selected draft');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 7));
    await page.mouse.click(...sample.points[0]);
    await expect(dialog).toBeVisible();
    await expect(editor).toBeFocused();

    if (sample.edit) {
      await page.evaluate(editModalAncestorClip, sample.edit);
      await expect.poll(() => readModalClipPaint(page, sample.points)).toEqual(expected.after);
    }

    expect(await dialog.evaluate((node, previous) => node === previous, original)).toBe(true);
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('Keep the selected draft');
    expect(await editor.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd]))
      .toEqual([2, 7]);

    await page.mouse.click(...sample.points[expected.close]);
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

test('releasing a captured mask press outside its clip leaves the Modal open', async ({ page }) => {
  const sample = modalAncestorClipCases.find(item => item.name === 'clip-inset');
  if (!sample) throw new Error('Missing the inset clip fixture');

  await page.goto(`/modal-layout.html?profile=local-${sample.name}`);
  const opener = page.getByRole('button', { name: 'Open local Modal' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Local Modal' });
  const mask = dialog.locator('[data-ant-modal-mask-layer]');
  await mask.evaluate((node: HTMLDivElement) => {
    node.addEventListener('pointerdown', event => {
      node.setPointerCapture(event.pointerId);
    }, { once: true });
    node.addEventListener('gotpointercapture', () => {
      node.setAttribute('data-test-captured', '');
    }, { once: true });
  });

  await page.mouse.move(...sample.maskPoint);
  await page.mouse.down();
  await page.mouse.move(...sample.points[0]);
  await expect(mask).toHaveAttribute('data-test-captured', '');
  await page.mouse.up();

  await expect(dialog).toBeVisible();
  await page.mouse.click(...sample.maskPoint);
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('an authored wrapper transform leaves the viewport mask in place', async ({ page }) => {
  await page.goto('/modal-layout.html?profile=local-viewport');
  const opener = page.getByRole('button', { name: 'Open local Modal' });
  await opener.click();
  await page.addStyleTag({ content: 'dialog.ant-svelte-dialog { transform: translateX(25px); }' });

  await expect.poll(() => page.evaluate(readModalLocalLayout)).toEqual([485, 310, 280, 160]);
  const points = [[25, 60], [125, 145], [600, 700]] as const;
  expect(await readModalClipPaint(page, points)).toEqual(['mask', 'mask', 'mask']);
  await page.mouse.click(...points[0]);
  await expect(page.getByRole('dialog', { name: 'Local Modal' })).toBeHidden();
  await expect(opener).toBeFocused();
});

test('switching to a clipped mask during fade preserves its opacity', async ({ page }) => {
  await page.goto('/modal-layout.html?profile=local-motion');
  await page.addStyleTag({ content: `
    dialog.ant-svelte-dialog {
      --ant-motion-duration-mid: 2s !important;
      --ant-motion-duration-slow: 2s !important;
    }
  ` });
  await page.getByRole('button', { name: 'Open local Modal' }).click();
  await page.waitForFunction(() => {
    const dialog = document.querySelector('dialog:modal');
    const mask = dialog?.querySelector('[data-ant-modal-backdrop]');
    const local = mask?.getAnimations()[0];
    const native = dialog?.getAnimations({ subtree: true }).find(({ effect }) =>
      effect instanceof KeyframeEffect && effect.pseudoElement === '::backdrop');
    if (!local || !native) return false;

    for (const fade of [local, native]) {
      fade.pause();
      fade.currentTime = 1000;
    }
    return true;
  });

  const points = [[125, 145], [640, 145]] as const;
  const initial = await readModalPixels(page, points);
  expect(initial[0]).toEqual(initial[1]);
  expect(initial[0][0]).toBeGreaterThan(140);
  expect(initial[0][0]).toBeLessThan(255);

  const target = '#local-modal-host';
  await page.evaluate(editModalAncestorClip, { target, clip: 'inset(0 0 0 250px)' });
  await expect.poll(() => readModalPixels(page, points)).toEqual([[255, 255, 255, 255], initial[1]]);

  await page.evaluate(editModalAncestorClip, { target, clip: 'none' });
  await expect.poll(() => readModalPixels(page, points)).toEqual(initial);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Local Modal' })).toBeHidden();
});
