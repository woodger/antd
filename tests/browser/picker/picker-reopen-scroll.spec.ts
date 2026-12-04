import type { Locator, Page } from '@playwright/test';
import reference from '../../reference/ant-design-picker-reopen-scroll-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

const source = reference.reference;
const now = new Date(source.now);
test.use({ viewport: source.viewport, locale: source.locale, timezoneId: source.timeZone });

/** Reads only the rendered minute rows, independent of the panel implementation. */
function readMinuteColumn(column: Element) {
  const selected = column.querySelector('.ant-picker-time-panel-cell-selected');
  const disabled = column.querySelector('.ant-picker-time-panel-cell-disabled');
  return {
    scroll: column.scrollTop,
    first: column.querySelector('li')?.offsetHeight ?? null,
    selected: selected?.getAttribute('data-value')
      ?? selected?.getAttribute('data-picker-time-value') ?? null,
    firstDisabled: disabled?.getAttribute('data-value')
      ?? disabled?.getAttribute('data-picker-time-value') ?? null
  };
}

interface Frame {
  column: ReturnType<typeof readMinuteColumn>;
  fields: string[][];
  focus: string;
  events: unknown[][];
}

/** Compares visible position, selection, focused field, values and events with the same source step. */
async function expectFrame(page: Page, column: Locator, frame: Frame) {
  await expect.poll(() => column.evaluate(readMinuteColumn)).toEqual(frame.column);
  for (const [id, value] of frame.fields) {
    await expect(page.locator('#' + id)).toHaveValue(value);
  }
  await expect(page.locator('#' + frame.focus)).toBeFocused();
  await expect(page.locator('#picker-reopen-scroll-events')).toHaveText(JSON.stringify(frame.events));
}

/** Sends owner changes without taking focus from the date or time editor. */
async function updateOwner(page: Page, action: string) {
  await page.locator(`[data-reopen-action="${action}"]`).evaluate(button => {
    if (button instanceof HTMLButtonElement) button.click();
  });
}

for (const { sample, input, open, scrolled, reopened } of reference.react) {
  test(`Picker restores the Source minute position after reopen for ${sample.id}`, async ({ page }) => {
    await page.clock.install({ time: now });
    const parameters = new URLSearchParams({
      fixture: 'picker-reopen-scroll', kind: sample.kind, offgrid: String(Boolean(sample.offgrid))
    });
    await page.goto('/?' + parameters);
    const popup = page.locator('.lifetime-audit');
    const column = popup.locator('ul[aria-label="minute"]');
    await page.locator('#' + (sample.endpoint ?? 'start')).click();
    await page.clock.runFor(500);
    await expectFrame(page, column, open);
    const original = await popup.elementHandle();

    const wheel = column.evaluate(node => new Promise<{ trusted: boolean; delta: number }>(resolve => {
      node.addEventListener('wheel', event => {
        const motion = event as WheelEvent;
        resolve({ trusted: motion.isTrusted, delta: motion.deltaY });
      }, { once: true, passive: true });
    }));
    const bounds = await column.boundingBox();
    if (!bounds) throw Error('The minute column must be visible to scroll');
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 18);
    await page.mouse.wheel(0, input.delta);
    expect(await wheel).toEqual(input);
    await page.mouse.move(1060, 680);
    await expectFrame(page, column, scrolled);

    await updateOwner(page, 'close');
    await expect(popup).toHaveAttribute('hidden');
    if (sample.update) {
      await updateOwner(page, sample.update);
      await expect(popup).toHaveAttribute('hidden');
    }

    const endpoint = sample.reopen ?? sample.endpoint ?? 'start';
    await page.locator('#' + endpoint).click();
    await page.clock.runFor(500);
    await expectFrame(page, column, reopened);
    expect(await popup.evaluate((node, previous) => node === previous, original)).toBe(true);
  });
}
