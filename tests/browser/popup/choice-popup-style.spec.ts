import type { Locator } from '@playwright/test';
import reference from '../../reference/ant-design-choice-popup-style-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Keeps the initial editor and popup identities for each later measurement. */
async function popupState(editor: Locator, popup: Locator) {
  const originalEditor = await editor.elementHandle();
  const originalPopup = await popup.elementHandle();

  /** Reads the authored inline declarations and current interaction state. */
  return function read() {
    return popup.evaluate((node, before) => {
      const field = document.getElementById('audit-editor');
      const root = field?.closest<HTMLElement>('.ant-select');
      if (!field || !root || !(node instanceof HTMLElement)) {
        throw new Error('Expected a mounted selector and popup');
      }
      const option = node.querySelector<HTMLElement>('.ant-select-item-option');
      const properties = [
        'padding-top', 'color', 'z-index', 'width', '--semantic-popup', '--raw-popup'
      ];
      const values = Object.fromEntries(properties.map(name => [name, node.style.getPropertyValue(name)]));
      return {
        marker: root.style.getPropertyValue('--author-popup'),
        leakedPopupStyle: root.hasAttribute('popupstyle') || field.hasAttribute('popupstyle'),
        sameEditor: field === before.originalEditor,
        samePopup: node === before.originalPopup,
        focused: field === document.activeElement,
        expanded: field.getAttribute('aria-expanded'),
        list: option?.style.getPropertyValue('--audit-item') ?? null,
        values
      };
    }, { originalEditor, originalPopup });
  };
}

for (const sample of reference.cases) {
  test(`popupStyle follows the original selector for ${sample.profile.id}`, async ({ page }) => {
    await page.goto('/choice-popup-style.html?profile=' + sample.profile.id);
    const editor = page.getByRole('combobox', { name: 'Audit editor' });
    const popup = page.locator('.ant-select-dropdown:visible');
    await page.locator('.choice-audit .ant-select').click();
    await expect(popup).toBeVisible();
    const read = await popupState(editor, popup);

    for (const { phase, ...expected } of sample.frames) {
      if (phase !== 'merge') {
        await page.locator('[data-audit-phase=' + phase + ']').dispatchEvent('click');
      }
      await expect.poll(read).toEqual(expected);
    }
  });
}

test('popupStyle accepts CSS text and leaves z-index under the semantic slot', async ({ page }) => {
  await page.goto('/choice-popup-style.html?profile=select&css=1');
  const popup = page.locator('.ant-select-dropdown:visible');
  await page.locator('.choice-audit .ant-select').click();

  await expect(popup).toHaveCSS('padding-top', '11px');
  await expect(popup).toHaveCSS('z-index', '0');
  await expect.poll(() => popup.evaluate(node => node.style.width)).toBe('302px');
});
