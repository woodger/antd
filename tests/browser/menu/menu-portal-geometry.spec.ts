import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { menuPortalCases, menuPortalViewport } from '../fixtures/menu-portal-geometry-cases';
import { readMenuPortalGeometry } from '../menu-portal-geometry-metrics';
import { expect, test } from '../test';
import {
  advanceTreeSelectMotionFrames, installTreeSelectMotionClock, setTreeSelectMotionTime
} from '../tree-select-motion-metrics';

type Geometry = NonNullable<ReturnType<typeof readMenuPortalGeometry>>;

interface PortalReference {
  name: string;
  initial: Geometry;
  scrolled?: Geometry;
  changed?: Geometry;
}

const capture = new URL(
  '../../reference/ant-design-menu-portal-geometry-reference.json',
  import.meta.url
);
const reference: { cases: PortalReference[]; } = JSON.parse(readFileSync(capture, 'utf8'));

/** Allows one physical CSS pixel of layout rounding and compares the placement class exactly. */
async function expectGeometry(page: Page, expected: Geometry) {
  await expect.poll(async () => {
    const actual = await page.evaluate(readMenuPortalGeometry);
    if (!actual) return actual;

    for (const key of ['anchor', 'popup'] as const) {
      if (actual[key].every((value, index) => Math.abs(value - expected[key][index]) <= 1)) {
        actual[key] = expected[key];
      }
    }

    return actual;
  }).toEqual(expected);
}

test.use({ viewport: menuPortalViewport, locale: 'en-US' });

for (const sample of menuPortalCases) {
  test(`submenu matches React portal geometry in ${sample.name}`, async ({ page }) => {
    const expected = reference.cases.find(row => row.name === sample.name);
    if (!expected) throw new Error(`Missing React reference for ${sample.name}`);

    await page.goto(`/?fixture=menu-portal-geometry&sample=${sample.name}`);
    const branch = page.getByRole('menuitem', { name: 'Portal branch', exact: true });
    await branch.click();
    const submenu = page.locator('.portal-audit-submenu:popover-open');

    await expectGeometry(page, expected.initial);
    const original = await submenu.elementHandle();

    if (expected.scrolled) {
      await page.locator('#menu-portal-frame').evaluate((node, offsets) => {
        node.scrollTop = offsets.container;
        window.scrollTo(0, offsets.document);
      }, { container: sample.scroll ?? 0, document: sample.documentScroll ?? 0 });

      await expectGeometry(page, expected.scrolled);
    }

    if (expected.changed && sample.transform) {
      await branch.press('ArrowRight');
      const leaf = submenu.getByRole('menuitem', { name: 'Portal leaf', exact: true });
      await expect(leaf).toBeFocused();

      await page.locator('#menu-portal-frame').evaluate((node, transform) => {
        node.style.transform = transform;
      }, sample.transform);

      await expectGeometry(page, expected.changed);
      await expect(leaf).toBeFocused();
      expect(await submenu.evaluate((node, prior) => node === prior, original)).toBe(true);

      await leaf.press('Escape');
      await expect(submenu).toHaveCount(0);
      await expect(branch).toBeFocused();

      await branch.press('ArrowRight');
      await expect(leaf).toBeFocused();
      await leaf.press('Enter');
      await expect(page.getByLabel('Portal menu selection')).toHaveText('leaf');
      return;
    }

    expect(await submenu.evaluate((node, prior) => node === prior, original)).toBe(true);
  });
}

test('submenu keeps the native gap when the portal is scaled', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?fixture=menu-portal-geometry&sample=scale-zoom&native');
  const branch = page.getByRole('menuitem', { name: 'Portal branch', exact: true });
  const submenu = page.locator('.portal-audit-submenu:popover-open');
  await branch.click();

  await expect.poll(async () => {
    const anchor = await branch.boundingBox();
    const panel = await submenu.boundingBox();
    if (!anchor || !panel) return Infinity;
    return Math.abs(panel.y - anchor.y - anchor.height - 8);
  }).toBeLessThan(1);
});

for (const [name, animation, widthRatio, heightRatio] of [
  ['rotate', 'zoom-big', 0.8, 0.8],
  ['scale-zoom', 'slide-up', 1, 0.8]
] as const) {
  test(`submenu animates with ${animation} in ${name}`, async ({ page }) => {
    const expected = reference.cases.find(row => row.name === name);
    if (!expected) throw new Error(`Missing React reference for ${name}`);

    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto(`/?fixture=menu-portal-geometry&sample=${name}&motion`);
    await page.addStyleTag({ content: `
      #menu-portal-target {
        --ant-overlay-motion-origin-x: 200px;
        --ant-overlay-motion-origin-y: 200px;
      }
    ` });
    const branch = page.getByRole('menuitem', { name: 'Portal branch', exact: true });
    await branch.click();
    await page.evaluate(advanceTreeSelectMotionFrames, 8);

    const submenu = page.locator('.portal-audit-submenu:popover-open');
    const activeClass = new RegExp(`ant-${animation}-appear-active`);
    await expect(submenu).toHaveClass(activeClass);
    const box = await submenu.boundingBox();
    expect(Math.abs((box?.width ?? 0) - expected.initial.popup[2] * widthRatio)).toBeLessThan(1);
    expect(Math.abs((box?.height ?? 0) - expected.initial.popup[3] * heightRatio)).toBeLessThan(1);
    expect(Math.abs((box?.y ?? 0) - expected.initial.popup[1])).toBeLessThan(1);

    await submenu.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);

    await expectGeometry(page, expected.initial);

    await branch.press('Escape');
    await page.evaluate(advanceTreeSelectMotionFrames, 8);
    const leaveClass = new RegExp(`ant-${animation}-leave-active`);
    await expect(submenu).toHaveClass(leaveClass);
    await expect(submenu).toHaveAttribute('inert', '');

    await page.evaluate(setTreeSelectMotionTime, 160);
    const leaving = await submenu.boundingBox();
    expect(leaving).not.toBeNull();
    expect(leaving?.height).toBeLessThan(expected.initial.popup[3] - 1);
    expect(Math.abs((leaving?.y ?? 0) - expected.initial.popup[1])).toBeLessThan(1);

    await submenu.dispatchEvent('animationend', { bubbles: true });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);

    await expect(submenu).toHaveCount(0);
  });
}
