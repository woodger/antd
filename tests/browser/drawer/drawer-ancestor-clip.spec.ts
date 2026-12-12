import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-drawer-ancestor-clip-reference.json' with {
  type: 'json'
};
import svgInstanceReference from '../../reference/ant-design-drawer-svg-instance-reference.json' with {
  type: 'json'
};
import { readDrawerPortalGeometry } from '../drawer-portal-metrics';
import { drawerAncestorClipCases, updateDrawerSVGInstance } from '../fixtures/drawer-ancestor-clip-cases';
import { drawerPortalViewport } from '../fixtures/drawer-portal-cases';
import { expect, test } from '../test';

const dialog = 'dialog.ant-drawer[open]';
const frame = '.drawer-portal-frame';
const opener = 'Open portal Drawer';
const backgroundPaint = [255, 255, 255, 255];
const maskPaint = [0, 0, 0, 255];
const panelPaint = [255, 0, 0, 255];
const solidDrawerPaint = 'html,body,main{background:#fff!important}'
  + '.ant-drawer-mask{background:#000!important}'
  + '.ant-drawer-content-wrapper,.ant-drawer-content-wrapper *{background:#f00!important}';
type Point = readonly [number, number];

/** Opens through the same button used to verify focus restoration. */
async function open(page: Page, sample: string) {
  await page.goto(`/?fixture=drawer-portal&sample=${sample}`);
  const button = page.getByRole('button', { name: opener });
  // The overflowing host overlaps the opener in the extent cases.
  if (sample.endsWith('-extent')) await button.press('Enter');
  else await button.click();
  await expect(page.locator(dialog)).toBeVisible();
}

/** Checks both surfaces at the physical screen coordinates sampled in React 6.6.8. */
async function expectHits(page: Page, points: readonly Point[], hits: readonly string[]) {
  await expect.poll(() => page.evaluate(points => points.map(([x, y]) => {
    const hit = document.elementFromPoint(x, y);
    if (hit?.closest('.ant-drawer-content-wrapper')) return 'panel';
    if (hit?.classList.contains('ant-drawer-mask')) return 'mask';
    return 'outside';
  }), points)).toEqual(hits);
}

/** Reads painted colors without comparing antialiasing or saving a screenshot file. */
async function sampleColors(page: Page, points: readonly Point[]) {
  const screenshot = await page.screenshot();
  const png = screenshot.toString('base64');
  return page.evaluate(async ({ png, points }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();

    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Screenshot sampling requires a Canvas2D context');

    context.drawImage(image, 0, 0);
    return points.map(([x, y]) => Array.from(context.getImageData(x, y, 1, 1).data));
  }, { png, points });
}

test.use({ viewport: drawerPortalViewport, locale: 'en-US' });

for (const sample of drawerAncestorClipCases) {
  test(`Drawer matches the React clip-path for ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(entry => entry.name === sample.name)
      ?? svgInstanceReference.cases.find(entry => entry.name === sample.name);
    if (!expected) throw new Error(`Missing Drawer clip-path measurements for ${sample.name}`);
    await open(page, sample.name);

    await expectHits(page, sample.points, expected.hits);
    await expect.poll(async () => {
      const bounds = await page.evaluate(readDrawerPortalGeometry);
      if (!bounds) return Infinity;

      return Math.max(...bounds.root.map((value, index) => Math.abs(value - expected.root[index])));
    }).toBeLessThanOrEqual(1);
    expect(await page.locator(dialog).evaluate(node => node.matches(':modal'))).toBe(true);

    await page.keyboard.press('Escape');

    await expect(page.locator(dialog)).toHaveCount(0);
    await expect(page.getByRole('button', { name: opener })).toBeFocused();
  });
}

for (const expected of svgInstanceReference.cases) {
  test(`Drawer repaints a changed SVG instance while open for ${expected.name}`, async ({ page }) => {
    const sample = drawerAncestorClipCases.find(entry => entry.name === expected.name);
    if (!sample) throw new Error(`Missing Drawer fixture for ${expected.name}`);
    await open(page, sample.name);
    await page.addStyleTag({ content: solidDrawerPaint });
    await expectHits(page, sample.points, expected.hits);

    const modal = page.locator(dialog);
    const original = await modal.elementHandle();
    const draft = page.getByRole('textbox', { name: 'Drawer draft' });
    await draft.fill('Draft through the SVG instance update');
    await draft.evaluate((node: HTMLInputElement) => node.setSelectionRange(0, 5));
    const paintPoint = sample.points[0];
    const panelIndex = sample.points.findIndex((_, index) => {
      const before = expected.hits[index];
      const after = expected.updatedHits[index];
      return (before === 'panel' && after === 'outside')
        || (before === 'outside' && after === 'panel');
    });
    if (panelIndex < 0) throw new Error(`Missing a changed Drawer panel point for ${expected.name}`);
    const initiallyVisible = expected.hits[panelIndex] === 'panel';
    const paintPoints = [paintPoint, sample.points[panelIndex]];
    expect(await sampleColors(page, paintPoints)).toEqual([
      backgroundPaint, initiallyVisible ? panelPaint : backgroundPaint
    ]);

    await page.mouse.click(...paintPoint);
    await expect(modal).toBeVisible();
    await expect(draft).toBeFocused();

    await page.locator('#drawer-portal-use').evaluate(updateDrawerSVGInstance, sample.instanceUpdate);

    await expectHits(page, sample.points, expected.updatedHits);
    expect(await sampleColors(page, paintPoints)).toEqual([
      maskPaint, initiallyVisible ? backgroundPaint : panelPaint
    ]);
    expect(await modal.evaluate((node, old) => node === old, original)).toBe(true);
    await expect(draft).toBeFocused();
    await expect(draft).toHaveValue('Draft through the SVG instance update');
    expect(await draft.evaluate((node: HTMLInputElement) => [
      node.selectionStart, node.selectionEnd
    ])).toEqual([0, 5]);

    await page.mouse.click(...paintPoint);

    await expect(modal).toHaveCount(0);
    await expect(page.getByRole('button', { name: opener })).toBeFocused();
  });
}

test('Drawer updates an SVG ancestor clip while keeping its editor and focus', async ({ page }) => {
  const sample = drawerAncestorClipCases.find(entry => entry.name === 'ancestor-svg-perspective');
  const expected = reference.cases.find(entry => entry.name === sample?.name);
  if (!sample || !expected) throw new Error('Missing Drawer SVG clip measurements');
  await open(page, sample.name);
  await page.addStyleTag({ content: solidDrawerPaint });
  await expectHits(page, sample.points, expected.hits);

  const paintPoints = [[315, 233], [552, 310]] as const;
  expect(await sampleColors(page, paintPoints)).toEqual([maskPaint, backgroundPaint]);

  const modal = page.locator(dialog);
  const original = await modal.elementHandle();
  const draft = page.getByRole('textbox', { name: 'Drawer draft' });
  await draft.fill('Draft through the SVG update');
  await draft.evaluate((node: HTMLInputElement) => node.setSelectionRange(0, 5));
  const polygon = page.locator('#drawer-portal-clip polygon');

  await polygon.evaluate(node => { node.setAttribute('points', '.60,.10 .99,.10 .99,.88 .60,.88'); });

  await expectHits(page, [[315, 233], [553, 235], [552, 310]], ['outside', 'panel', 'panel']);
  expect(await sampleColors(page, paintPoints)).toEqual([backgroundPaint, panelPaint]);
  expect(await modal.evaluate((node, old) => node === old, original)).toBe(true);
  await expect(draft).toBeFocused();
  await expect(draft).toHaveValue('Draft through the SVG update');
  expect(await draft.evaluate((node: HTMLInputElement) => [
    node.selectionStart, node.selectionEnd
  ])).toEqual([0, 5]);

  await page.mouse.click(315, 233);

  await expect(draft).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
  await expect(page.getByRole('button', { name: opener })).toBeFocused();
});

test('Drawer keeps paint, pointer dismissal and focus consistent when an ancestor clip changes',
  async ({ page }) => {
    const sample = drawerAncestorClipCases.find(entry => entry.name === 'ancestor-inset');
    if (!sample) throw new Error('Missing Drawer clip-path fixture');
    await open(page, sample.name);
    await page.addStyleTag({ content: solidDrawerPaint });
    const modal = page.locator(dialog);
    const original = await modal.elementHandle();
    const draft = page.getByRole('textbox', { name: 'Drawer draft' });
    const events = page.getByLabel('Drawer portal events');
    await expectHits(page, sample.points, ['mask', 'outside', 'outside', 'panel', 'outside']);
    await draft.fill('Kept while clipping changes');
    await draft.evaluate((node: HTMLInputElement) => node.setSelectionRange(0, 4));

    const paintPoints = [[210, 235], [210, 325], [210, 400], [777, 246], [777, 325]] as const;
    expect(await sampleColors(page, paintPoints)).toEqual([
      maskPaint, backgroundPaint, backgroundPaint, panelPaint, backgroundPaint
    ]);

    await page.mouse.click(210, 325);

    await expect(draft).toBeFocused();
    await expect(events).toHaveText('true');

    await page.locator(frame).evaluate(node => { node.style.clipPath = 'none'; });

    await expectHits(page, sample.points, ['mask', 'mask', 'mask', 'panel', 'panel']);
    await expect(modal).toHaveCSS('clip-path', 'none');
    expect(await modal.evaluate((node, old) => node === old, original)).toBe(true);
    await expect(draft).toHaveValue('Kept while clipping changes');
    await expect(draft).toBeFocused();
    expect(await draft.evaluate((node: HTMLInputElement) => [
      node.selectionStart, node.selectionEnd
    ])).toEqual([0, 4]);

    await page.locator(frame).evaluate(node => {
      node.style.clipPath = 'inset(0 0 250px)';
    });
    await expectHits(page, sample.points, ['mask', 'outside', 'outside', 'panel', 'outside']);
    await page.mouse.click(210, 235);

    await expect(modal).toHaveCount(0);
    await expect(events).toHaveText('true,pointerup,false');
    await expect(page.getByRole('button', { name: opener })).toBeFocused();
  });

test('Drawer removes a nested SVG clip from an open masked editor', async ({ page }) => {
  const sample = drawerAncestorClipCases.find(entry => entry.name === 'ancestor-svg-nested-child');
  const referenceClip = reference.cases.find(entry => entry.name === sample?.name);
  if (!sample || !referenceClip) throw new Error('Missing Drawer nested SVG measurements');
  await open(page, sample.name);
  await page.addStyleTag({ content: solidDrawerPaint });
  await expectHits(page, sample.points, referenceClip.hits);

  const modal = page.locator(dialog);
  const original = await modal.elementHandle();
  const draft = page.getByRole('textbox', { name: 'Drawer draft' });
  await draft.fill('Draft behind the nested clip');
  await draft.evaluate((node: HTMLInputElement) => node.setSelectionRange(0, 5));
  const polygon = page.locator('#drawer-portal-clip polygon');
  const maskPoint = [[315, 233]] as const;
  expect(await sampleColors(page, maskPoint)).toEqual([backgroundPaint]);

  await polygon.evaluate(node => { node.removeAttribute('clip-path'); });

  await expectHits(page, maskPoint, ['mask']);
  expect(await sampleColors(page, maskPoint)).toEqual([maskPaint]);
  expect(await modal.evaluate((node, old) => node === old, original)).toBe(true);
  await expect(draft).toBeFocused();
  await expect(draft).toHaveValue('Draft behind the nested clip');
  expect(await draft.evaluate((node: HTMLInputElement) => [
    node.selectionStart, node.selectionEnd
  ])).toEqual([0, 5]);

  await page.mouse.click(315, 233);

  await expect(modal).toHaveCount(0);
  await expect(page.getByLabel('Drawer portal events')).toHaveText('true,pointerup,false');
  await expect(page.getByRole('button', { name: opener })).toBeFocused();
});
