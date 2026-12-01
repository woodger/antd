import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-avatar-content-reference.json' with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads the visible content branch and its size from the existing Avatar roots. */
function readFrame(avatars: Locator, original: ElementHandle[]) {
  return avatars.evaluateAll((nodes, original) => nodes.map((node, index) => {
    const style = getComputedStyle(node);
    return {
      id: node.getAttribute('data-avatar-probe'),
      text: node.textContent,
      mark: node.querySelector('[data-avatar-mark]')?.textContent ?? null,
      icon: node.classList.contains('ant-avatar-icon'),
      image: node.classList.contains('ant-avatar-image'),
      fallback: Boolean(node.querySelector('.ant-avatar-string')),
      width: style.width,
      font: style.fontSize,
      same: node === original[index]
    };
  }), original);
}

for (const { profile, frames } of reference.cases) {
  test(`Avatar recognizes structured icon and fallback content at ${profile} size`, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile);
    await page.addScriptTag({ type: 'module', url: '/avatar-content.client.ts' });
    const avatars = page.locator('[data-avatar-probe]');
    await expect(avatars).toHaveCount(frames[0].length);
    const originalAvatars = await avatars.elementHandles();
    const editor = page.getByRole('textbox', { name: 'Draft' });
    await editor.focus();
    await editor.press('End');

    await expect.poll(() => readFrame(avatars, originalAvatars)).toEqual(frames[0]);
    await setStylePhase(page, 1);
    await expect.poll(() => readFrame(avatars, originalAvatars)).toEqual(frames[1]);
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('Draft');
  });
}
