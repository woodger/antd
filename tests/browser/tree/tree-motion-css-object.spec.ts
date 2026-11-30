import type { Page } from '@playwright/test';
import source from '../fixtures/ant-design-tree-motion-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { readTreeMotionStyles } from '../tree-motion-metrics';

test.use({ viewport: source.reference.viewport, reducedMotion: 'no-preference' });

/** Mounts the selected profile and exposes the actual motion group and branch switcher. */
async function openFixture(page: Page, profile: string) {
  await page.goto('/select-components-hydration.html?profile=' + profile);
  await page.addScriptTag({ type: 'module', url: '/tree-motion-css-object.client.ts' });
  const group = page.locator('.ant-tree-treenode-motion');
  const switcher = page.getByRole('treeitem', { name: 'Branch', exact: true })
    .locator('[data-ant-tree-switcher]');
  await expect(switcher).toBeVisible();

  return {
    group,
    toggle: () => switcher.dispatchEvent('click'),
    rows: () => page.locator('.ant-tree-title').allTextContents(),
    read: () => group.evaluate(readTreeMotionStyles, source.settings.properties)
  };
}

test('Tree matches source CSS styles and callback order during appear and leave', async ({ page }) => {
  const sample = source.cases.find(entry => entry.profile === 'phases');
  if (!sample?.phases || !sample.trace) {
    throw new Error('Missing Tree motion phase measurements');
  }
  const { group, toggle, rows, read } = await openFixture(page, sample.profile);
  expect(await rows()).toEqual(sample.before);

  for (const phase of sample.phases) {
    await toggle();
    const activeClass = new RegExp('tree-style-motion-' + phase.phase + '-active');
    await expect(group).toHaveClass(activeClass);

    const starts = JSON.parse(await page.locator('[data-probe-starts]').textContent() ?? 'null');
    expect(starts[phase.phase], phase.phase + ' start styles').toEqual(phase.start);
    expect(await read(), phase.phase + ' active styles').toEqual(phase.active);
    await group.dispatchEvent('transitionend', { propertyName: 'height' });
    await expect(group).toHaveCount(0);
    expect(await rows()).toEqual(phase.after);
  }

  await expect(page.locator('[data-probe-trace]')).toHaveText(JSON.stringify(sample.trace));
});

test('Tree updates event CSS styles on the same steady motion group', async ({ page }) => {
  const sample = source.cases.find(entry => entry.profile === 'steady');
  if (!sample?.initial || !sample.updated) {
    throw new Error('Missing steady Tree motion measurements');
  }
  const { group, toggle, rows, read } = await openFixture(page, sample.profile);
  expect(await rows()).toEqual(sample.before);

  await toggle();
  await expect(group).toBeVisible();
  expect(await read()).toEqual(sample.initial);
  const original = await group.elementHandle();

  await page.getByRole('button', { name: 'Clear motion style' }).click();
  expect(await read()).toEqual(sample.updated);
  expect(await group.evaluate((node, original) => node === original, original)).toBe(sample.sameGroup);
  expect(await rows()).toEqual(sample.after);
  await original?.dispose();
});
