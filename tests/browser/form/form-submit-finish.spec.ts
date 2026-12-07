import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../../reference/ant-design-form-submit-finish-reference.json'
  with { type: 'json' };

/** Mounts the same form configuration as the source comparison. */
async function open(page: Page, profile: Record<string, string | boolean | undefined>) {
  const query = new URLSearchParams({ fixture: 'form-submit-finish' });
  for (const [name, value] of Object.entries(profile)) {
    if (value !== undefined) query.set(name, String(value));
  }
  await page.goto('/?' + query);
  await expect(page.locator('#form-submit-finish-fixture')).toBeVisible();
}

/** Waits for the validator to hold the submission so the test can change its owner. */
async function startValidation(page: Page, submit: string) {
  await page.getByRole('button', { name: submit, exact: true }).click();
  const release = page.getByRole('button', { name: 'Release validation', exact: true });
  await expect(release).toBeEnabled();
  await expect(page.locator('#form-submitting')).toHaveText('true');

  return release;
}

/** Commits a changed listener before allowing the validator to settle. */
async function changeListenersWhileValidating(page: Page, submit: string, pending: unknown[][]) {
  const release = await startValidation(page, submit);
  await page.getByRole('button', { name: 'Change listeners', exact: true }).click();
  await expect(page.locator('#form-submit-version')).toHaveText('1');
  await expect(page.locator('#form-submit-events')).toHaveText(JSON.stringify(pending));
  await release.click();
}

for (const { profile, pending, events, mounted, revision } of reference.cases) {
  test(`Form resolves its ${profile.id} submission with the observed callbacks`, async ({ page }) => {
    await open(page, profile);
    await changeListenersWhileValidating(page, profile.submit, pending);

    await expect(page.locator('#form-submitting')).toHaveText('false');
    await expect(page.locator('#form-submit-events')).toHaveText(JSON.stringify(events));
    await expect(page.locator('#form-submit-version')).toHaveText(String(revision));
    await expect(page.locator('form#source')).toHaveCount(mounted ? 1 : 0);
  });
}

test('A structural model captures Form completion before notifying its providers', async ({ page }) => {
  await open(page, { model: 'structural', update: 'replace', provider: true, inside: 'replace' });
  await changeListenersWhileValidating(page, 'Submit ref', [['validate', 'Ada']]);

  await expect(page.locator('#form-submit-events')).toHaveText(JSON.stringify([
    ['validate', 'Ada'], ['inner', 1, 'Ada'], ['outer', 1, 'Ada'], ['finish', 1, 'Ada']
  ]));
  await expect(page.locator('#form-submit-version')).toHaveText('2');
  await expect(page.locator('#form-submitting')).toHaveText('false');
});

test('An explicit submission retains its caller callback and notifies providers once', async ({ page }) => {
  await open(page, { update: 'replace', provider: true, inside: 'replace' });
  await changeListenersWhileValidating(page, 'Submit explicit callback', [['validate', 'Ada']]);

  await expect(page.locator('#form-submit-events')).toHaveText(JSON.stringify([
    ['validate', 'Ada'], ['inner', 1, 'Ada'], ['outer', 1, 'Ada'],
    ['explicit', 'Ada'], ['result', 'success']
  ]));
  await expect(page.locator('#form-submitting')).toHaveText('false');
});

for (const [model, version] of [['forwarded', 1], ['wrapped', 0]] as const) {
  test(`Form completes submission through a ${model} callback`, async ({ page }) => {
    await open(page, { model, update: 'replace', provider: true, inside: 'replace' });
    await changeListenersWhileValidating(page, 'Submit model', [['validate', 'Ada']]);

    await expect(page.locator('#form-submit-events')).toHaveText(JSON.stringify([
      ['validate', 'Ada'], ['inner', 1, 'Ada'], ['outer', 1, 'Ada'], ['finish', version, 'Ada']
    ]));
    await expect(page.locator('#form-submitting')).toHaveText('false');
  });
}

test('Form detaches a pending validation before any completion is delivered', async ({ page }) => {
  await open(page, { provider: true });
  const release = await startValidation(page, 'Submit');

  await page.getByRole('button', { name: 'Detach form', exact: true }).click();
  await expect(page.locator('form#source')).toHaveCount(0);
  await release.click();

  await expect(page.locator('#form-submitting')).toHaveText('false');
  await expect(page.locator('#form-submit-events')).toHaveText('[["validate","Ada"]]');
});
