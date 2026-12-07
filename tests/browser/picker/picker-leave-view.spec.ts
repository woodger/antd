import type { Locator, Page } from '@playwright/test';
import reference from '../../reference/ant-design-picker-leave-view-reference.json'
  with { type: 'json' };
import {
  advanceTreeSelectMotionFrames, installTreeSelectMotionClock, setTreeSelectMotionTime
} from '../tree-select-motion-metrics';
import { expect, test } from '../test';

const now = new Date(reference.reference.now);
test.use({ viewport: reference.reference.viewport, locale: 'en-US', timezoneId: 'UTC' });

/** Reads the calendar periods, marked dates, and clock rows currently drawn in the panel. */
function readPanel(popup: Element) {
  const classes = [...popup.classList];
  const phase = classes.find(name => name.startsWith('audit-custom-')
    && name.endsWith('-active')) ?? null;
  const header = [...popup.querySelectorAll('.ant-picker-header-view')]
    .map(node => node.textContent.trim());
  const marker = '.ant-picker-cell-in-view:is(.ant-picker-cell-selected,'
    + '.ant-picker-cell-range-start,.ant-picker-cell-range-end)';
  const marks = [...popup.querySelectorAll(marker)].map(cell => cell.getAttribute('title'))
    .filter(Boolean);
  const clocks = [...popup.querySelectorAll('.ant-picker-time-panel-column')].map(column => {
    const unit = column.getAttribute('data-type') ?? column.getAttribute('aria-label');
    const choice = column.querySelector('.ant-picker-time-panel-cell-selected');
    const value = choice?.getAttribute('data-value') ?? choice?.getAttribute('data-picker-time-value');
    return [unit, value ?? null];
  });
  return { phase, header, marks, clocks };
}

interface Frame extends ReturnType<typeof readPanel> {
  fields: string[][];
  focus: string;
  events: unknown[][];
}

interface LeaveCase {
  sample: {
    id: string;
    kind: string;
    endpoint?: string;
    datetime?: boolean;
    month?: boolean;
    interrupt?: boolean;
    draft?: boolean;
    chooseDate?: boolean;
    automatic?: boolean;
  };
  open: Frame;
  leaving: Frame;
  reopened: Frame;
}

/** Waits for the live editor and painted popup to reach the same reference frame. */
async function expectFrame(page: Page, popup: Locator, frame: Frame, focus: string) {
  await expect(popup).toBeVisible();
  await expect(popup).toHaveJSProperty('inert', frame.phase === 'audit-custom-leave-active');
  await expect.poll(() => popup.evaluate(readPanel)).toEqual({
    phase: frame.phase, header: frame.header, marks: frame.marks, clocks: frame.clocks
  });
  for (const [id, value] of frame.fields) {
    await expect(page.locator('#' + id)).toHaveValue(value);
  }
  await expect(page.locator('#' + focus)).toBeFocused();
  await expect(page.locator('#picker-leave-view-events')).toHaveText(JSON.stringify(frame.events));
}

/** Moves the consumer's CSS animation through its end without relying on wall time. */
async function settle(page: Page, popup: Locator) {
  await page.evaluate(advanceTreeSelectMotionFrames, 7);
  await popup.dispatchEvent('animationend');
  await page.evaluate(advanceTreeSelectMotionFrames, 4);
}

const cases: LeaveCase[] = [...reference.react, ...reference.datetimeClose];
for (const { sample, open, leaving, reopened } of cases) {
  test(`Picker keeps the last rendered view during leave for ${sample.id}`, async ({ page }) => {
    await page.addInitScript(installTreeSelectMotionClock);
    await page.clock.setFixedTime(now);
    const query = new URLSearchParams({
      fixture: 'picker-leave-view',
      kind: sample.kind,
      datetime: String(Boolean(sample.datetime)),
      month: String(Boolean(sample.month)),
      draft: String(Boolean(sample.draft)),
      automatic: String(Boolean(sample.automatic))
    });
    await page.goto('/?' + query);
    const popup = page.locator('.motion-audit-popup');
    const endpoint = sample.endpoint ?? 'start';
    await page.locator('#' + endpoint).click();
    await settle(page, popup);
    const original = await popup.elementHandle();

    if (sample.draft) {
      const choice = sample.chooseDate
        ? popup.locator('td[title="2024-06-22"] .ant-picker-cell-inner')
        : popup.locator('ul[aria-label="hour"] li:is([data-value="11"],[data-picker-time-value="11"])');
      await choice.click();
      await page.evaluate(advanceTreeSelectMotionFrames, 22);
    }
    // The native clock keeps its editor focused while selecting a built-in unit.
    await expectFrame(page, popup, open, sample.draft ? endpoint : open.focus);

    await page.locator('[data-picker-leave-close]').dispatchEvent('click');
    await page.evaluate(advanceTreeSelectMotionFrames, 7);
    await page.evaluate(setTreeSelectMotionTime, 500);
    await expectFrame(page, popup, leaving, sample.draft ? endpoint : leaving.focus);
    expect(await popup.evaluate((node, before) => node === before, original)).toBe(true);

    if (!sample.interrupt) {
      await settle(page, popup);
      await expect(popup).toHaveAttribute('hidden');
      await expect(popup).toHaveAttribute('inert');
      expect(await popup.evaluate((node, before) => node === before, original)).toBe(true);
    }

    await page.locator('[data-picker-leave-open]').dispatchEvent('click');
    await settle(page, popup);
    await expectFrame(page, popup, reopened, sample.draft ? endpoint : reopened.focus);
    expect(await popup.evaluate((node, before) => node === before, original)).toBe(true);
  });
}
