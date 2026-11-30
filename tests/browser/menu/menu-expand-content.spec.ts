import type { ElementHandle, Page } from '@playwright/test';
import reference from '../fixtures/ant-design-menu-expand-content-reference.json'
  with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

const titleSelector = '.probe-outer > [role=menuitem]';

/** Inspects icon ownership and the current expansion and focus state of a branch. */
function readFrame(page: Page, original: ElementHandle) {
  return page.evaluate(original => {
    const names = ['outer', 'inner', 'sibling'];
    const icons = names.map(name => {
      const heading = document.querySelector('.probe-' + name + ' > [role=menuitem]');
      const marker = heading?.querySelector('[data-expand-owner]');
      return {
        text: heading?.textContent.trim(),
        expanded: heading?.getAttribute('aria-expanded'),
        fallback: Boolean(heading?.querySelector('.ant-menu-submenu-arrow')),
        owner: marker?.getAttribute('data-expand-owner') ?? null,
        flat: marker ? marker.parentElement === heading : null
      };
    });
    const outer = document.querySelector('.probe-outer > [role=menuitem]');
    return { icons, focus: outer === document.activeElement, same: outer === original };
  }, original);
}

for (const { profile, frames, after } of reference.cases) {
  test('matches expandIcon content, inheritance and fallback for ' + profile.id, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile.id);
    await page.evaluate(dir => { document.documentElement.dir = dir; }, profile.direction);
    await page.addScriptTag({ type: 'module', url: '/menu-expand-content.client.ts' });
    const outer = page.locator(titleSelector);
    const original = await outer.elementHandle();
    await outer.focus();

    for (const [phase, frame] of frames.entries()) {
      await setStylePhase(page, phase);
      const icons = frame.icons.map((value, index) => {
        // The native null sentinel hides only this branch's title icon.
        if (profile.id === 'null-branch' && index === 0) {
          return { ...value, text: 'Outer', owner: null, flat: null };
        }
        // Authored render callbacks keep their existing semantic icon wrapper.
        const renderer = value.owner === 'provider' && profile.provider === 'renderer'
          || value.owner === 'local' && profile.local === 'renderer';
        return renderer ? { ...value, flat: false } : value;
      });

      await expect.poll(() => readFrame(page, original)).toEqual({ ...frame, icons });
    }

    await page.keyboard.press('Enter');

    await expect(page.locator('#probe-events')).toHaveText(JSON.stringify(after.events));
    await expect(outer).toHaveAttribute('aria-expanded', after.expanded);
    await expect(outer).toBeFocused();
  });
}

for (const sample of reference.dropdownCases) {
  test('keeps Dropdown expandIcon decorative for ' + (sample.configured ? 'provider' : 'direct'),
    async ({ page }) => {
      const path = '/select-components-hydration.html?dropdown';
      await page.goto(path + (sample.configured ? '&configured' : ''));
      await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
      await page.addScriptTag({ type: 'module', url: '/menu-expand-content.client.ts' });
      const title = page.getByRole('menuitem', { name: sample.title, exact: true });

      await expect(title).toHaveText(sample.content);
      await expect(title.locator('[data-dropdown-expand]')).toHaveText(sample.text);
    }
  );
}
