import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../test';
import reference from '../../reference/ant-design-picker-document-scroll-reference.json'
  with { type: 'json' };

const { width, locale, timeZone: timezoneId } = reference.reference;
const panel = '[data-picker-popup]';
test.use({ locale, timezoneId });

type FixtureProfile = (typeof reference.cases)[number]['profile'] & { anchorTop?: number };

/** Mounts the matching picker in a document with the measured pre-existing scroll behavior. */
async function openFixture(page: Page, profile: FixtureProfile) {
  const query = new URLSearchParams({ fixture: 'picker-document-scroll', kind: profile.kind });
  if (profile.container) query.set('container', profile.container);
  await page.setViewportSize({ width, height: profile.height });
  await page.goto('/?' + query);
  const fixture = page.locator('#picker-document-scroll-fixture');
  await expect(fixture).toBeVisible();
  if (profile.anchorTop) {
    await fixture.evaluate((node, top) => { node.style.top = `${top}px`; }, profile.anchorTop);
  }
  if (profile.pageHeight) {
    await page.evaluate(height => { document.body.style.minHeight = `${height}px`; },
      profile.pageHeight);
  }
}

/** Uses the scrolling element so the assertion measures the actual page scrollbar. */
function scrollRange(page: Page) {
  return page.evaluate(() => {
    const root = document.scrollingElement;
    if (!root) throw new Error('The document has no scrolling element');

    return root.scrollHeight - root.clientHeight;
  });
}

/** Scrolls the document with an actual wheel event outside the calendar and time columns. */
async function exposeBottom(page: Page, action: Locator, height: number) {
  const box = await action.boundingBox();
  if (!box) throw new Error('The bottom action is not rendered');

  const range = await scrollRange(page);
  const overflow = box.y + box.height - height;
  const distance = Math.min(range, Math.max(0, Math.ceil(overflow) + 4));
  if (distance) {
    await page.mouse.move(width - 42, height / 2);
    await page.mouse.wheel(0, distance);
  }

  await expect(action).toBeInViewport({ ratio: 1 });
}

/** Closes from outside the top layer and brings the editor back to its initial viewport. */
async function closePicker(page: Page) {
  await page.locator('#picker-scroll-outside').click();
  const popup = page.locator(panel);
  await expect(popup).toHaveAttribute('hidden');
  await expect(popup).not.toHaveAttribute('data-picker-document-scroll');
  await page.evaluate(() => scrollTo(0, 0));
}

for (const sample of reference.cases) {
  const { profile, closed, opened, afterWheel, afterTab, afterClick, afterEnter } = sample;
  test(`Picker keeps the bottom of the ${profile.id} panel operable`, async ({ page }) => {
    await openFixture(page, profile);
    const initialRange = await scrollRange(page);
    expect(initialRange > 0).toBe(closed.scrollRange > 0);

    const input = page.locator('#picker-scroll-field');
    const popup = page.locator(panel);
    const action = popup.locator('[data-scroll-action]');
    const calls = page.locator('#picker-scroll-actions');
    await input.click();
    await expect(action).toBeVisible();
    const extendsPage = opened.scrollRange > closed.scrollRange;
    await expect.poll(async () => await scrollRange(page) > initialRange).toBe(extendsPage);
    const openingTop = await popup.evaluate(node => node.getBoundingClientRect().y + scrollY);

    await exposeBottom(page, action, profile.height);
    await expect.poll(() => page.evaluate(() => scrollY > 0)).toBe(afterWheel.scrollY > 0);
    if (afterWheel.scrollY > 0) {
      await expect.poll(() => popup.evaluate(node => node.getBoundingClientRect().y + scrollY))
        .toBeCloseTo(openingTop, 0);
    }
    const box = await action.boundingBox();
    if (!box) throw new Error('The scrolled action is missing');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(calls).toHaveText(String(afterClick.calls));

    await closePicker(page);
    await expect.poll(() => scrollRange(page)).toBe(initialRange);

    await input.click();
    await popup.locator('[data-scroll-first]').focus();
    await page.keyboard.press('Tab');

    expect(afterTab.focused).toBe(true);
    await expect(action).toBeFocused();
    await expect(action).toBeInViewport({ ratio: 1 });
    await expect.poll(() => page.evaluate(() => scrollY > 0)).toBe(afterTab.scrollY > 0);
    await page.keyboard.press('Enter');
    await expect(calls).toHaveText(String(afterEnter.calls));
    await closePicker(page);
    await expect.poll(() => scrollRange(page)).toBe(initialRange);
  });
}

test('DatePicker commits a bottom-row date after viewport resize', async ({ page }) => {
  await openFixture(page, { id: 'resize', kind: 'date', height: 720 });
  const input = page.locator('#picker-scroll-field');
  await input.click();
  const popup = page.locator(panel);
  await expect(popup).toHaveCSS('position', 'fixed');
  const original = await popup.elementHandle();

  await page.setViewportSize({ width, height: 240 });
  const confirm = popup.getByRole('button', { name: 'OK', exact: true });
  await expect(popup).toHaveCSS('position', 'absolute');
  await page.setViewportSize({ width, height: 720 });
  await expect(popup).toHaveCSS('position', 'fixed');
  await expect.poll(() => scrollRange(page)).toBe(0);
  await page.setViewportSize({ width, height: 240 });
  await expect(popup).toHaveCSS('position', 'absolute');
  await exposeBottom(page, confirm, 240);
  expect(await popup.evaluate((node, previous) => node === previous, original)).toBe(true);

  const date = popup.getByRole('button', { name: '2026-05-29', exact: true });
  await expect(date).toBeInViewport({ ratio: 1 });
  await date.click();
  await confirm.click();

  await expect(input).toHaveValue('2026-05-29');
  await expect(popup).toHaveAttribute('hidden');
  await expect(popup).not.toHaveAttribute('data-picker-document-scroll');
  await expect.poll(() => scrollRange(page)).toBe(0);
});

test('DatePicker exposes both edges when the top placement would clip the panel', async ({ page }) => {
  const { profile, opened } = reference.aboveDocument;
  expect(opened.first?.[1]).toBeLessThan(0);
  expect(opened.scrollRange).toBe(0);
  await openFixture(page, profile);
  await page.locator('#picker-scroll-field').click();

  const popup = page.locator(panel);
  const first = popup.locator('[data-scroll-first]');
  await expect(first).toBeInViewport({ ratio: 1 });
  const docTop = await popup.evaluate(node => node.getBoundingClientRect().y + scrollY);
  await first.focus();
  await page.keyboard.press('Tab');

  const last = popup.locator('[data-scroll-action]');
  await expect(last).toBeFocused();
  await expect(last).toBeInViewport({ ratio: 1 });
  await expect.poll(() => popup.evaluate(node => node.getBoundingClientRect().y + scrollY))
    .toBeCloseTo(docTop, 0);
  await page.keyboard.press('Enter');
  await expect(page.locator('#picker-scroll-actions')).toHaveText('1');
  await closePicker(page);
  await expect.poll(() => scrollRange(page)).toBe(0);
});
