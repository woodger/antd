import { test, expect } from '../test';
import reference from '../../reference/ant-design-form-provider-events-reference.json'
  with { type: 'json' };

for (const { profile, events } of reference.cases) {
  const id = `${profile.event} with ${profile.update} from ${profile.at}`;
  test(`FormProvider delivers the observed listeners for ${id}`, async ({ page }) => {
    const search = new URLSearchParams({ fixture: 'form-provider-events', ...profile });
    await page.goto('/?' + search);
    await expect(page.locator('#form-provider-events-fixture')).toBeVisible();
    await expect(page.locator('form#peer')).toBeVisible();

    const input = page.locator('#provider-value');
    const submit = page.getByRole('button', { name: 'Submit', exact: true });
    const trace = page.locator('#form-provider-events');
    const formCallback = profile.event === 'change' ? 'fields' : 'finish';
    const end = events.findIndex(([name]) => name === formCallback);
    expect(end).toBeGreaterThan(0);

    if (profile.event === 'change') {
      await input.fill('first');
    }
    else {
      await submit.click();
    }

    await expect(trace).toHaveText(JSON.stringify(events.slice(0, end + 1)));
    await expect(page.locator('form#updated')).toBeVisible();
    await expect(page.locator('form#peer')).toHaveCount(0);

    if (profile.event === 'change') {
      await input.fill('second');
    }
    else {
      await submit.click();
    }

    await expect(trace).toHaveText(JSON.stringify(events));
  });
}
