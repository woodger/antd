// Compares picker affordances while preserving the distinct React and Svelte editor shells.
import type { Locator, Page } from '@playwright/test';

export const pickerIconProfiles = [
  { id: 'canonical', root: 'ant', component: 'ant-picker', direction: 'ltr' },
  { id: 'local-rtl', root: 'suite', component: 'work-picker', direction: 'rtl' }
] as const;
export const pickerIconTheme = { token: { motion: false } };
export const pickerIconDate = '2026-10-11';
export const pickerIconEndDate = '2026-10-14';
const kinds = ['date', 'range', 'time', 'time-range', 'multiple'] as const;

type Profile = typeof pickerIconProfiles[number];

/** Measures the class owner separately from the drawing and its authored dimensions. */
function measureIcon(svg: Locator, namespace: string) {
  return svg.evaluate((node, namespace) => {
    const owner = node.parentElement;
    if (!owner) {
      throw new Error('Missing picker icon owner');
    }

    const classes = [...owner.classList].filter(name => name === namespace
      || name.startsWith(`${namespace}-`));
    const { width, height, color, fill, fillRule } = getComputedStyle(node);
    const { verticalAlign } = getComputedStyle(owner);
    const paths = [...node.querySelectorAll('path')].map(path => path.getAttribute('d'));

    return { classes, name: node.getAttribute('data-icon'), viewBox: node.getAttribute('viewBox'),
      paths,
      width: Math.round(Number.parseFloat(width) * 100) / 100,
      height: Math.round(Number.parseFloat(height) * 100) / 100,
      fill, color, fillRule, verticalAlign };
  }, namespace);
}

/** Changes the provider without clicking away from the range draft. */
async function renameIcons(page: Page) {
  await page.locator('#picker-icon-namespace').evaluate((input: HTMLInputElement) => {
    input.value = 'moved';
    const event = new Event('input', { bubbles: true });
    input.dispatchEvent(event);
  });
  await page.locator('[data-picker-icons="moved"]').waitFor({ state: 'attached' });
}

/** Drives stock, authored, and selected-date glyphs through context and input changes. */
export async function observePickerIcons(page: Page, profile: Profile) {
  const suffix = `[class~="${profile.component}-suffix"]`;
  const clear = `[class~="${profile.component}-clear"]`;
  const separator = `[class~="${profile.component}-separator"]`;
  const remove = `[class~="${profile.component}-selection-item-remove"]`;
  const range = page.locator('#picker-icon-range');
  const rangeSuffix = `${suffix} svg`;
  const editor = range.locator('input').last();
  const multiple = page.locator('#picker-icon-multiple');

  /** Captures the glyph classes and effective geometry without relying on CSS matrix formatting. */
  async function frame(namespace: string) {
    const glyphs = [];
    for (const kind of kinds) {
      const root = page.locator(`#picker-icon-${kind}`);
      const trailing = await measureIcon(root.locator(`${suffix} svg`), namespace);
      const clearing = await measureIcon(root.locator(`${clear} svg`), namespace);
      glyphs.push({ kind, suffix: trailing, clear: clearing });
    }
    const delimiters = [];
    for (const kind of ['range', 'time-range']) {
      const root = page.locator(`#picker-icon-${kind}`);
      const glyph = await measureIcon(root.locator(`${separator} svg`), namespace);
      const mirrored = await root.locator(separator).evaluate(node => {
        const { transform } = getComputedStyle(node);
        if (transform === 'none') {
          return false;
        }

        const matrix = new DOMMatrixReadOnly(transform);

        return matrix.a < 0;
      });
      delimiters.push({ kind, glyph, mirrored });
    }
    const tag = await measureIcon(multiple.locator(`${remove} svg`).first(), namespace);
    const authored = page.locator('#picker-icon-authored');
    const authoredSuffix = await authored.locator(`${suffix} svg[data-authored-picker-icon]`)
      .evaluate(svg => ({ width: Number.parseFloat(getComputedStyle(svg).width),
        name: svg.getAttribute('data-icon') }));
    const authoredClear = await authored.locator(`${clear} [data-authored-picker-clear]`).textContent();
    return { glyphs, delimiters, tag, authored: { suffix: authoredSuffix, clear: authoredClear } };
  }

  const initial = await frame('glyph');
  await editor.fill('2026-10-');
  await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 5));
  const before = await editor.evaluateHandle((node, selector) => ({ node,
    svg: document.querySelector(`#picker-icon-range ${selector}`) }), rangeSuffix);

  await renameIcons(page);
  const moved = await frame('moved');
  const retained = await editor.evaluate((node: HTMLInputElement, { before, selector }) => ({
    input: node === before.node,
    svg: document.querySelector(`#picker-icon-range ${selector}`) === before.svg,
    focus: document.activeElement === node, text: node.value,
    selection: [node.selectionStart, node.selectionEnd]
  }), { before, selector: rangeSuffix });
  await before.dispose();

  await page.locator('#picker-default-icons').dispatchEvent('click');
  await page.locator('[data-picker-icons="anticon"]').waitFor({ state: 'attached' });
  const reset = await frame('anticon');

  await multiple.locator(remove).first().click();
  for (const kind of ['date', 'time-range']) {
    const root = page.locator(`#picker-icon-${kind}`);
    await root.locator(`[class~="${profile.component}"]`).hover();
    await root.locator(clear).click();
  }
  const events = await page.locator('#picker-icon-events').textContent();
  return { initial, moved, retained, reset, events, tagsLeft: await multiple.locator(remove).count() };
}
