import { test, expect } from './test';
import { fixtureHref } from './fixtures/fixture-route';
import catalog from './fixtures/catalog.json' with { type: 'json' };

const routes = catalog.map(entry => ({
  ...entry,
  selector: entry.rootSelector ?? `[id="${entry.root}"]`
}));

// Variants of one fixture can share a root. Each mounted root must still be unique.
const selectors = [...new Set(routes.map(route => route.selector))];

for (const entry of routes) test(`isolated fixture mounts ${entry.id}`, async ({ page }) => {
  await page.goto(`/${fixtureHref(entry)}`);

  await expect(page.getByRole('heading', { name: 'Component browser fixtures', exact: true }))
    .toBeVisible();
  const root = page.locator(entry.selector);
  await expect(root).toHaveCount(1);

  const variants = routes.filter(route => route.selector === entry.selector);
  if (variants.length > 1 && entry.kind) {
    await expect(root).toHaveAttribute('data-fixture-kind', entry.kind);
  }

  // Fixed and absolutely positioned controls can leave their wrapper with zero height.
  const visible = entry.visibleChild ? root.locator(entry.visibleChild) : root;
  await expect(visible).toBeVisible();

  const mounted = await page.evaluate(
    roots => roots.filter(selector => document.querySelector(selector)),
    selectors
  );
  expect(mounted).toEqual([entry.selector]);
});

test(
  'isolated fixtures do not request unrelated fixture modules and retain shared context controls',
  async ({ page }) => {
    const fixtureRequests: string[] = [];

    page.on(
      'request',
      request => {
        if(/\/(?:Components|.*Fixtures)\.svelte(?:\?|$)/.test(request.url()))
          fixtureRequests.push(request.url());
      }
    );
    await page.goto('/?fixture=avatar-group');

    await expect(page.locator('#fixture-avatar-group')).toBeVisible();
    expect(fixtureRequests.some(url => /\/Components\.svelte/.test(url))).toBe(false);
    expect(fixtureRequests.some(url => /\/AvatarFixtures\.svelte/.test(url)))
      .toBe(false);
    expect(fixtureRequests.some(url => /\/AvatarGroupFixtures\.svelte/.test(url)))
      .toBe(true);

    await page.getByRole('checkbox', { name: 'English locale', exact: true }).check();

    await expect(page.locator('#fixture-avatar-group')).toHaveAccessibleName('Members');

    await page.getByRole('checkbox', { name: 'Right to left', exact: true }).check();

    await expect(page.locator('#fixture-avatar-group')).toHaveAttribute('dir', 'rtl');
  }
);

test('the original fixture address retains the complete integration page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('heading', { name: 'Component browser fixtures' }).waitFor();

  await expect(page.locator('#input-fixture')).toBeVisible();
  await expect(page.locator('#avatar-group-fixture')).toBeVisible();
  await expect(page.locator('#form-fixture')).toBeVisible();
});

test(
  'unknown and duplicate fixture selectors show a clear error without mounting the full page',
  async ({ page }) => {
    for(const query of ['unknown', 'avatar&fixture=badge']) {
      await page.goto(`/?fixture=${query}`);
      await expect(page.getByRole('alert')).toContainText('Unknown fixture');
      await expect(page.locator('#input-fixture')).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'avatar', exact: true })).toHaveAttribute(
        'href',
        '?fixture=avatar'
      );
      await expect(page.getByRole('link', { name: 'select-token-owner', exact: true }))
        .toHaveAttribute('href', '?fixture=select-token-owner&profile=steady-tags');
    }
  }
);
