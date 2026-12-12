import { expect, test } from '../test';
import reference from '../../reference/ant-design-pagination-local-state-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import {
  actOnLocalPager, localPager, paginationLocalStateCases, readLocalPager
} from './pagination-local-state-driver';

test.use({ viewport: reference.reference.viewport, locale: reference.reference.locale });

const fixture = '/?fixture=pagination-local-state&profile=';

for (const [id, frames] of Object.entries(reference.cases)) {
  const profile = paginationLocalStateCases.find(candidate => candidate.id === id);
  if (!profile) throw new Error(`Unknown Pagination profile ${id}`);

  test(`Pagination matches React across props replacement during ${id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(fixture + id);
    const pager = localPager(page);
    const original = await pager.elementHandle();

    for (const { action, ...frame } of frames) {
      await test.step(action, async () => {
        if (action !== 'mount') {
          const interaction = profile.actions.find(candidate => candidate === action);
          if (!interaction) throw new Error(`Unknown Pagination action ${action}`);
          await actOnLocalPager(page, interaction, profile.prefixCls);
        }
        // The native pager moves focus to the active page when its Next button becomes disabled.
        const expected = id === 'page-and-size' && action === 'next' && frame.page === '3'
          ? { ...frame, focus: 'page' } : frame;
        await expect.poll(() => readLocalPager(page, profile.prefixCls)).toEqual(expected);
      });
    }

    const sameList = await pager.evaluate((node, before) => node === before, original);
    expect(sameList).toBe(!profile.hideOnSinglePage);
    await original.dispose();
  });
}

test('Pagination keeps rejecting function bindings authoritative after props replacement', async ({ page }) => {
  await page.goto(fixture + 'page-and-size&binding');
  await actOnLocalPager(page, 'next');
  await actOnLocalPager(page, 'twenty');

  const rejected = [
    ['bind-current', 2], ['change', 2, 10],
    ['bind-size', 20], ['bind-current', 1], ['size', 1, 20], ['change', 1, 20]
  ];
  await expect.poll(() => readLocalPager(page)).toMatchObject({
    page: '1', size: 'Ten', revision: 2, events: rejected
  });

  await page.getByRole('button', { name: 'Accept pager writes' }).click();
  await actOnLocalPager(page, 'next');
  await actOnLocalPager(page, 'twenty');

  const accepted = [
    ...rejected,
    ['bind-current', 2], ['change', 2, 10],
    ['bind-size', 20], ['bind-current', 2], ['size', 2, 20], ['change', 2, 20]
  ];
  await expect.poll(() => readLocalPager(page)).toMatchObject({
    page: '2', size: 'Twenty', revision: 4, events: accepted
  });

  await page.getByRole('button', { name: 'Release pager values' }).click();

  await expect.poll(() => readLocalPager(page)).toMatchObject({
    page: '1', size: 'Ten', revision: 4, events: accepted
  });
});
