import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import {
  tabsMorePortalCases,
  tabsMorePortalViewport,
  type TabsMorePortalCase
} from '../fixtures/tabs-more-portal-cases';
import { readTabsMorePortalGeometry } from '../tabs-more-portal-metrics';
import { expect, test } from '../test';
import {
  advanceTreeSelectMotionFrames,
  installTreeSelectMotionClock,
  setTreeSelectMotionTime
} from '../tree-select-motion-metrics';

type Geometry = NonNullable<ReturnType<typeof readTabsMorePortalGeometry>>;

interface Capture {
  name: string;
  initial: Geometry;
  changed?: Geometry;
  scrolled?: Geometry;
}

const path = new URL('../../reference/ant-design-tabs-more-portal-reference.json', import.meta.url);
const reference: { cases: Capture[]; } = JSON.parse(readFileSync(path, 'utf8'));

/** Compares portal geometry in viewport and layout units, keeping callback metadata exact. */
async function expectGeometry(page: Page, expected: Geometry) {
  await expect.poll(async () => {
    const actual = await page.evaluate(readTabsMorePortalGeometry);
    if (!actual) return actual;

    for (const key of ['anchor', 'popup', 'arrow', 'size', 'offsets'] as const) {
      const values = actual[key];
      const target = expected[key];
      if (values && target && values.every((value, index) => Math.abs(value - target[index]) <= 1)) {
        actual[key] = target;
      }
    }
    return actual;
  }).toEqual(expected);
}

/** Opens More through its real button, with a consistent client point for context menus. */
async function open(page: Page, sample: TabsMorePortalCase) {
  const button = page.getByRole('button', { name: 'Position More', exact: true });
  if (sample.more?.alignPoint) {
    await button.click({ button: 'right', position: { x: 11, y: 7 } });
  }
  else {
    await button.click();
  }
}

test.use({ viewport: tabsMorePortalViewport, locale: 'en-US' });

for (const sample of tabsMorePortalCases) {
  test(`Tabs More matches React in the ${sample.name} portal`, async ({ page }) => {
    const expected = reference.cases.find(row => row.name === sample.name);
    if (!expected) throw new Error(`Missing React reference for ${sample.name}`);

    await page.goto(`/?fixture=tabs-more-portal&sample=${sample.name}`);
    await open(page, sample);
    const panel = page.locator('.position-container .ant-tabs-dropdown:popover-open');

    await expectGeometry(page, expected.initial);
    const original = await panel.elementHandle();

    if (expected.scrolled && sample.scroll) {
      const input = panel.getByRole('textbox', { name: 'Position draft', exact: true });
      await input.focus();
      await page.locator('.position-container').evaluate((node, top) => {
        node.scrollTop = top;
      }, sample.scroll);

      await expectGeometry(page, expected.scrolled);
      await expect(input).toBeFocused();
    }

    if (expected.changed && sample.changeTransform) {
      const input = panel.getByRole('textbox', { name: 'Position draft', exact: true });
      await input.fill('Keep this draft');
      await input.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 6));
      const earlier = await panel.boundingBox();
      const before = page.getByLabel('Tabs portal box before alignment');
      await before.evaluate(node => { node.setAttribute('data-capture', ''); });

      await page.locator('.position-container').evaluate((node, transform) => {
        node.style.transform = transform;
      }, sample.changeTransform);

      await expectGeometry(page, expected.changed);
      await expect.poll(async () => JSON.parse(await before.textContent() || 'null')).toEqual(earlier);
      await expect(input).toBeFocused();
      await expect(input).toHaveValue('Keep this draft');
      expect(await input.evaluate((node: HTMLInputElement) => [
        node.selectionStart, node.selectionEnd
      ])).toEqual([1, 6]);
    }

    if (sample.name === 'perspective') {
      const calls = page.getByLabel('Tabs portal alignment calls');
      const count = await calls.textContent();
      await page.evaluate(async () => {
        for (let frame = 0; frame < 8; frame++) await new Promise(requestAnimationFrame);
      });
      await expect(calls).toHaveText(count ?? '');
    }

    expect(await panel.evaluate((node, previous) => node === previous, original)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Position More', exact: true })).toBeFocused();
  });
}

test('Tabs More skips alignment at zero scale and recovers when it becomes visible', async ({ page }) => {
  const expected = reference.cases.find(row => row.name === 'scale');
  if (!expected) throw new Error('Missing React reference for scale');
  await page.goto('/?fixture=tabs-more-portal&sample=scale');
  const portal = page.locator('.position-container');
  await portal.evaluate(node => { node.style.transform = 'scale(0)'; });
  await page.getByRole('button', { name: 'Position More', exact: true }).click();

  const panel = portal.locator('.ant-tabs-dropdown:popover-open');
  await expect(panel).toHaveCount(1);
  const box = await panel.boundingBox();
  expect(box?.x).toBeLessThan(-1000);
  await expect(page.getByLabel('Tabs portal alignment calls')).toHaveText('0');

  await portal.evaluate(node => { node.style.transform = 'scale(.8,1.2)'; });

  await expectGeometry(page, expected.initial);
});

test('Tabs More tracks the current portal for point dismissal', async ({ page }) => {
  await page.goto('/?fixture=tabs-more-portal&sample=fixed-point&retarget');
  const more = page.getByRole('button', { name: 'Position More', exact: true });
  await more.click({ button: 'right', position: { x: 11, y: 7 } });
  const panel = page.locator('.ant-tabs-dropdown:popover-open');
  const original = await panel.elementHandle();
  const draft = panel.getByRole('textbox', { name: 'Position draft', exact: true });
  await draft.fill('Keep the same node');

  await page.getByRole('button', { name: 'Change tabs portal', exact: true })
    .evaluate((node: HTMLButtonElement) => node.click());
  await expect(page.locator('[data-portal="second"]').locator(panel)).toHaveCount(1);
  expect(await panel.evaluate((node, previous) => node === previous, original)).toBe(true);
  await expect(draft).toBeFocused();
  await expect(draft).toHaveValue('Keep the same node');

  await page.locator('[data-portal="first"]').evaluate(node => { node.scrollTop = 43; });
  await page.evaluate(async () => {
    for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
  });
  await expect(panel).toHaveCount(1);

  await page.locator('[data-portal="second"]').evaluate(node => { node.scrollTop = 47; });
  await expect(panel).toHaveCount(0);
});

test('selects a hidden tab through the projected RTL listbox', async ({ page }) => {
  await page.goto('/?fixture=tabs-more-portal&sample=rtl-menu');
  await page.getByRole('button', { name: 'Position More', exact: true }).click();
  const panel = page.locator('.ant-tabs-dropdown:popover-open');

  await panel.getByRole('option', { name: 'Tab 10', exact: true }).click();

  await expect(page.getByLabel('Tabs portal active key')).toHaveText('9');
  await expect(panel).toHaveCount(0);
});

const slides = [
  ['scale', 'up', 'up'],
  ['scroll', 'down', 'down'],
  ['scale', 'down', 'up'],
  ['scroll', 'up', 'down']
] as const;

for (const [sample, direction, effective] of slides) {
  test(`Tabs More slide-${direction} uses the ${effective} origin in ${sample}`, async ({ page }) => {
    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto(`/?fixture=tabs-more-portal&sample=${sample}&motion&destroy`
      + `&transition=ant-slide-${direction}`);
    const trigger = page.getByRole('button', { name: 'Position More', exact: true });
    const panel = page.locator('.ant-tabs-dropdown:popover-open');
    await trigger.click();
    await page.evaluate(advanceTreeSelectMotionFrames, 8);

    const activeClass = new RegExp(`ant-slide-${direction}-appear-active`);
    await expect(panel).toHaveClass(activeClass);
    const start = await panel.boundingBox();
    if (!start) throw new Error('The opening panel is hidden');

    await panel.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    const settled = await panel.boundingBox();
    if (!settled) throw new Error('The open panel is hidden');

    expect(Math.abs(start.height - settled.height * 0.8)).toBeLessThan(1);
    expect(Math.abs(edge(start) - edge(settled))).toBeLessThan(1);

    await trigger.press('Escape');
    await page.evaluate(advanceTreeSelectMotionFrames, 8);
    await expect(panel).toHaveAttribute('inert', '');
    await page.evaluate(setTreeSelectMotionTime, 175);
    const leaving = await panel.boundingBox();
    if (!leaving) throw new Error('The closing panel is hidden');

    expect(leaving.height).toBeLessThan(settled.height - 1);
    expect(Math.abs(edge(leaving) - edge(settled))).toBeLessThan(1);

    await panel.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    await expect(page.locator('.position-container .ant-tabs-dropdown')).toHaveCount(0);

    /** A downward slide keeps the bottom edge and an upward slide keeps the top. */
    function edge(box: { y: number; height: number; }) {
      return effective === 'down' ? box.y + box.height : box.y;
    }
  });
}

test('an explicitly named Tabs transition controls the live transform', async ({ page }) => {
  await page.addInitScript(installTreeSelectMotionClock);
  await page.goto('/?fixture=tabs-more-portal&sample=scale&motion&transition=fixture-tabs-transition');
  await page.addStyleTag({ content: `
    @keyframes fixture-tabs-move {
      from {
        transform: translateX(24px);
      }
      to {
        transform: translateX(0);
      }
    }
    .ant-tabs-dropdown.fixture-tabs-transition-appear-active {
      animation: fixture-tabs-move 200ms both;
    }
  ` });
  await page.getByRole('button', { name: 'Position More', exact: true }).click();
  await page.evaluate(advanceTreeSelectMotionFrames, 8);

  const panel = page.locator('.ant-tabs-dropdown:popover-open');
  await expect(panel).toHaveClass(/fixture-tabs-transition-appear-active/);
  await expect(panel).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 24, 0)');

  await panel.dispatchEvent('animationend', { bubbles: true });
  await page.evaluate(advanceTreeSelectMotionFrames, 4);
  await expect(panel).toHaveCSS('transform', 'none');
});

test('projects Tabs More with a named transition when reduced motion is requested', async ({ page }) => {
  const expected = reference.cases.find(row => row.name === 'scale');
  if (!expected) throw new Error('Missing React reference for scale');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?fixture=tabs-more-portal&sample=scale&motion&transition=fixture-tabs-transition');

  await page.getByRole('button', { name: 'Position More', exact: true }).click();

  await expectGeometry(page, expected.initial);
});
