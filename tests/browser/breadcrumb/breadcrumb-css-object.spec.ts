import { expect, test } from '../test';
import source from '../fixtures/ant-design-breadcrumb-css-object-reference.json' with { type: 'json' };

/** Reads the CSS object declarations on the corresponding live nodes. */
function readBreadcrumbStyles(slots: typeof source.slots) {
  const declarations: Record<string, Record<string, string> | null> = {};

  for (const [key, { selector, properties }] of Object.entries(slots)) {
    const node = document.querySelector<HTMLElement>(selector);
    if (!node) {
      declarations[key] = null;
      continue;
    }

    const entries = properties.map(property => [property, node.style.getPropertyValue(property)]);
    declarations[key] = Object.fromEntries(entries.filter(([, value]) => value !== ''));
  }

  return declarations;
}

test.use({ viewport: source.reference.viewport, reducedMotion: 'reduce' });

test('Breadcrumb merges and clears CSS object styles while retaining a native link', async ({ page }) => {
  await page.goto('/?fixture=breadcrumb-css-object');
  const root = page.locator(source.slots.root.selector);
  const link = page.locator(source.slots.link.selector);
  const phase = page.getByLabel('Breadcrumb style phase');
  await link.focus();
  const previousRoot = await root.elementHandle();
  const previousLink = await link.elementHandle();

  for (const [index, frame] of source.frames.entries()) {
    if (index > 0) await phase.selectOption(String(index));

    await expect.poll(() => page.evaluate(readBreadcrumbStyles, source.slots))
      .toEqual(frame.declarations);
    await expect(link).toBeFocused();
    expect(await root.evaluate((node, previous) => node === previous, previousRoot)).toBe(true);
    expect(await link.evaluate((node, previous) => node === previous, previousLink)).toBe(true);
  }

  await expect(link).toHaveAttribute('href', '#css-object-first');
  await link.press('Enter');
  await expect(page).toHaveURL(/#css-object-first$/);
  await previousRoot?.dispose();
  await previousLink?.dispose();
});
