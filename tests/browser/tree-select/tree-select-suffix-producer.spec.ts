import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-tree-select-suffix-producer-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { readTreeSelectSuffixProducer } from './tree-select-suffix-producer-driver';

interface Frame {
  surface: ReturnType<typeof readTreeSelectSuffixProducer>;
  info: (string | boolean)[][] | null;
  events: (string | boolean)[][];
}

test.use({ viewport: reference.reference.viewport, locale: reference.reference.locale });

/** Reads the producer argument without moving the active element. */
async function expectFrame(page: Page, frame: Frame) {
  await expect.poll(async () => {
    await page.getByRole('button', { name: 'Read suffix info' }).dispatchEvent('click');
    return {
      surface: await page.evaluate(readTreeSelectSuffixProducer),
      report: await page.locator('[data-suffix-info]').textContent(),
      events: await page.locator('[data-suffix-events]').textContent()
    };
  }).toEqual({ surface: frame.surface, report: JSON.stringify(frame.info), events: JSON.stringify(frame.events) });
}

for (const source of reference.cases) {
  test('TreeSelect computes the suffix for ' + source.profile, async ({ page }) => {
    await page.goto('/?fixture=tree-select-suffix-producer&profile=' + source.profile);
    await expectFrame(page, source.initial);

    if (source.fallback) {
      await page.getByRole('button', { name: 'Use fallback' }).dispatchEvent('click');
      await expectFrame(page, source.fallback);
    }

    const live = source.live;
    if (!live) {
      return;
    }

    const editor = page.getByRole('combobox');
    const initial = await editor.elementHandle();
    await page.locator('[data-suffix-art="closed"]').click();
    await expectFrame(page, live.pressed);
    await editor.fill(live.queried.surface.editor?.value ?? '');
    await expectFrame(page, live.queried);
    await page.getByRole('button', { name: 'Suffix action' }).focus();
    await expectFrame(page, live.nestedFocus);

    await editor.focus();
    await page.getByRole('button', { name: 'Hide suffix' }).dispatchEvent('click');
    await expectFrame(page, live.hidden);
    await page.getByRole('button', { name: 'Restore suffix' }).dispatchEvent('click');
    await expectFrame(page, live.restored);
    expect(await editor.evaluate((node, previous) => node === previous, initial)).toBe(live.sameEditor);

    await editor.press('Escape');
    await expectFrame(page, live.escaped);
    await page.getByRole('button', { name: 'Outside' }).focus();
    await expectFrame(page, live.blurred);
  });
}
