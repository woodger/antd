import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-divider-content-reference.json' with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

type Profile = (typeof reference.cases)[number]['profile'];

/** Reads the rails and visible label, retaining the root, original label, and editor state. */
function readFrame(divider: Locator, profile: Profile, root: ElementHandle, title?: ElementHandle) {
  return divider.evaluate((node, { profile, root, title }) => {
    const { prefix, placement, orientation } = profile;
    const content = node.querySelector<HTMLElement>(':scope > .probe-content');
    const rails = Array.from(node.querySelectorAll<HTMLElement>(':scope > .probe-rail'));
    const currentTitle = content?.querySelector('[data-divider-title]');
    return {
      withText: node.classList.contains(prefix + '-with-text'),
      logicalPlacement: node.classList.contains(prefix + '-with-text-' + placement),
      orientation: node.classList.contains(prefix + '-' + orientation),
      rails: rails.map(rail => rail.style.borderTopWidth),
      rootRail: node.classList.contains('probe-rail'),
      rootRailStyle: node.style.borderTopWidth,
      content: content?.textContent ?? null,
      padding: content?.style.paddingInlineStart ?? null,
      title: currentTitle?.textContent ?? null,
      sameRoot: node === root,
      sameTitle: currentTitle ? currentTitle === title : null,
      focused: document.activeElement === document.getElementById('probe-editor')
    };
  }, { profile, root, title });
}

for (const { profile, frames } of reference.cases) {
  test(`Divider preserves rails and structured content for ${profile.id}`, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile.id);
    await page.addScriptTag({ type: 'module', url: '/divider-content.client.ts' });
    const divider = page.getByRole('separator');
    const editor = page.getByRole('textbox', { name: 'Draft' });
    await editor.focus();
    const root = await divider.elementHandle();
    const title = (await divider.locator('[data-divider-title]').elementHandles())[0];

    for (const [phase, frame] of frames.entries()) {
      await setStylePhase(page, phase);
      await expect.poll(() => readFrame(divider, profile, root, title)).toEqual(frame);
    }

    await expect(divider).toHaveAttribute('aria-orientation', profile.orientation);
    await expect(editor).toHaveValue('Draft');
  });
}
