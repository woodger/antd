import reference from '../../reference/ant-design-breadcrumb-menu-options-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { pauseOutsidePressClock } from '../popup/overlay-outside-press-driver';
import { expect, test } from '../test';
import {
  observeBreadcrumbMenuOrigin, observeBreadcrumbMenuTitles, type BreadcrumbMenuOptionProfile
} from './breadcrumb-menu-options-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Mounts the fixture against the built package with the reference clock. */
async function openFixture(
  page: Parameters<typeof observeBreadcrumbMenuOrigin>[0],
  profile: BreadcrumbMenuOptionProfile
) {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
  });
  await page.goto(`/select-components-hydration.html?profile=${profile}`);
  await pauseOutsidePressClock(page);
  await page.addScriptTag({ type: 'module', url: '/breadcrumb-menu-options.client.ts' });
  await page.locator('#breadcrumb-options-owner').waitFor();
}

for (const profile of ['snippet', 'renderer'] as const) {
  test(`Breadcrumb passes the original menu to its ${profile} when items exist`, async ({ page }) => {
    await openFixture(page, profile);

    expect(await observeBreadcrumbMenuOrigin(page)).toEqual(reference.cases[profile]);
  });
}

test('Dropdown keeps popup content and focus when the owner removes its menu items', async ({
  page
}) => {
  await openFixture(page, 'dropdown');

  expect(await observeBreadcrumbMenuOrigin(page)).toEqual(reference.cases.dropdown);
});

test('Breadcrumb resolves entry titles and keeps the original command label values', async ({
  page
}) => {
  const source = reference.cases.titles;
  const [fallback, preferred] = source.titles.branches;
  const href = '#options/details';
  const label = 'Relative title';
  const linkSelection = source.events.find(([type, key]) =>
    type === 'select' && key === 'relative');
  expect(linkSelection?.at(-1)).toEqual({ tag: 'a', children: label, href });
  expect(preferred.title).toBeNull();

  await openFixture(page, 'titles');

  // Svelte retains the native title and exposes link text as the command label.
  expect(await observeBreadcrumbMenuTitles(page)).toEqual({
    ...source,
    titles: {
      ...source.titles, branches: [fallback, { ...preferred, title: 'Native hint' }]
    },
    events: source.events.map(event => event === linkSelection
      ? [...event.slice(0, -1), label] : event)
  });
});
