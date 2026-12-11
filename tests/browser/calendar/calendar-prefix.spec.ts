import type { Page } from '@playwright/test';
import { test, expect } from '../test';
import { physicalSelectOption, physicalSelectPopup } from '../select-physical';
import reference from '../fixtures/ant-design-calendar-prefix-reference.json' with { type: 'json' };
import layoutReference from '../../reference/ant-design-calendar-header-layout-reference.json'
  with { type: 'json' };
import { snapshotCalendarHeaderLayout, snapshotCalendarPrefix } from '../calendar-prefix-metrics';

test.use({ viewport: reference.reference.viewport });
test.beforeEach(async ({ page }) => {
  const fixedTime = new Date('2024-09-15T03:00:00.000Z');
  await page.clock.setFixedTime(fixedTime);
});

for (const entry of reference.cases) {
  for (const scope of ['normal', 'nested', 'sibling'] as const) {
    test(`Calendar prefixes match Source ${entry.sample.id}/${scope}`, async ({ page }) => {
      if ('viewport' in entry.sample && entry.sample.viewport) {
        await page.setViewportSize({ width: entry.sample.viewport, height: 900 });
      }
      await page.goto('/?fixture=calendar-prefix');
      await page.getByRole('combobox', { name: 'Calendar prefix sample', exact: true })
        .selectOption(entry.sample.id);
      await page.getByRole('combobox', { name: 'Calendar prefix scope', exact: true })
        .selectOption(scope);
      await page.mouse.move(10, 890);

      await expect.poll(() => page.evaluate(snapshotCalendarPrefix)).toEqual(entry.result[scope]);
    });
  }
}

/** Updates the fixture's public Calendar width without taking focus from an open editor. */
function setCalendarWidth(page: Page, width: number) {
  return page.getByRole('spinbutton', { name: 'Calendar prefix width', exact: true })
    .evaluate((input: HTMLInputElement, width) => {
      input.value = String(width);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, width);
}

for (const sample of layoutReference.samples) {
  test(`Themed Calendar header follows React at ${sample.width}/${sample.viewport} ${sample.direction}`,
    async ({ page }) => {
      await page.setViewportSize({ width: sample.viewport, height: layoutReference.reference.height });
      await page.goto('/?fixture=calendar-prefix');
      await page.getByRole('combobox', { name: 'Calendar prefix sample', exact: true }).selectOption('aliases');
      if (sample.direction === 'rtl') {
        await page.getByRole('checkbox', { name: 'RTL Calendar prefix', exact: true }).check();
      }
      await setCalendarWidth(page, sample.width);

      await expect.poll(() => page.evaluate(snapshotCalendarHeaderLayout)).toEqual(sample.layout);
    });
}

test('A themed Calendar reflows around an open year selector', async ({ page }) => {
  const aliases = reference.cases.find(entry => entry.sample.id === 'aliases');
  const wrapped = layoutReference.samples.find(sample =>
    sample.width === 320 && sample.viewport === 1280 && sample.direction === 'ltr');
  if (!aliases?.wideHeader || !wrapped) throw new Error('Missing Calendar header measurements');

  await page.goto('/?fixture=calendar-prefix');
  await page.getByRole('combobox', { name: 'Calendar prefix sample', exact: true }).selectOption('aliases');
  await setCalendarWidth(page, 400);
  await expect.poll(() => page.evaluate(snapshotCalendarPrefix)).toEqual(aliases.wideHeader.normal);

  const header = page.locator('.dates-calendar-header');
  const year = header.locator('.dates-calendar-year-select').getByRole('combobox');
  await year.click();
  const popup = physicalSelectPopup(header);
  const option = physicalSelectOption(popup, { name: '2025', exact: true });
  const oldYear = await year.elementHandle();
  const oldOption = await option.elementHandle();
  const offset = () => popup.evaluate(element => {
    const header = element.closest('.dates-calendar-header');
    const select = header?.querySelector('.dates-calendar-year-select > .suite-select');
    if (!select) throw new Error('Missing year anchor');

    const anchor = select.getBoundingClientRect();
    const menu = element.getBoundingClientRect();
    return { x: menu.left - anchor.left, y: menu.top - anchor.bottom };
  });
  const before = await offset();

  await setCalendarWidth(page, 320);

  await expect.poll(() => page.evaluate(snapshotCalendarHeaderLayout)).toEqual(wrapped.layout);
  await expect.poll(async () => {
    const current = await offset();
    return Math.max(Math.abs(current.x - before.x), Math.abs(current.y - before.y));
  }).toBeLessThanOrEqual(.5);
  await expect(year).toBeFocused();
  expect(await year.evaluate((node, previous) => node === previous, oldYear)).toBe(true);
  expect(await option.evaluate((node, previous) => node === previous, oldOption)).toBe(true);

  await option.click();

  await expect(year).toHaveValue('2025');
  await expect(page.getByLabel('Calendar prefix events', { exact: true })).toHaveText(
    'panel:2025-09-15T12:34:56.789Z:month|change:2025-09-15T12:34:56.789Z|select:2025-09-15T12:34:56.789Z:year'
  );
});

test('Calendar prefix updates retain year focus, selection, cells, ref and timestamp', async ({ page }) => {
  await page.goto('/?fixture=calendar-prefix');
  await page.getByRole('checkbox', { name: 'Live Calendar prefix', exact: true }).check();
  const root = page.locator('.fixture-calendar-prefix');
  const year = root.locator('.calendar-year-select').getByRole('combobox');
  const selected = root.getByRole('gridcell', { name: '2024-09-15', exact: true });
  const oldRoot = await root.elementHandle();
  const oldYear = await year.elementHandle();
  const oldCell = await selected.elementHandle();
  const id = await year.getAttribute('id');
  const yearValue = await year.inputValue();
  await year.focus();
  await year.evaluate((node: HTMLInputElement) => node.setSelectionRange(0, 2, 'backward'));
  // Source stores the label next to the empty search input; Native Select shows it in input.
  const selection = await year.evaluate((node: HTMLInputElement) =>
    [node.selectionStart, node.selectionEnd, node.selectionDirection]);

  for (const step of reference.transitions) {
    await page.getByRole('textbox', { name: 'Live Calendar prefix value', exact: true })
      .evaluate((node: HTMLInputElement, value) => {
        node.value = value;
        node.dispatchEvent(new Event('input', { bubbles: true }));
      }, step.prefix);

    await expect.poll(() => page.evaluate(snapshotCalendarPrefix)).toEqual(step.result);
    expect(await root.evaluate((node, old) => node === old, oldRoot)).toBe(true);
    expect(await year.evaluate((node, old) => node === old, oldYear)).toBe(true);
    expect(await selected.evaluate((node, old) => node === old, oldCell)).toBe(true);
    await expect(year).toBeFocused();
    await expect(year).toHaveValue(yearValue);
    await expect(year).toHaveAttribute('id', id!);
    expect(await year.evaluate((node: HTMLInputElement) =>
      [node.selectionStart, node.selectionEnd, node.selectionDirection])).toEqual(selection);
    await expect(page.getByLabel('Calendar prefix ref', { exact: true })).toHaveText('true');
    await expect(page.getByLabel('Calendar prefix events', { exact: true })).toHaveText('');
    await expect(page.getByLabel('Calendar prefix value', { exact: true }))
      .toHaveText('2024-09-15T12:34:56.789Z');
  }
  await root.getByRole('gridcell', { name: '2024-09-16', exact: true }).click();

  await expect(page.getByLabel('Calendar prefix events', { exact: true })).toHaveText(
    'change:2024-09-16T12:34:56.789Z|select:2024-09-16T12:34:56.789Z:date'
  );
});

test('Calendar local prefixes keep focused cell keyboard behavior and independent header controls',
  async ({ page }) => {
    await page.goto('/?fixture=calendar-prefix');
    await page.getByRole('checkbox', { name: 'Live Calendar prefix', exact: true }).check();
    const root = page.locator('.fixture-calendar-prefix');
    const selected = root.getByRole('gridcell', { name: '2024-09-15', exact: true });
    const oldCell = await selected.elementHandle();
    await selected.focus();

    await page.getByRole('textbox', { name: 'Local Calendar prefix value', exact: true })
      .evaluate((node: HTMLInputElement) => {
        node.value = 'dates';
        node.dispatchEvent(new Event('input', { bubbles: true }));
      });

    await expect(root).toHaveClass(/\bdates-calendar\b/);
    await expect(root.locator('.dates-calendar-year-select > .suite-select')).toHaveCount(1);
    await expect(root.locator('.suite-radio-group')).toHaveCount(1);
    expect(await selected.evaluate((node, old) => node === old, oldCell)).toBe(true);
    await expect(selected).toBeFocused();
    await selected.press('ArrowRight');
    const next = root.getByRole('gridcell', { name: '2024-09-16', exact: true });

    await expect(next).toBeFocused();
    await next.press('Enter');

    await expect(next).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByLabel('Calendar prefix value', { exact: true }))
      .toHaveText('2024-09-16T12:34:56.789Z');
  });

test('Calendar keeps scoped styles with special characters in the local prefix', async ({ page }) => {
  await page.goto('/?fixture=calendar-prefix');
  await page.getByRole('checkbox', { name: 'Live Calendar prefix', exact: true }).check();
  const input = page.getByRole('textbox', { name: 'Local Calendar prefix value', exact: true });
  const root = page.locator('.fixture-calendar-prefix');
  const header = root.locator(':scope > div').first();
  const selected = root.getByRole('gridcell', { name: '2024-09-15', exact: true });
  const selectedInner = selected.locator(':scope > div');

  for (const prefix of ['dates', 'dates+ui', '2dates', 'dates"&ui', 'dates\\ui']) {
    await input.fill(prefix);

    await expect(root).toHaveAttribute('data-ant-calendar-prefix', prefix);
    await expect(header).toHaveCSS('display', 'flex');
    await expect(selectedInner).toHaveCSS('background-color', 'rgb(22, 119, 255)');
    await expect(selected).toHaveAttribute('aria-selected', 'true');
  }
});

test('Calendar prefix changes preserve default styling, selected date and open month options',
  async ({ page }) => {
    await page.goto('/?fixture=calendar-prefix');
    await page.getByRole('checkbox', { name: 'Live Calendar prefix', exact: true }).check();
    await page.getByRole('checkbox', { name: 'Source prefix Calendar theme', exact: true })
      .dispatchEvent('click');
    const root = page.locator('.fixture-calendar-prefix');
    const month = root.locator('.calendar-month-select').getByRole('combobox');
    await month.click();
    const option = physicalSelectOption(root, { name: 'Oct', exact: true });
    const oldOption = await option.elementHandle();
    await page.mouse.move(10, 890);
    await page.evaluate(() => Promise.all(document.getAnimations()
      .filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity)
      .map(animation => animation.finished.catch(() => {}))));
    const before = await page.evaluate(snapshotCalendarPrefix);

    await page.getByRole('textbox', { name: 'Live Calendar prefix value', exact: true })
      .evaluate((node: HTMLInputElement) => {
        node.value = 'next';
        node.dispatchEvent(new Event('input', { bubbles: true }));
      });

    await expect.poll(() => page.evaluate(snapshotCalendarPrefix)).toEqual(before);
    expect(await option.evaluate((node, old) => node === old, oldOption)).toBe(true);
    await expect(month).toBeFocused();
    await expect(option).toBeVisible();
    await option.click();

    await expect(page.getByLabel('Calendar prefix value', { exact: true }))
      .toHaveText('2024-10-15T12:34:56.789Z');
    await expect(page.getByLabel('Calendar prefix events', { exact: true })).toHaveText(
      'panel:2024-10-15T12:34:56.789Z:month|change:2024-10-15T12:34:56.789Z|select:2024-10-15T12:34:56.789Z:month'
    );
  });
