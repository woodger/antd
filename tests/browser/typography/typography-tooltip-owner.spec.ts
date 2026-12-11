import registry from '../../porting-registry';
import reference from '../../reference/ant-design-typography-tooltip-owner-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ locale: reference.reference.locale, timezoneId: reference.reference.timeZone });

for (const { update, trigger, mounted, content, events } of reference.cases) {
  const title = `Typography completes ${trigger} after the tooltip owner updates (${update})`;
  test(title, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/?fixture=typography-tooltip-owner&update=${update}&trigger=${trigger}`);
    const field = page.locator('#owner-text');
    const tooltip = page.getByRole('tooltip', { includeHidden: true });
    const output = page.locator('#owner-events');
    const original = await field.elementHandle();
    const button = trigger === 'contextMenu' ? 'right' : 'left';

    try {
      await field.click({ button });

      await expect(output).toHaveText(JSON.stringify(events));
      await expect(field).toHaveCount(mounted ? 1 : 0);
      if (mounted) {
        expect(await field.evaluate((node, previous) => node === previous, original)).toBe(true);
      }
      if (content === null) {
        await expect(tooltip).toHaveCount(0);
      }
      else {
        await expect(tooltip).toBeVisible();
        await expect(tooltip).toHaveText(content);
      }
    }
    finally {
      await original.dispose();
    }
  });
}
