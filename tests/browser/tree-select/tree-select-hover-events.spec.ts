import type { Locator } from '@playwright/test';
import observation from '../../reference/ant-design-tree-select-hover-events-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

// An authored native handler observes the button's DOM boundary, including the nested popup.
const nativeReplacementEvents = [
  [['own-enter', 'mouseenter', 'replacement']],
  [],
  [],
  [['own-leave', 'mouseleave', 'replacement']],
  [['own-enter', 'mouseenter', 'replacement']],
  [['own-leave', 'mouseleave', 'replacement']]
];

for (const { profile, frames } of observation.react) {
  test(`matches the TreeSelect selector hover boundary for ${profile}`, async ({ page }) => {
    const query = new URLSearchParams({ profile, hover: 'true' });
    await page.goto('/tree-select-press-events.html?' + query);
    const popup = page.locator('.ant-select-dropdown:popover-open');
    const outside = page.locator('#outside');
    const targets = new Map<string, Locator>([
      ['option', popup.getByText('Alpha', { exact: true })],
      ['editor', page.locator(profile === 'raw' ? '#replacement' : '#source-search')],
      ['outside', outside]
    ]);
    const ledger = page.locator('#press-events');
    const expected: string[][] = [];
    await outside.hover();

    for (const [index, { action, events }] of frames.entries()) {
      const target = targets.get(action);
      if (!target) throw new Error(`Unknown hover target ${action}`);

      await target.hover();

      if (profile === 'raw') {
        const publicEvents = events.filter(([name]) => !name.startsWith('own-'));
        expected.push(...publicEvents, ...nativeReplacementEvents[index]);
      }
      else {
        expected.push(...events);
      }
      await expect(ledger, action).toHaveText(JSON.stringify(expected));
    }
  });
}
