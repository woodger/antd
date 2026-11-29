import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { readColorPickerGeometry } from '../color-picker-geometry-metrics';
import {
  colorPickerGeometryCases,
  colorPickerGeometryViewport
} from '../fixtures/color-picker-geometry-cases';
import { expect, test } from '../test';
import {
  advanceTreeSelectMotionFrames,
  installTreeSelectMotionClock
} from '../tree-select-motion-metrics';

type Geometry = NonNullable<ReturnType<typeof readColorPickerGeometry>>;

interface GeometryComparison {
  name: string;
  initial: Geometry;
  scrolled?: Geometry;
  rescaled?: Geometry;
}

const capturePath = '../../reference/ant-design-color-picker-geometry-reference.json';
const capture = new URL(capturePath, import.meta.url);
const reference: { cases: GeometryComparison[]; } = JSON.parse(readFileSync(capture, 'utf8'));

/** Allows CSSOM rounding at a physical coordinate without dropping any part of the box. */
function matchesGeometry(value: Geometry, expected: Geometry) {
  const boxes = ['anchor', 'panel', 'arrow'] as const;
  const bounds = boxes.every(key => value[key].every((px, index) =>
    Math.abs(px - expected[key][index]) <= 1));
  return bounds && value.placement === expected.placement && value.portaled === expected.portaled
    && value.scroll.every((offset, index) => offset === expected.scroll[index]);
}

/** Reads the painted bounds and the arrow after the native and reference alignment settle. */
async function expectGeometry(page: Page, expected: Geometry) {
  await expect.poll(async () => {
    const value = await page.evaluate(readColorPickerGeometry);
    return value && matchesGeometry(value, expected) ? expected : value;
  }).toEqual(expected);
}

test.use({ viewport: colorPickerGeometryViewport, locale: 'en-US' });

for (const sample of colorPickerGeometryCases) {
  test(`ColorPicker matches React portal geometry in ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(entry => entry.name === sample.name);
    if (!expected) throw new Error(`Missing React reference for ${sample.name}`);

    await page.goto(`/?fixture=color-picker-geometry&sample=${sample.name}`);
    await page.getByRole('button', { name: 'Choose color' }).click();
    const popup = page.getByRole('dialog', { name: 'Color picker', exact: true });

    await expectGeometry(page, expected.initial);
    const node = await popup.elementHandle();

    if (expected.scrolled) {
      await page.locator('#geometry-frame').evaluate((frame, offsets) => {
        frame.scrollTop = offsets.container;
        window.scrollTo(0, offsets.document);
      }, { container: sample.scroll ?? 0, document: sample.documentScroll ?? 0 });

      await expectGeometry(page, expected.scrolled);
    }

    if (expected.rescaled && sample.rescale) {
      const editor = popup.getByRole('textbox', { name: 'Hex color' });
      await editor.focus();
      await page.locator('#geometry-frame').evaluate((frame, style) => {
        frame.style.cssText += style;
      }, sample.rescale);

      await expectGeometry(page, expected.rescaled);
      await expect(editor).toBeFocused();
    }

    await expect.poll(() => node?.evaluate(element => element.matches(':popover-open'))).toBe(true);

    if (['forced', 'rotated', 'reflected', 'perspective'].includes(sample.name)) {
      const swatch = popup.getByRole('button', { name: 'rgb(35,120,4)', exact: true });
      if (sample.name === 'forced') {
        const bounds = await page.locator('#geometry-frame').boundingBox();
        const color = await swatch.boundingBox();
        expect(bounds && color && color.y >= bounds.y + bounds.height).toBe(true);
      }

      await swatch.click();

      await expect(page.getByLabel('Current color')).toHaveText('#237804');
    }
  });
}

for (const name of ['scaled', 'rotated']) {
  test(`ColorPicker runs popup motion inside the ${name} portal`, async ({ page }) => {
    const expected = reference.cases.find(entry => entry.name === name);
    if (!expected) throw new Error(`Missing React reference for ${name}`);

    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto(`/?fixture=color-picker-geometry&sample=${name}&motion`);
    const popup = page.getByRole('dialog', { name: 'Color picker', exact: true });
    const trigger = page.getByRole('button', { name: 'Choose color' });
    await trigger.click();
    await page.evaluate(advanceTreeSelectMotionFrames, 8);

    await expect(popup).toHaveClass(/ant-zoom-big-appear-active/);
    const bounds = await popup.boundingBox();
    expect(bounds?.width).toBeCloseTo(expected.initial.panel[2] * 0.8, 1);

    await popup.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);

    await expectGeometry(page, expected.initial);

    const editor = popup.getByRole('textbox', { name: 'Hex color' });
    await editor.focus();
    await editor.press('Escape');
    await page.evaluate(advanceTreeSelectMotionFrames, 8);

    await expect(trigger).toBeFocused();
    const leaving = page.locator('.motion-audit-popup');
    await expect(leaving).toHaveClass(/ant-zoom-big-leave-active/);
    await expect(leaving).toHaveAttribute('inert', '');

    await leaving.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);

    await expect(leaving).toBeHidden();
  });
}
