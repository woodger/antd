import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { readDropdownPortalGeometry } from '../dropdown-portal-geometry-metrics';
import {
  dropdownPortalCases, dropdownPortalViewport,
  type DropdownPortalCase
} from '../fixtures/dropdown-portal-geometry-cases';
import { expect, test } from '../test';
import {
  advanceTreeSelectMotionFrames,
  installTreeSelectMotionClock,
  setTreeSelectMotionTime
} from '../tree-select-motion-metrics';

type Geometry = NonNullable<ReturnType<typeof readDropdownPortalGeometry>>;

interface Capture {
  name: string;
  initial: Geometry;
  scrolled?: Geometry;
  changed?: Geometry;
}

const path = new URL(
  '../../reference/ant-design-dropdown-portal-geometry-reference.json',
  import.meta.url
);
const reference: { cases: Capture[]; } = JSON.parse(readFileSync(path, 'utf8'));

/** Compares separate painted and layout boxes with a one CSS-pixel rounding allowance. */
async function expectGeometry(page: Page, expected: Geometry) {
  await expect.poll(async () => {
    const actual = await page.evaluate(readDropdownPortalGeometry);
    if (!actual) return actual;

    for (const key of ['anchor', 'popup', 'arrow'] as const) {
      const actualBox = actual[key];
      const expectedBox = expected[key];
      if (actualBox && expectedBox && actualBox.every((value, index) =>
        Math.abs(value - expectedBox[index]) <= 1)) {
        actual[key] = expectedBox;
      }
    }
    if (Math.abs(actual.width - expected.width) <= 1) actual.width = expected.width;

    return actual;
  }).toEqual(expected);
}

/** Resizes the portal, then supplies another alignment point through the public trigger. */
async function changePortal(page: Page, sample: DropdownPortalCase) {
  await page.locator('#dropdown-portal').evaluate((node, value) => {
    if (value.changeTransform) node.style.transform = value.changeTransform;
    if (value.changeWidth) node.style.width = value.changeWidth;
  }, sample);
  if (sample.point) {
    await page.mouse.click(sample.point[0] + 2, sample.point[1] + 2, { button: 'right' });
  }
}

test.use({ viewport: dropdownPortalViewport, locale: 'en-US' });

for (const sample of dropdownPortalCases) {
  test(`Dropdown matches React portal geometry for ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(row => row.name === sample.name);
    if (!expected) throw new Error(`Missing React reference for ${sample.name}`);

    await page.goto(`/?fixture=dropdown-portal-geometry&sample=${sample.name}`);
    const button = page.getByRole('button', { name: 'Portal commands', exact: true });
    await expect(button).toBeVisible();
    if (sample.point) await page.mouse.click(...sample.point, { button: 'right' });
    else await button.click();
    const popup = page.locator('.dropdown-portal-popup:popover-open');

    await expectGeometry(page, expected.initial);
    const original = await popup.elementHandle();

    if (expected.scrolled && sample.scroll) {
      const command = popup.getByRole('menuitem', { name: 'Alpha', exact: true });
      await command.focus();
      await page.locator('#dropdown-portal-frame').evaluate((frame, [top, documentTop]) => {
        frame.scrollTop = top;
        window.scrollTo(0, documentTop);
      }, sample.scroll);

      await expectGeometry(page, expected.scrolled);
      await expect(command).toBeFocused();
    }

    if (expected.changed) {
      await changePortal(page, sample);

      await expectGeometry(page, expected.changed);
    }

    expect(await popup.evaluate((node, previous) => node === previous, original)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0);
    await expect(button).toBeFocused();
    await expect(page.getByLabel('Dropdown open changes')).toHaveText('trigger true, trigger false');
  });
}

test('Dropdown preserves the native gap in a scaled portal without a Source theme', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?fixture=dropdown-portal-geometry&sample=zoom-stretch&native');
  const button = page.getByRole('button', { name: 'Portal commands', exact: true });
  const popup = page.locator('.dropdown-portal-popup:popover-open');
  await button.click();

  await expect.poll(async () => {
    const trigger = await button.boundingBox();
    const menu = await popup.boundingBox();
    if (!trigger || !menu) return Infinity;
    return Math.abs(menu.y - trigger.y - trigger.height - 8);
  }).toBeLessThan(1);
});

test('Dropdown measures a width inherited from the trigger scope', async ({ page }) => {
  await page.goto('/?fixture=dropdown-portal-geometry&sample=plain-authored-width&scoped-width');
  await page.getByRole('button', { name: 'Portal commands', exact: true }).click({ button: 'right' });
  const popup = page.locator('.dropdown-portal-popup:popover-open');

  await expect(popup).toHaveCSS('width', '178.25px');
});

test('keyboard activation runs a command in the projected menu', async ({ page }) => {
  await page.goto('/?fixture=dropdown-portal-geometry&sample=zoom-stretch');
  const button = page.getByRole('button', { name: 'Portal commands', exact: true });
  const popup = page.locator('.dropdown-portal-popup:popover-open');
  await button.press('ArrowDown');
  await expect(popup.getByRole('menuitem', { name: 'Alpha', exact: true })).toBeFocused();

  await page.keyboard.press('Enter');

  await expect(popup).toHaveCount(0);
  await expect(button).toBeFocused();
  await expect(page.getByLabel('Dropdown command')).toHaveText('alpha');
  await expect(page.getByLabel('Dropdown open changes')).toHaveText('trigger true, menu false');
});

const portalSlides = [
  ['bottomLeft', 'bottomLeft', 'up', 'height', 'y'],
  ['topLeft', 'topLeft', 'down', 'height', 'bottom'],
  ['rightTop', 'rightTop', 'left', 'width', 'x'],
  ['leftTop', 'leftTop', 'right', 'width', 'right'],
  ['bottomLeft', 'topLeft', 'up', 'height', 'bottom']
] as const;

for (const [requested, placed, motion, size, edge] of portalSlides) {
  test(`Dropdown animates from the ${edge} edge when ${requested} resolves to ${placed}`, async ({ page }) => {
    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto(`/?fixture=dropdown-portal-geometry&sample=zoom-stretch&motion=${requested}&center`);
    if (requested !== placed) {
      await page.addStyleTag({
        content: '.dropdown-portal-anchor { top: 631px !important; }'
      });
    }
    await page.getByRole('button', { name: 'Portal commands', exact: true }).click();
    await page.evaluate(advanceTreeSelectMotionFrames, 8);

    const popup = page.locator('.dropdown-portal-popup:popover-open');
    const activeClass = new RegExp(`ant-slide-${motion}-appear-active`);
    await expect(popup).toHaveClass(activeClass);
    await expect(popup).toHaveAttribute('data-ant-dropdown-placement', placed);
    const start = await popup.boundingBox();
    if (!start) throw new Error('The opening panel is hidden');

    await popup.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    const settled = await popup.boundingBox();
    if (!settled) throw new Error('The opened panel is hidden');

    expect(Math.abs(start[size] - settled[size] * 0.8)).toBeLessThan(1);
    expect(Math.abs(readEdge(start) - readEdge(settled))).toBeLessThan(1);

    await page.keyboard.press('Escape');
    await page.evaluate(advanceTreeSelectMotionFrames, 8);
    await expect(popup).toHaveAttribute('inert', '');
    await page.evaluate(setTreeSelectMotionTime, 185);
    const leaving = await popup.boundingBox();
    if (!leaving) throw new Error('The panel was hidden before the animation ended');

    expect(leaving[size]).toBeLessThan(settled[size] - 1);
    expect(Math.abs(readEdge(leaving) - readEdge(settled))).toBeLessThan(1);

    await popup.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    await expect(popup).toHaveCount(0);

    /** Converts named placement edges to viewport coordinates for the motion assertions. */
    function readEdge(box: { x: number; y: number; width: number; height: number; }) {
      if (edge === 'right') return box.x + box.width;
      if (edge === 'bottom') return box.y + box.height;
      return box[edge];
    }
  });
}

test('Dropdown leaves the live transform to an explicitly named transition', async ({ page }) => {
  await page.addInitScript(installTreeSelectMotionClock);
  await page.goto('/?fixture=dropdown-portal-geometry&sample=zoom-stretch&motion=bottomLeft'
    + '&center&transition=fixture-move');
  await page.addStyleTag({ content: `
    @keyframes fixture-move-in {
      from {
        transform: translateX(20px);
      }
      to {
        transform: translateX(0);
      }
    }
    .dropdown-portal-popup.fixture-move-appear-active {
      animation: fixture-move-in 200ms both;
    }
  ` });
  await page.getByRole('button', { name: 'Portal commands', exact: true }).click();
  await page.evaluate(advanceTreeSelectMotionFrames, 8);

  const popup = page.locator('.dropdown-portal-popup:popover-open');
  await expect(popup).toHaveClass(/fixture-move-appear-active/);
  await expect(popup).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 20, 0)');

  await popup.dispatchEvent('animationend', { bubbles: true });
  await page.evaluate(advanceTreeSelectMotionFrames, 4);
  await expect(popup).toHaveCSS('transform', 'none');
});
