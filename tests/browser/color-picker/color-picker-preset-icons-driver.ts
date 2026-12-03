// Observes the preset disclosure icons independently of the editor and overlay implementation.
import type { Locator, Page } from '@playwright/test';

export const colorPresetIconProfiles = [
  { id: 'canonical', root: 'ant', picker: 'ant-color-picker',
    collapse: 'ant-collapse', direction: 'ltr' },
  { id: 'local-rtl', root: 'suite', picker: 'work-color-picker',
    collapse: 'suite-collapse', direction: 'rtl' }
] as const;
export const colorPresetIconGroups = [
  { label: 'Saved colors', key: 'saved', colors: ['#112233', '#778899'], defaultOpen: false },
  { label: 'Muted colors', key: 'muted', colors: ['#605647'] }
];
export const colorPresetIconTheme = { token: { motion: false } };

type Profile = typeof colorPresetIconProfiles[number];

/** Reads the RTL transform on the icon owner and the disclosure transform on the SVG. */
function measureArrow(header: Locator, namespace: string) {
  return header.locator('svg').evaluate((svg, namespace) => {
    const owner = svg.parentElement;
    if (!owner) {
      throw new Error('Missing preset arrow owner');
    }

    /** Normalizes computed matrices to clockwise degrees for parity across runs. */
    function rotation(transform: string) {
      if (transform === 'none') {
        return 0;
      }

      const matrix = new DOMMatrixReadOnly(transform);
      return (Math.round(Math.atan2(matrix.b, matrix.a) * 180 / Math.PI) + 360) % 360;
    }

    const { width, height, color, transform } = getComputedStyle(svg);
    return {
      classes: [...owner.classList].filter(name => name === namespace
        || name.startsWith(namespace + '-')),
      icon: svg.getAttribute('data-icon'),
      viewBox: svg.getAttribute('viewBox'),
      paths: [...svg.querySelectorAll('path')].map(path => path.getAttribute('d')),
      width: Number.parseFloat(width), height: Number.parseFloat(height), color,
      ownerRotation: rotation(getComputedStyle(owner).transform), glyphRotation: rotation(transform)
    };
  }, namespace);
}

/** Changes icon context with the open palette and focused preset control in place. */
export async function observeColorPresetIcons(page: Page, profile: Profile) {
  const popup = page.locator('.preset-icon-popup:visible');
  const header = `[class~="${profile.collapse}-header"]`;
  const saved = popup.locator(header).filter({ hasText: 'Saved colors' });
  const muted = popup.locator(header).filter({ hasText: 'Muted colors' });
  const control = saved.locator('button').or(
    popup.locator(`${header}[role="button"]`).filter({ hasText: 'Saved colors' })
  );
  const svg = saved.locator('svg');

  await saved.waitFor({ state: 'visible' });
  const initial = {
    closed: await measureArrow(saved, 'glyph'),
    opened: await measureArrow(muted, 'glyph')
  };
  await control.focus();
  const originalControl = await control.elementHandle();
  const originalPopup = await popup.elementHandle();
  const originalGlyph = await svg.elementHandle();

  await page.locator('#preset-icon-namespace').evaluate((node: HTMLInputElement) => {
    node.value = 'moved';
    const event = new Event('input', { bubbles: true });
    node.dispatchEvent(event);
  });
  await page.locator('#preset-icon-fixture[data-preset-icon-namespace="moved"]').waitFor();

  const moved = await measureArrow(saved, 'moved');
  const retained = {
    control: await control.evaluate((node, before) => node === before, originalControl),
    popup: await popup.evaluate((node, before) => node === before, originalPopup),
    glyph: await svg.evaluate((node, before) => node === before, originalGlyph),
    focus: await control.evaluate(node => document.activeElement === node),
    expanded: await control.getAttribute('aria-expanded')
  };
  await originalControl.dispose();
  await originalPopup.dispose();
  await originalGlyph.dispose();

  await control.click();
  const open = await measureArrow(saved, 'moved');
  const item = popup.locator(`[class~="${profile.collapse}-item"]`)
    .filter({ hasText: 'Saved colors' });
  await item.locator(`[class~="${profile.picker}-presets-color"]`).first().click();
  const selection = await page.locator('#preset-icon-selection').textContent();

  await control.click();
  const closed = await measureArrow(saved, 'moved');

  return { initial, moved: moved.classes, retained, open, closed, selection };
}
