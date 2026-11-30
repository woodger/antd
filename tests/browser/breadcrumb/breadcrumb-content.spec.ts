import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-breadcrumb-content-reference.json'
  with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads the native links, separator slots and focused title before and after a route update. */
function readFrame(root: Locator, prefix: string, original: ElementHandle[]) {
  return root.evaluate((node, { prefix, original }) => {
    const home = node.querySelector('a[href="#home"]');
    const marker = node.querySelector('[data-crumb-home]');
    return {
      entries: Array.from(node.querySelectorAll<HTMLElement>('ol > li'), entry => {
        const link = entry.querySelector('a');
        const trigger = entry.querySelector('.' + prefix + '-overlay-link');
        return {
          text: (trigger ?? link ?? entry).textContent, href: link?.getAttribute('href') ?? null,
          separator: entry.classList.contains('probe-separator'), offset: entry.style.outlineOffset
        };
      }),
      focused: document.activeElement === home,
      same: [node, home, marker].map((current, index) => current === original[index])
    };
  }, { prefix, original });
}

for (const { profile, frames, item, event } of reference.cases) {
  test('Breadcrumb preserves structured content and resolved menu targets for ' + profile.id,
    async ({ page }) => {
      await page.goto('/select-components-hydration.html?profile=' + profile.id);
      await page.evaluate(direction => { document.documentElement.dir = direction; }, profile.direction);
      await page.addScriptTag({ type: 'module', url: '/breadcrumb-content.client.ts' });
      const root = page.locator('.probe-crumbs');
      const home = root.locator('a[href="#home"]');
      const original = await Promise.all([root, home, root.locator('[data-crumb-home]')]
        .map(locator => locator.elementHandle()));
      await home.focus();

      await expect.poll(() => readFrame(root, profile.prefix, original)).toEqual(frames[0]);
      await setStylePhase(page, 1);
      await expect.poll(() => readFrame(root, profile.prefix, original)).toEqual(frames[1]);

      await root.locator('[data-crumb-menu]').hover();
      const menuItem = page.getByRole('menuitem', { name: 'Open Details 0', exact: true });
      await expect(menuItem).toBeVisible();
      const observed = await menuItem.evaluate(node => {
        const link = node instanceof HTMLAnchorElement ? node : node.querySelector('a');
        return { text: node.textContent, href: link?.getAttribute('href') };
      });

      expect(observed).toEqual(item);
      await menuItem.click();
      await expect(page.locator('#probe-events')).toHaveText(event);
    }
  );
}
