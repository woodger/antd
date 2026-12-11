import type { ElementHandle, Locator } from '@playwright/test';
import observation from '../../reference/ant-design-popup-owner-update-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, reducedMotion: 'reduce' });

type PopupFrame = (typeof observation.cases)[number]['initial'];

/** Compares the visible content, destination and DOM identity of the current surface. */
async function expectFrame(panel: Locator, original: ElementHandle, frame: PopupFrame) {
  const { label, ...placement } = frame;
  await expect(panel.getByText(label, { exact: true })).toBeVisible();
  await expect.poll(() => panel.evaluate((node, previous) => ({
    target: node.closest('[data-popup-owner-site]')?.id, samePanel: node === previous
  }), original)).toEqual(placement);
}

for (const sample of observation.cases) {
  const name = `${sample.family} refreshes its ${sample.mode} container when items change`;
  test(name, async ({ page }) => {
    const query = new URLSearchParams({
      fixture: 'popup-owner-update', family: sample.family, mode: sample.mode
    });
    await page.goto('/?' + query);

    const editor = page.locator('textarea');
    if (sample.editor) await editor.pressSequentially('@a');
    const originalEditor = sample.editor ? await editor.elementHandle() : undefined;
    const selector = sample.editor ? '.ant-mentions-dropdown' : '.ant-menu-submenu-popup';
    const panel = page.locator(selector).filter({ visible: true });
    const original = await panel.elementHandle();
    const update = page.locator('#update-popup-items');
    const move = page.locator('#move-popup-items');
    try {
      await expectFrame(panel, original, sample.initial);

      await update.evaluate((button: HTMLButtonElement) => button.click());
      await expectFrame(panel, original, sample.sameTarget);

      await page.evaluate(() => {
        document.getElementById('popup-owner-first')?.removeAttribute('data-popup-owner-target');
        document.getElementById('popup-owner-second')?.setAttribute('data-popup-owner-target', '');
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await expectFrame(panel, original, sample.beforeUpdate);

      await move.evaluate((button: HTMLButtonElement) => button.click());
      await expectFrame(panel, original, sample.moved);

      if (sample.editor && originalEditor) {
        const { selected, ...state } = sample.editor;
        const actual = await editor.evaluate((node: HTMLTextAreaElement, previous) => ({
          sameEditor: node === previous,
          value: node.value,
          caret: [node.selectionStart, node.selectionEnd],
          focused: node.ownerDocument.activeElement === node
        }), originalEditor);
        expect(actual).toEqual(state);

        await page.keyboard.press('Enter');
        await expect(editor).toHaveValue(selected);
        await expect(panel).toBeHidden();
      }
    }
    finally {
      await original.dispose();
      await originalEditor?.dispose();
    }
  });
}
