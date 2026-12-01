import type { ElementHandle, Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-notice-arrays-reference.json' with { type: 'json' };
import type { NoticeArrayProfile } from '../fixtures/notice-arrays.types';

/** Opens a notice in the fixture's custom container using the requested public method. */
async function openProfile(page: Page, sample: NoticeArrayProfile, timed = false) {
  const search = new URLSearchParams({ fixture: 'notice-arrays', sample: sample.name });
  if (timed) {
    search.set('timed', 'true');
  }
  await page.goto(`/?${search}`);
  const opener = page.getByRole('button', { name: 'Open structured notice', exact: true });
  await opener.click();
  const notice = page.locator(`#notice-portal [data-ant-${sample.family}-notice]`);
  await expect(notice).toBeVisible();
  return notice;
}

/** Invokes an owner action while retaining focus and pointer position. */
function invoke(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true }).evaluate(
    (button: HTMLButtonElement) => button.click()
  );
}

/** Reads the rendered slots, explicit fallback glyphs and observable lifecycle. */
function readNotice(page: Page, family: NoticeArrayProfile['family'], initial?: ElementHandle) {
  return page.evaluate(({ family, initial }) => {
    const portal = document.getElementById('notice-portal');
    const node = portal?.querySelector(`[data-ant-${family}-notice]`);

    /** Keeps authored leaves and detects whether the default icon is present. */
    function read(slot: string) {
      const attribute = family === 'message' ? `data-ant-message-${slot}`
        : `data-ant-notification-notice-${slot}`;
      const target = node?.querySelector(`[${attribute}]`);
      if (!target) {
        return null;
      }

      return {
        text: target.textContent.trim(),
        glyph: Boolean(target.querySelector('svg')),
        marks: [...target.querySelectorAll<HTMLElement>('[data-notice-mark]')].map(mark =>
          [mark.localName, mark.dataset.noticeMark]
        )
      };
    }

    const events = document.getElementById('notice-events')?.textContent ?? '[]';
    return {
      root: Boolean(node),
      title: read('title'),
      description: read('description'),
      icon: read('icon'),
      close: read('close'),
      actions: read('actions'),
      retained: initial && node ? initial === node : null,
      events: JSON.parse(events) as string[]
    };
  }, { family, initial });
}

/** Selects a recorded profile for a native lifecycle test. */
function profile(name: string) {
  const sample = reference.cases.find(entry => entry.name === name);
  if (!sample) {
    throw new Error(`Unknown notice profile ${name}`);
  }
  return sample as NoticeArrayProfile;
}

for (const entry of reference.cases) {
  const sample = entry as NoticeArrayProfile;
  test(`structured notice content follows ${entry.name}`, async ({ page }) => {
    const notice = await openProfile(page, sample);
    let initial: ElementHandle | undefined;
    for (const { frame, ...expected } of entry.frames) {
      if (frame === 'updated') {
        await invoke(page, 'Update structured notice');
        await expect(notice).toHaveCount(1);
      }
      else if (frame === 'closed') {
        await notice.getByRole('button', { name: 'Dismiss', exact: true }).click();
      }

      await expect.poll(() => readNotice(page, sample.family, initial)).toEqual(expected);
      if (frame === 'initial') {
        initial = await notice.elementHandle();
      }
    }
  });
}

test('keeps the focused nested Notification action during a same-key update', async ({ page }) => {
  const notice = await openProfile(page, profile('notification-update'));
  const action = notice.getByRole('button', { name: 'Action', exact: true });
  const original = await action.elementHandle();
  await action.focus();

  await invoke(page, 'Update structured notice');

  await expect(notice).toHaveAccessibleName('Title 2 Title');
  await expect(notice).toHaveAccessibleDescription('Description 2 Description');
  await expect(action).toBeFocused();
  expect(await action.evaluate((node, previous) => node === previous, original)).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page.locator('#notice-presses')).toHaveText('1');
});

for (const name of ['message-open', 'notification-mixed']) {
  test(`editing the mounted ${name} array leaves the deadline intact`, async ({ page }) => {
    const sample = profile(name);
    await page.clock.install();
    const notice = await openProfile(page, sample, true);
    const message = sample.family === 'message';
    const title = notice.locator(message
      ? '[data-ant-message-title]' : '[data-ant-notification-notice-title]');
    const first = message ? 'Message 1 Message' : 'Title 1 Title';
    const updated = message ? 'Message 2 Message' : 'Title 2 Title';
    const original = await notice.elementHandle();
    await expect(title).toHaveText(first);
    await page.clock.runFor(3000);

    await invoke(page, 'Mutate nested array');

    await expect(title).toHaveText(updated);
    expect(await notice.evaluate((node, previous) => node === previous, original)).toBe(true);
    await expect(page.locator('#notice-events')).toHaveText('[]');
    await page.clock.runFor(2400);
    await expect(notice).toHaveCount(0);
    await expect(page.locator('#notice-events')).toHaveText(
      message ? '["close","then"]' : '["close"]'
    );
  });
}
