import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import {
  pickerPortalCases, pickerPortalViewport, type PickerPortalCase
} from '../fixtures/picker-portal-cases';
import { readPickerPortalGeometry } from '../picker-portal-metrics';
import { expect, test } from '../test';
import {
  advanceTreeSelectMotionFrames, installTreeSelectMotionClock, setTreeSelectMotionTime
} from '../tree-select-motion-metrics';

type Geometry = NonNullable<ReturnType<typeof readPickerPortalGeometry>>;
interface Capture {
  name: string;
  initial: Omit<Geometry, 'range'>;
  changed?: Geometry;
  scrolled?: Geometry;
  rangeSettled?: NonNullable<Geometry['range']>;
}

const path = new URL('../../reference/ant-design-picker-portal-reference.json', import.meta.url);
const reference: { cases: Capture[]; } = JSON.parse(readFileSync(path, 'utf8'));
const panel = '.picker-portal-target .ant-picker-dropdown';
const target = '.picker-portal-target';

/** Aligns the range fixture from the end field so RTL ownership is exercised. */
function editor(page: Page, sample: Pick<PickerPortalCase, 'name'>) {
  const input = page.locator('.picker-portal-stage .ant-picker input');
  return sample.name === 'time-range-rtl' ? input.last() : input.first();
}

/** Compares viewport and CSS units within one CSS pixel, with exact placement names. */
async function expectGeometry(page: Page, expected: Geometry) {
  await expect.poll(async () => {
    const actual = await page.evaluate(readPickerPortalGeometry);
    if (!actual) return null;
    for (const key of ['anchor', 'popup', 'size'] as const) {
      if (withinPixel(actual[key], expected[key])) actual[key] = expected[key];
    }
    if (actual.range && expected.range) {
      for (const key of ['arrow', 'panel'] as const) {
        if (withinPixel(actual.range[key], expected.range[key])) {
          actual.range[key] = expected.range[key];
        }
      }
    }
    if (expected.minWidth === null || actual.minWidth !== null
      && Math.abs(actual.minWidth - expected.minWidth) <= 1) {
      actual.minWidth = expected.minWidth;
    }
    return actual;
  }).toEqual(expected);
}

/** Allows subpixel CSSOM rounding on every axis, with all metrics required. */
function withinPixel(actual: number[], expected: number[]) {
  return actual.length === expected.length
    && actual.every((value, index) => Math.abs(value - expected[index]) <= 1);
}

test.use({ viewport: pickerPortalViewport, locale: 'en-US' });

for (const sample of pickerPortalCases) {
  test(`Picker matches the React geometry of ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(entry => entry.name === sample.name);
    if (!expected) throw new Error(`Missing React picker geometry for ${sample.name}`);
    await page.goto(`/?fixture=picker-portal&sample=${sample.name}`);
    const input = editor(page, sample);
    await input.click();
    const popup = page.locator(panel);

    // Resizing the React content remeasures the range offsets after Trigger applies stretch.
    const opened = { ...expected.initial, range: expected.rangeSettled ?? null };
    await expectGeometry(page, opened);
    const original = await popup.elementHandle();

    if (expected.rangeSettled) {
      const content = popup.locator('.picker-portal-content');
      const body = popup.locator('.ant-picker-panel-container');
      await content.evaluate(node => { node.style.width = '194px'; });
      await expect(body).toHaveCSS('width', '194px');
      await content.evaluate(node => { node.style.width = ''; });

      await expectGeometry(page, opened);
      await expect(input).toBeFocused();
    }

    if (expected.scrolled && sample.scroll) {
      await page.locator(target).evaluate((node, top) => { node.scrollTop = top; }, sample.scroll);
      await expectGeometry(page, expected.scrolled);
      await expect(input).toBeFocused();
    }

    if (expected.changed && sample.changeTransform) {
      const draft = popup.getByLabel('Portal editor draft', { exact: true });
      await draft.fill('Keep this panel draft');
      await draft.focus();
      await draft.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 7));

      await page.locator(target).evaluate((node, transform) => {
        node.style.transform = transform;
      }, sample.changeTransform);

      await expectGeometry(page, expected.changed);
      await expect(draft).toBeFocused();
      await expect(draft).toHaveValue('Keep this panel draft');
      expect(await draft.evaluate((input: HTMLInputElement) => [
        input.selectionStart, input.selectionEnd
      ]))
        .toEqual([2, 7]);
    }

    expect(await popup.evaluate((node, old) => node === old, original)).toBe(true);
    await input.press('Escape');
    await expect(popup).toHaveAttribute('hidden');
    expect(await popup.evaluate((node, old) => node === old, original)).toBe(true);
    await expect(input).toBeFocused();
  });
}

test('skips the degenerate portal and recovers when it becomes drawable', async ({ page }) => {
  const sample = reference.cases.find(entry => entry.name === 'date-scale');
  if (!sample) throw new Error('Missing React picker geometry for date-scale');
  await page.goto('/?fixture=picker-portal&sample=date-scale');
  const portal = page.locator(target);
  await portal.evaluate(node => { node.style.transform = 'scale(0)'; });
  await editor(page, sample).click();

  const popup = page.locator(panel);
  await expect(popup).toHaveCount(1);
  await expect.poll(async () => (await popup.boundingBox())?.x).toBeLessThan(-1000);

  await portal.evaluate(node => { node.style.transform = 'scale(.75,1.2)'; });

  await expectGeometry(page, { ...sample.initial, range: null });
});

for (const [name, first, next, key] of [
  ['date-scale', '2026-05-14', '2026-05-15', 'ArrowRight'],
  ['time-scale', 'hour 10', 'hour 11', 'ArrowDown']
] as const) {
  test(`keyboard navigation and focus survive the projected ${name} panel`, async ({ page }) => {
    await page.goto(`/?fixture=picker-portal&sample=${name}&standard`);
    const input = editor(page, { name });
    const popup = page.locator(panel);
    await input.focus();
    await input.press('ArrowDown');

    const initial = popup.getByRole('button', { name: first, exact: true });
    await expect(initial).toBeFocused();
    await initial.press(key);
    const selected = popup.getByRole('button', { name: next, exact: true });
    await expect(selected).toBeFocused();
    await expect(selected).toBeInViewport();

    await selected.press('Escape');

    await expect(input).toBeFocused();
    await expect(popup).toHaveAttribute('hidden');
    await expect(page.getByLabel('Portal picker changes')).toHaveText('0');
  });
}

test('a projected calendar fits the viewport without moving focus from its active day',
  async ({ page }) => {
    const viewport = { width: 390, height: 610 };
    await page.setViewportSize(viewport);
    await page.goto('/?fixture=picker-portal&sample=date-scale&standard');
    await page.locator('.picker-portal-stage').evaluate(node => {
      node.style.left = '200px';
      node.style.top = '480px';
      node.style.width = '166px';
    });
    await page.locator(target).evaluate(node => {
      node.style.left = '100px';
      node.style.top = '70px';
      node.style.width = '430px';
      node.style.height = '380px';
      node.style.transform = 'rotate(-17deg) scale(.75,1.1)';
    });
    const input = editor(page, { name: 'date-scale' });
    const day = page.getByRole('button', { name: '2026-05-14', exact: true });
    await input.focus();
    await input.press('ArrowDown');

    await expect(day).toBeFocused();
    const popup = page.locator(panel);
    const box = await popup.boundingBox();
    if (!box) throw new Error('The focused calendar is hidden');
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    const { width, height } = await popup.evaluate((node: HTMLElement) => ({
      width: node.offsetWidth, height: node.offsetHeight
    }));
    const radians = 17 * Math.PI / 180;
    const rotatedWidth = width * .75 * Math.cos(radians) + height * 1.1 * Math.sin(radians);
    expect(Math.abs(box.width - rotatedWidth)).toBeLessThan(1);
  });

for (const [name, fromBottom] of [['date-scale', false], ['time-scale', true]] as const) {
  test(`the built-in slide retains the aligned edge in ${name}`, async ({ page }) => {
    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto(`/?fixture=picker-portal&sample=${name}&motion`);
    const input = editor(page, { name });
    const popup = page.locator(panel);
    await input.click();
    await page.evaluate(advanceTreeSelectMotionFrames, 8);

    await expect(popup).toHaveClass(/ant-slide-up-appear-active/);
    const starting = await popup.boundingBox();
    if (!starting) throw new Error('The opening picker is hidden');
    await popup.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    const settled = await popup.boundingBox();
    if (!settled) throw new Error('The open picker is hidden');

    expect(Math.abs(starting.height - settled.height * 0.8)).toBeLessThan(1);
    expect(Math.abs(edge(starting) - edge(settled))).toBeLessThan(1);
    await input.press('Escape');
    await page.evaluate(advanceTreeSelectMotionFrames, 8);
    await expect(popup).toHaveAttribute('inert', '');
    await page.evaluate(setTreeSelectMotionTime, 175);
    const closing = await popup.boundingBox();
    if (!closing) throw new Error('The closing picker is hidden');

    expect(closing.height).toBeLessThan(settled.height - 1);
    expect(Math.abs(edge(closing) - edge(settled))).toBeLessThan(1);
    await popup.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    await expect(popup).toHaveAttribute('hidden');
    await expect(popup).toHaveAttribute('inert');

    /** The slide preserves the horizontal edge closest to the trigger. */
    function edge(box: { y: number; height: number; }) {
      return fromBottom ? box.y + box.height : box.y;
    }
  });
}

for (const { effect, selector } of [
  { effect: 'class', selector: '.ant-picker-dropdown' },
  { effect: 'top-layer', selector: '.ant-picker-dropdown:popover-open' }
]) {
  test(`a custom ${effect} picker animation owns the viewport transform`, async ({ page }) => {
    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto('/?fixture=picker-portal&sample=date-scale&motion&transition=picker-author-slide');
    await page.addStyleTag({ content: `
      @keyframes picker-author-paint {
        from { opacity: .25; }
        to { opacity: 1; }
      }
      @keyframes picker-author-move {
        from {
          transform: translateX(24px);
        }
        to {
          transform: translateX(0);
        }
      }
      .ant-picker-dropdown.picker-author-slide-appear-active {
        animation: picker-author-paint 200ms both;
      }
      ${selector}.picker-author-slide-appear-active {
        animation: picker-author-move 200ms both;
      }
    ` });
    const popup = page.locator(panel);
    await editor(page, { name: 'date-scale' }).click();
    await page.evaluate(advanceTreeSelectMotionFrames, 8);

    await expect(popup).toHaveClass(/picker-author-slide-appear-active/);
    await expect(popup).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 24, 0)');

    await popup.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    await expect(popup).toHaveCSS('transform', 'none');
  });
}

for (const { effect, selector } of [
  { effect: 'class', selector: '.ant-picker-dropdown' },
  { effect: 'top-layer', selector: '.ant-picker-dropdown:popover-open' }
]) {
  test(`a custom ${effect} transform transition keeps its authored geometry`, async ({ page }) => {
    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto('/?fixture=picker-portal&sample=date-scale&motion&transition=picker-author-transform');
    await page.addStyleTag({ content: `
      ${selector}.picker-author-transform-appear-start {
        transform: translateX(50%);
      }
      ${selector}.picker-author-transform-appear-active {
        transform: translateX(0);
        transition: transform 240ms linear;
      }
    ` });
    const popup = page.locator(panel);
    await editor(page, { name: 'date-scale' }).click();
    await page.evaluate(advanceTreeSelectMotionFrames, 8);
    await expect(popup).toHaveClass(/picker-author-transform-appear-active/);
    await page.evaluate(setTreeSelectMotionTime, 120);

    const result = await popup.evaluate((node: HTMLElement) => {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(node).transform);
      return { scale: [matrix.a, matrix.d], distance: matrix.e, width: node.offsetWidth };
    });
    expect(result.scale).toEqual([1, 1]);
    expect(Math.abs(result.distance - result.width / 4)).toBeLessThanOrEqual(1);
  });
}
