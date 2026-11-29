import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-drawer-portal-reference.json' with { type: 'json' };
import {
  drawerPortalCases, drawerPortalResize, drawerPortalViewport
} from '../fixtures/drawer-portal-cases';
import { readDrawerPortalGeometry } from '../drawer-portal-metrics';
import { expect, test } from '../test';

type Geometry = NonNullable<ReturnType<typeof readDrawerPortalGeometry>>;
const host = '.drawer-portal-host';
const root = 'dialog.ant-drawer[open]';

/** Opens through a real user gesture so focus restoration has an opener. */
async function open(page: Page, sample: string) {
  await page.goto(`/?fixture=drawer-portal&sample=${sample}`);
  await page.getByRole('button', { name: 'Open portal Drawer' }).click();
  await expect(page.getByRole('dialog', { name: 'Portal Drawer' })).toBeVisible();
}

/** Allows one CSS pixel of rounding across the two browser layout paths. */
async function expectGeometry(page: Page, expected: Geometry) {
  await expect.poll(async () => {
    const actual = await page.evaluate(readDrawerPortalGeometry);
    if (!actual) return null;

    for (const part of ['host', 'root', 'mask', 'wrapper', 'size'] as const) {
      if (actual[part].every((value, index) => Math.abs(value - expected[part][index]) <= 1)) {
        actual[part] = expected[part];
      }
    }
    return actual;
  }).toEqual(expected);
}

test.use({ viewport: drawerPortalViewport, locale: 'en-US' });

for (const sample of drawerPortalCases) {
  test(`Drawer matches the React portal geometry for ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(item => item.name === sample.name);
    if (!expected) throw new Error(`Missing Drawer measurements for ${sample.name}`);
    await open(page, sample.name);

    await expectGeometry(page, expected.initial);
    const widthAtOpen = page.getByLabel('Drawer width at open', { exact: true });
    await expect.poll(async () => {
      const width = await widthAtOpen.textContent();
      return width ? Math.abs(Number(width) - expected.initial.root[2]) : Infinity;
    }).toBeLessThanOrEqual(1);

    const dialog = page.locator(root);
    expect(await dialog.evaluate(node => node.matches(':modal'))).toBe(!sample.nonModal);
    const editor = page.getByRole('textbox', { name: 'Drawer draft', exact: true });
    await editor.fill('Draft in the current panel');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 7));
    const originalEditor = await editor.elementHandle();
    const originalDialog = await dialog.elementHandle();

    if (expected.resized) {
      await page.locator(host).evaluate((node, css) => Object.assign(node.style, css), drawerPortalResize);
      await expectGeometry(page, expected.resized);
    }
    if (sample.scroll && expected.scrolled) {
      await page.locator('.drawer-portal-frame').evaluate((node, top) => {
        node.scrollTop = top;
      }, sample.scroll);
      await expectGeometry(page, expected.scrolled);
    }
    if (sample.nextTransform && expected.transformed) {
      await page.locator(host).evaluate((node, transform) => {
        node.style.transform = transform;
      }, sample.nextTransform);
      await expectGeometry(page, expected.transformed);
    }

    expect(await dialog.evaluate((node, old) => node === old, originalDialog)).toBe(true);
    expect(await editor.evaluate((node, old) => node === old, originalEditor)).toBe(true);
    expect(await editor.evaluate((node: HTMLInputElement) => [
      node.selectionStart, node.selectionEnd
    ])).toEqual([1, 7]);
    await expect(editor).toHaveValue('Draft in the current panel');
    await expect(editor).toBeFocused();
    await expect(page.getByLabel('Drawer portal events')).toHaveText('true');

    await editor.press('Escape');

    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Open portal Drawer' })).toBeFocused();
  });
}

test('the local mask dismisses Drawer and the transparent outer backdrop preserves modality',
  async ({ page }) => {
    await open(page, 'inline-right');
    const mask = page.locator(`${root} > .ant-drawer-mask`);
    const dialog = page.locator(root);
    const events = page.getByLabel('Drawer portal events');
    const outside = page.getByRole('textbox', { name: 'Drawer outside field', exact: true });
    const editor = page.getByRole('textbox', { name: 'Drawer draft', exact: true });
    await editor.focus();

    await page.mouse.click(5, 5);
    await outside.evaluate((node: HTMLInputElement) => node.focus());

    await expect(dialog).toBeVisible();
    await expect(editor).toBeFocused();
    await expect(events).toHaveText('true');

    const bounds = await mask.boundingBox();
    if (!bounds) throw new Error('Missing Drawer mask bounds');
    await page.mouse.click(bounds.x + 12, bounds.y + 12);

    await expect(dialog).toHaveCount(0);
    await expect(events).toHaveText('true,pointerup,false');
    await expect(page.getByRole('button', { name: 'Open portal Drawer' })).toBeFocused();
  });

test('a collapsed container keeps the native Drawer reachable and recovers its local geometry',
  async ({ page }) => {
    const expected = reference.cases.find(item => item.name === 'inline-left-scale');
    if (!expected) throw new Error('Missing scaled Drawer measurements');
    await open(page, 'inline-left-scale');
    await expectGeometry(page, expected.initial);
    const owner = page.locator(host);
    const dialog = page.locator(root);
    const editor = page.getByRole('textbox', { name: 'Drawer draft', exact: true });
    await editor.fill('Reachable draft');
    const original = await dialog.elementHandle();

    await owner.evaluate(node => { node.style.transform = 'scale(0)'; });

    await expect(dialog).toHaveCSS('width', '1300px');
    await expect(editor).toBeInViewport();
    await expect(editor).toBeFocused();
    expect(await dialog.evaluate(node => node.matches(':modal'))).toBe(true);

    await owner.evaluate(node => { node.style.transform = 'scale(.9,1.15)'; });

    await expectGeometry(page, expected.initial);
    expect(await dialog.evaluate((node, old) => node === old, original)).toBe(true);
    await expect(editor).toHaveValue('Reachable draft');
    await expect(editor).toBeFocused();
  });

test('a live focus mode change keeps authored local styles, the same panel and the editor',
  async ({ page }) => {
    const expected = reference.cases.find(item => item.name === 'local-relative-box');
    if (!expected) throw new Error('Missing styled Drawer measurements');
    await open(page, 'local-relative-box');
    const dialog = page.locator(root);
    const editor = page.getByRole('textbox', { name: 'Drawer draft', exact: true });
    const toggle = page.getByText('Toggle Drawer modality', { exact: true });
    const original = await dialog.elementHandle();
    await editor.fill('Draft through mode changes');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(3, 8));

    await toggle.evaluate((node: HTMLButtonElement) => node.click());

    await expect(dialog).not.toHaveAttribute('aria-modal', 'true');
    await expectGeometry(page, expected.initial);
    await expect(dialog).toHaveCSS('position', 'absolute');
    await expect(dialog).toHaveCSS('transform', 'none');
    await expect(editor).toBeFocused();

    await toggle.evaluate((node: HTMLButtonElement) => node.click());

    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expectGeometry(page, expected.initial);
    expect(await dialog.evaluate((node, old) => node === old && node.matches(':modal'), original))
      .toBe(true);
    await expect(editor).toHaveValue('Draft through mode changes');
    await expect(editor).toBeFocused();
    expect(await editor.evaluate((node: HTMLInputElement) => [
      node.selectionStart, node.selectionEnd
    ])).toEqual([3, 8]);
    await expect(page.getByLabel('Drawer portal events')).toHaveText('true');
  });

test('a point inside the projected mask dismisses Drawer inside a perspective portal',
  async ({ page }) => {
    await open(page, 'provider-perspective');
    const point = { x: 296, y: 246 };
    const maskHit = await page.evaluate(({ x, y }) =>
      document.elementFromPoint(x, y)?.classList.contains('ant-drawer-mask'), point);

    expect(maskHit).toBe(true);
    await page.mouse.click(point.x, point.y);

    await expect(page.locator(root)).toHaveCount(0);
    await expect(page.getByLabel('Drawer portal events')).toHaveText('true,pointerup,false');
    await expect(page.getByRole('button', { name: 'Open portal Drawer' })).toBeFocused();
  });
