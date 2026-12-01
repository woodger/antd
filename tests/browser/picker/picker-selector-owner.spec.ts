import type { Page } from '@playwright/test';
import observation from '../../reference/ant-design-picker-selector-owner-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: 'en-US',
  timezoneId: 'UTC'
});
const fixedTime = new Date(observation.reference.time);
type Profile = typeof observation.react[number]['profile'];

/** Replays a real pointer gesture, including focus lost before the mouse release. */
async function clickSelector(page: Page, profile: Profile) {
  await page.clock.setFixedTime(fixedTime);
  const query = new URLSearchParams({
    scenario: 'click-owner',
    kind: profile.kind,
    reaction: profile.reaction,
    authored: String(profile.authored)
  });
  await page.goto('/picker-selector.html?' + query);
  if (profile.authored) {
    await expect(page.locator('#owner-start')).toHaveJSProperty('localName', 'textarea');
  }

  const target = page.locator(
    profile.target === 'prefix' ? '[data-owner-prefix]' : '#owner-' + profile.target
  );
  await expect(target).toBeVisible();
  const bounds = await target.boundingBox();
  if (!bounds) throw new Error('Picker selector target has no geometry');

  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.evaluate(async () => {
    for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
  });
}

/** Reads the pointer ledger and the surviving field and popup. */
function readPicker(page: Page) {
  return page.evaluate(() => {
    const active = document.activeElement;
    const focus = active?.hasAttribute('data-picker-multiple-input') ? 'multiple'
      : active?.id === 'owner-start' ? 'start' : active?.id === 'owner-end' ? 'end' : 'outside';
    const root = document.querySelector('.owner-picker');
    const editors = root?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
    const popup = document.querySelector('[data-picker-popup]:not([hidden]):not([inert])');
    const ledger = document.getElementById('owner-events')?.textContent;
    const revision = document.getElementById('owner-revision')?.textContent;
    if (!ledger || revision == null) throw new Error('Missing picker owner output');

    return {
      events: JSON.parse(ledger) as unknown[][],
      revision: Number(revision),
      focus,
      open: Boolean(popup?.getClientRects().length),
      mounted: Boolean(root),
      values: [editors?.[0]?.value ?? null, editors?.[1]?.value ?? null]
    };
  });
}

for (const { profile, errors: _, ...reference } of observation.react) {
  const { kind, reaction, target, authored } = profile;
  test(`Picker completes the selector action for ${kind} / ${reaction} / ${target} / ${authored}`, async ({ page }) => {
    await clickSelector(page, profile);

    const native = observation.native.find(({ profile }) =>
      profile.kind === kind && profile.reaction === reaction
      && profile.target === target && profile.authored === authored);
    const { profile: _profile, ...expected } = native ?? { profile, ...reference };
    await expect.poll(() => readPicker(page)).toEqual(expected);
    if (!expected.mounted) {
      await expect(page.locator('.owner-picker')).toHaveCount(0);
      await expect(page.locator('[data-picker-popup]')).toHaveCount(0);
    }
  });
}
