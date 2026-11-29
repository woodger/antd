import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-drawer-overflow-reference.json' with { type: 'json' };
import { drawerOverflowCases } from '../fixtures/drawer-overflow-cases';
import { drawerPortalViewport } from '../fixtures/drawer-portal-cases';
import { expect, test } from '../test';

type ClipStep = (typeof reference.cases)[number]['steps'][number];
const host = '.drawer-portal-frame';
const dialog = 'dialog.ant-drawer[open]';
const editor = 'Drawer draft';
const opener = 'Open portal Drawer';

/** Opens through the UI so the browser owns focus and modal initialization. */
async function open(page: Page, sample: string) {
  await page.goto(`/?fixture=drawer-portal&sample=${sample}`);
  await page.getByRole('button', { name: opener }).click();
  await expect(page.locator(dialog)).toBeVisible();
}

/** Checks the same physical coordinates against the mask in the independently captured bundle. */
async function expectMaskHits(page: Page, step: ClipStep) {
  const points = step.points.map(point => point.screen);
  await expect.poll(() => page.evaluate(points => points.map(([x, y]) => {
    const hit = document.elementFromPoint(x, y);
    return Boolean(hit?.classList.contains('ant-drawer-mask'));
  }), points)).toEqual(step.points.map(point => point.mask));
}

/** Changes only the scroll container while the native modal is active. */
async function scrollHost(page: Page, top: number) {
  await page.locator(host).evaluate((node, top) => { node.scrollTop = top; }, top);
}

test.use({ viewport: drawerPortalViewport, locale: 'en-US' });

for (const sample of drawerOverflowCases) {
  test(`Drawer matches the React overflow hit region for ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(entry => entry.name === sample.name);
    if (!expected) throw new Error(`Missing Drawer overflow measurements for ${sample.name}`);
    await open(page, sample.name);

    for (const step of expected.steps) {
      await scrollHost(page, step.scrollTop);
      await expectMaskHits(page, step);
    }

    const modal = page.locator(dialog);
    expect(await modal.evaluate(node => node.matches(':modal'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
    await expect(page.getByRole('button', { name: opener })).toBeFocused();
  });
}

test('clicks beyond a scrollport retain the Drawer draft and its visible mask dismisses it',
  async ({ page }) => {
    const step = reference.cases.find(item => item.name === 'nested-scrollport')?.steps[0];
    if (!step) throw new Error('Missing Drawer scrollport reference');
    await open(page, 'nested-scrollport');
    await expectMaskHits(page, step);
    const draft = page.getByRole('textbox', { name: editor });
    const events = page.getByLabel('Drawer portal events');
    const inside = step.points.find(point => point.mask);
    const outside = step.points.find(point => !point.mask);
    if (!inside || !outside) throw new Error('Expected both sides of the scrollport');
    await draft.fill('My draft');
    await draft.evaluate((node: HTMLInputElement) => node.setSelectionRange(0, 2));

    await page.mouse.click(outside.screen[0], outside.screen[1]);

    await expect(page.locator(dialog)).toBeVisible();
    await expect(draft).toBeFocused();
    await expect(draft).toHaveValue('My draft');
    expect(await draft.evaluate((node: HTMLInputElement) => [
      node.selectionStart, node.selectionEnd
    ])).toEqual([0, 2]);
    await expect(events).toHaveText('true');

    await page.mouse.click(inside.screen[0], inside.screen[1]);

    await expect(page.locator(dialog)).toHaveCount(0);
    await expect(events).toHaveText('true,pointerup,false');
    await expect(page.getByRole('button', { name: opener })).toBeFocused();
  });

test('a fully clipped container keeps the modal reachable and restores its local mask on return',
  async ({ page }) => {
    const step = reference.cases.find(item => item.name === 'nested-scrollport')?.steps[0];
    if (!step) throw new Error('Missing Drawer scrollport reference');
    await open(page, 'nested-scrollport');
    await expectMaskHits(page, step);
    const modal = page.locator(dialog);
    const original = await modal.elementHandle();
    const draft = page.getByRole('textbox', { name: editor });
    await draft.fill('Visible draft');

    await scrollHost(page, 600);

    await expect(modal).toHaveCSS('width', '1300px');
    await expect(draft).toBeInViewport();
    await expect(draft).toBeFocused();

    await scrollHost(page, 0);

    await expectMaskHits(page, step);
    expect(await modal.evaluate((node, old) => node === old, original)).toBe(true);
    await expect(draft).toBeFocused();
    await expect(draft).toHaveValue('Visible draft');
  });

test('expanding the scrollport restores the authored clip on the open Drawer', async ({ page }) => {
  const step = reference.cases.find(item => item.name === 'authored-circle')?.steps[0];
  if (!step) throw new Error('Missing Drawer author clip reference');
  await open(page, 'authored-circle');
  await expectMaskHits(page, step);
  const original = await page.locator(dialog).elementHandle();

  await page.locator(host).evaluate(node => { node.style.height = '500px'; });

  const modal = page.locator(dialog);
  await expect(modal).toHaveCSS('clip-path', /^circle\(/);
  expect(await modal.evaluate((node, old) => node === old, original)).toBe(true);
  await expect(page.getByLabel('Drawer portal events')).toHaveText('true');
});
