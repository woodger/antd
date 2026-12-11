import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { readOverlayPortalGeometry } from '../overlay-portal-geometry-metrics';
import {
  overlayPortalCases, overlayPortalOwners, overlayPortalViewport, typographyPortalCases
} from '../fixtures/overlay-portal-geometry-cases';
import { expect, test } from '../test';
import {
  advanceTreeSelectMotionFrames, installTreeSelectMotionClock
} from '../tree-select-motion-metrics';

type Geometry = NonNullable<ReturnType<typeof readOverlayPortalGeometry>>;

interface PortalReference {
  owner: typeof overlayPortalOwners[number];
  name: string;
  initial: Geometry;
  scrolled?: Geometry;
  changed?: Geometry;
}

const referencePath = '../../reference/ant-design-overlay-portal-geometry-reference.json';
const capture = new URL(referencePath, import.meta.url);
const reference: { cases: PortalReference[]; } = JSON.parse(readFileSync(capture, 'utf8'));
const typographyCapture = new URL(
  '../../reference/ant-design-typography-portal-geometry-reference.json', import.meta.url
);
const typographyReference: { cases: Omit<PortalReference, 'owner'>[]; } = JSON.parse(
  readFileSync(typographyCapture, 'utf8')
);

/** Compares all box coordinates within a physical CSS pixel and keeps metadata exact. */
async function expectGeometry(page: Page, expected: Geometry, requireAlignment = true) {
  await expect.poll(async () => {
    const actual = await page.evaluate(readOverlayPortalGeometry, requireAlignment);
    if (!actual) return actual;

    for (const key of ['anchor', 'popup', 'arrow'] as const) {
      if (actual[key].every((px, index) => Math.abs(px - expected[key][index]) <= 1)) {
        actual[key] = expected[key];
      }
    }

    return actual;
  }).toEqual(expected);
}

for (const sample of typographyPortalCases) {
  test(`Typography matches React portal geometry in ${sample.name}`, async ({ page }) => {
    const expected = typographyReference.cases.find(row => row.name === sample.name);
    if (!expected) throw new Error(`Missing Typography React reference for ${sample.name}`);

    await page.goto(`/?fixture=overlay-portal-geometry&owner=typography&sample=${sample.name}`);
    const anchor = page.locator('#geometry-anchor');
    await anchor.click();
    const popup = page.locator('.geometry-overlay:popover-open');
    const original = await popup.elementHandle();
    await expectGeometry(page, expected.initial, false);

    if (expected.changed && sample.scroll !== undefined) {
      const editor = popup.getByRole('textbox', { name: 'Overlay draft' });
      await editor.fill('Keep this draft');
      await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 6));
      await page.locator('#geometry-frame').evaluate((frame, update) => {
        if (update.transform) frame.style.transform = update.transform;
        frame.scrollTop = update.scroll;
      }, { transform: sample.transform, scroll: sample.scroll });

      await expectGeometry(page, expected.changed, false);
      await expect(editor).toBeFocused();
      await expect(editor).toHaveValue('Keep this draft');
      expect(await editor.evaluate((node: HTMLInputElement) => [
        node.selectionStart, node.selectionEnd
      ])).toEqual([1, 6]);
    }

    expect(await popup.evaluate((node, previous) => node === previous, original)).toBe(true);
  });
}

test.use({ viewport: overlayPortalViewport, locale: 'en-US' });

for (const owner of overlayPortalOwners) {
  for (const sample of overlayPortalCases) {
    test(`${owner} matches React portal geometry in ${sample.name}`, async ({ page }) => {
      const expected = reference.cases.find(row => row.owner === owner && row.name === sample.name);
      if (!expected) throw new Error(`Missing React reference for ${owner}/${sample.name}`);

      await page.goto(`/?fixture=overlay-portal-geometry&owner=${owner}&sample=${sample.name}`);
      await page.getByRole('button', { name: 'Open overlay', exact: true }).click();
      const popup = page.locator('.geometry-overlay:popover-open');

      await expectGeometry(page, expected.initial);
      const original = await popup.elementHandle();

      if (expected.scrolled) {
        await page.locator('#geometry-frame').evaluate((frame, offsets) => {
          frame.scrollTop = offsets.container;
          window.scrollTo(0, offsets.document);
        }, { container: sample.scroll ?? 0, document: sample.documentScroll ?? 0 });

        await expectGeometry(page, expected.scrolled);
      }

      if (expected.changed && sample.transform) {
        const editor = popup.getByRole('textbox', { name: 'Overlay draft' });
        await editor.fill('Keep this draft');
        await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 6));
        const earlierBox = await popup.boundingBox();
        const beforePaint = page.getByLabel('Overlay box before alignment', { exact: true });
        await beforePaint.evaluate(node => node.setAttribute('data-capture', ''));
        await page.locator('#geometry-frame').evaluate((frame, transform) => {
          frame.style.transform = transform;
        }, sample.transform);

        await expectGeometry(page, expected.changed);
        await expect.poll(async () => JSON.parse(await beforePaint.textContent() || 'null'))
          .toEqual(earlierBox);
        await expect(editor).toBeFocused();
        await expect(editor).toHaveValue('Keep this draft');
        expect(await editor.evaluate((node: HTMLInputElement) => [
          node.selectionStart, node.selectionEnd
        ])).toEqual([1, 6]);
      }

      if (sample.name === 'perspective') {
        const calls = page.getByLabel('Overlay alignment calls', { exact: true });
        const before = await calls.textContent();
        await page.evaluate(() => new Promise<void>(resolve => {
          let frames = 8;
          function next() {
            if (--frames) requestAnimationFrame(next);
            else resolve();
          }
          requestAnimationFrame(next);
        }));

        await expect(calls).toHaveText(before ?? '');
      }

      expect(await popup.evaluate((node, previous) => node === previous, original)).toBe(true);
    });
  }

  test(`${owner} retains the native gap inside a scaled portal`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/?fixture=overlay-portal-geometry&owner=${owner}&sample=scale-zoom&native`);
    const trigger = page.getByRole('button', { name: 'Open overlay', exact: true });
    const popup = page.locator('.geometry-overlay:popover-open');
    await trigger.click();

    await expect.poll(async () => {
      const anchor = await trigger.boundingBox();
      const panel = await popup.boundingBox();
      if (!anchor || !panel) return Infinity;
      return Math.abs(panel.y - anchor.y - anchor.height - 8);
    }).toBeLessThan(1);
  });

  test(`${owner} animates within a rotated portal`, async ({ page }) => {
    const expected = reference.cases.find(row => row.owner === owner && row.name === 'rotate');
    if (!expected) throw new Error(`Missing React reference for ${owner}/rotate`);

    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto(`/?fixture=overlay-portal-geometry&owner=${owner}&sample=rotate&motion`);
    await page.getByRole('button', { name: 'Open overlay', exact: true }).click();
    await page.evaluate(advanceTreeSelectMotionFrames, 8);

    const popup = page.locator('.geometry-overlay:popover-open');
    await expect(popup).toHaveClass(/ant-zoom-big(?:-fast)?-appear-active/);
    const box = await popup.boundingBox();
    expect(box?.width).toBeCloseTo(expected.initial.popup[2] * 0.8, 1);

    await popup.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);

    await expectGeometry(page, expected.initial);
  });
}
