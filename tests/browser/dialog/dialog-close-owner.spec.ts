import { expect, test } from '../test';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-dialog-close-owner-reference.json'
  with { type: 'json' };

test.use({ locale: reference.reference.locale });

for (const { component, owner, events } of reference.cases) {
  const action = owner === 'remove' ? 'removes the dialog' : 'replaces its props';
  test(`${component} keeps the initiating close listeners when its binding ${action}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/?fixture=dialog-close-owner&component=${component}&owner=${owner}`);
    const fixture = page.locator('#dialog-close-owner-fixture');
    const dialog = page.getByRole('dialog');

    await dialog.getByRole('button', { name: 'Close', exact: true }).click();

    await expect(dialog).toBeHidden();
    await expect(fixture).toHaveAttribute('data-revision', '1');
    await expect(fixture.locator('#dialog-close-owner-events')).toHaveText(JSON.stringify([
      ['binding', false, 0], ...events
    ]));
    if (owner === 'remove') {
      await expect(page.locator('dialog')).toHaveCount(0);
    }
  });
}
