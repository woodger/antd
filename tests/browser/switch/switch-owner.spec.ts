import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import source from '../../reference/ant-design-switch-owner-reference.json' with { type: 'json' };

type Profile = (typeof source.profiles)[number];
type EventLog = (string | number | boolean)[][];
test.use({ viewport: source.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Reads the state and events visible through the native button and its owner. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const button = document.querySelector<HTMLButtonElement>('[role="switch"]');
    const owner = document.getElementById('switch-owner-state');
    const events = document.getElementById('switch-owner-events');

    return {
      checked: button?.getAttribute('aria-checked') ?? null,
      disabled: button?.disabled ?? null,
      owner: JSON.parse(owner?.textContent ?? 'null'),
      events: JSON.parse(events?.textContent ?? '[]')
    };
  });
}

/** Adds the Svelte binding and native callback steps to the React callback trace. */
function nativeTrace(events: EventLog, local: boolean | undefined): EventLog {
  const expected: EventLog = [];
  for (const entry of events) {
    const [kind, revision, value, , tag] = entry;
    if (kind === 'change') {
      if (!local) expected.push(['binding', revision, value]);
      expected.push(['checked', revision, value]);
    }
    expected.push(entry);
    if (kind === 'key') expected.push(['native-key', revision, value, tag, true]);
  }
  return expected;
}

/** Replays the original physical actions and checks their whole callback sequence. */
async function replay(page: Page, profile: Profile, phase = 'change') {
  const { scenario, frames } = profile;
  await page.goto(`/?fixture=switch-owner&profile=${scenario.id}&phase=${phase}`);
  const button = page.getByRole('switch', { name: 'Owner switch', exact: true });

  for (const { action, errors, events, ...state } of frames) {
    await test.step(action, async () => {
      expect(errors).toEqual([]);
      if (action === 'Click') await button.click();
      else if (action !== 'mount') await button.press(action);

      await expect.poll(() => snapshot(page)).toEqual({ ...state, events: nativeTrace(events, scenario.local) });
    });
  }
}

for (const profile of source.profiles) {
  test('Switch retains its current action during ' + profile.scenario.id, async ({ page }) => {
    await replay(page, profile);
  });
}

const removed = source.profiles.find(({ scenario }) => scenario.id === 'click-unmounts-from-change');
if (!removed) throw new Error('Missing Switch removal trace');

for (const phase of ['binding', 'checked'] as const) {
  test('Switch finishes the originating callbacks when the ' + phase + ' handler unmounts it', async ({ page }) => {
    await replay(page, removed, phase);
  });
}

test('Switch focus and blur still target the same button after synchronous owner replacement', async ({ page }) => {
  await page.goto('/?fixture=switch-owner&profile=click-replaces-owner');
  const button = page.getByRole('switch', { name: 'Owner switch', exact: true });
  const original = await button.elementHandle();

  await button.click();
  await expect(button).toBeFocused();
  await page.getByRole('button', { name: 'Blur ref', exact: true }).dispatchEvent('click');
  await expect(button).not.toBeFocused();

  await page.getByRole('button', { name: 'Focus ref', exact: true }).dispatchEvent('click');
  await expect(button).toBeFocused();
  expect(await button.evaluate((node, previous) => node === previous, original)).toBe(true);
});
