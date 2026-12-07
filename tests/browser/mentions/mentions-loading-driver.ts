// Observes the clear affordance and the busy suggestion across both editor implementations.
import type { Locator, Page } from '@playwright/test';

export const mentionsLoadingProfiles = [
  { id: 'canonical', root: 'ant', component: 'ant-mentions', direction: 'ltr' },
  { id: 'local-rtl', root: 'suite', component: 'work-mentions', direction: 'rtl' }
] as const;
export const mentionsLoadingTheme = { token: { motion: false } };
export const mentionsLoadingOptions = [
  { value: 'alice', label: 'Alice' }, { value: 'bob', label: 'Bob' }
];
export const mentionsLoadingDraft = 'Draft';

type Profile = typeof mentionsLoadingProfiles[number];

/** Separates the native clear control's color from its stock SVG artwork. */
function measureClear(svg: Locator, namespace: string) {
  return svg.evaluate((node, prefix) => {
    const owner = node.parentElement;
    if (!owner) {
      throw new Error('Missing Mentions clear glyph owner');
    }

    const { width, height, fill, fillRule } = getComputedStyle(node);
    const artwork = {
      classes: [...owner.classList].filter(name => name === prefix || name.startsWith(prefix + '-')),
      icon: node.getAttribute('data-icon'),
      viewBox: node.getAttribute('viewBox'),
      paths: [...node.querySelectorAll('path')].map(path => path.getAttribute('d')),
      width: Math.round(Number.parseFloat(width) * 10) / 10,
      height: Math.round(Number.parseFloat(height) * 10) / 10,
      fillRule
    };

    return { artwork, fill };
  }, namespace);
}

/** Reads the visible loading indicator and the root classes that set its size. */
function measureSpinner(row: Locator, spin: string) {
  return row.evaluate((node, prefix) => {
    const root = node.querySelector(`[class~="${prefix}"]`);
    const indicator = node.querySelector(`[class~="${prefix}-dot-holder"]`)
      ?? node.querySelector('svg');
    if (!indicator) {
      throw new Error('Missing Mentions loading indicator');
    }

    const { width, height, color } = getComputedStyle(indicator);
    return {
      classes: [prefix, prefix + '-spinning', prefix + '-sm']
        .filter(name => root?.classList.contains(name)),
      dots: node.querySelectorAll(`[class~="${prefix}-dot-item"]`).length,
      width: Number.parseFloat(width),
      height: Number.parseFloat(height),
      color
    };
  }, spin);
}

/** Exercises live icon and Spin settings without interrupting caret-owned suggestions. */
export async function observeMentionsLoading(page: Page, profile: Profile) {
  const { component } = profile;
  const spin = `${profile.root}-spin`;
  const clear = `[class~="${component}-clear-icon"]`;
  const glyphSelector = `#mentions-loading-stock ${clear} svg`;
  const popupSelector = `[class~="${component}-dropdown"]:visible`;
  const menuSelector = `[class~="${component}-dropdown-menu"]`;
  const stock = page.locator('#mentions-loading-stock');
  const editor = stock.locator('textarea');
  const popup = page.locator(popupSelector);
  const menu = popup.locator(menuSelector);
  const row = menu.locator(`[class~="${component}-dropdown-menu-item-disabled"]`);
  const clearGlyph = page.locator(glyphSelector);

  await editor.press('End');
  await editor.press('Space');
  await editor.press('@');
  await editor.press('a');
  await row.waitFor({ state: 'visible' });

  const initialClear = await measureClear(clearGlyph, 'glyph');
  const spinner = await measureSpinner(row, spin);
  const busy = await menu.getAttribute('aria-busy');
  const disabled = await row.getAttribute('aria-disabled');
  const decorative = await row.evaluate((node, prefix) =>
    node.querySelector(`[class~="${prefix}"]`)?.getAttribute('aria-hidden') ?? null, spin);
  const authoredClear = await page.locator(
    `#mentions-loading-authored ${clear} [data-authored-mentions-clear]`
  ).textContent();
  const originalRow = await row.elementHandle();
  const originalGlyph = await clearGlyph.elementHandle();
  const originalEditor = await editor.elementHandle();

  await page.locator('#mentions-loading-namespace').evaluate((input: HTMLInputElement) => {
    input.value = 'moved';
    const event = new Event('input', { bubbles: true });
    input.dispatchEvent(event);
  });
  await page.locator('#mentions-loading-fixture[data-mentions-icons="moved"]').waitFor();

  const renamed = await measureClear(clearGlyph, 'moved');
  const retained = {
    row: await row.evaluate((node, previous) => node === previous, originalRow),
    glyph: await clearGlyph.evaluate((node, previous) => node === previous, originalGlyph),
    editor: await editor.evaluate((node, previous) => node === previous, originalEditor),
    focus: await editor.evaluate(node => document.activeElement === node),
    selection: await editor.evaluate((node: HTMLTextAreaElement) =>
      [node.selectionStart, node.selectionEnd])
  };
  await originalRow.dispose();
  await originalGlyph.dispose();
  await originalEditor.dispose();

  await page.locator('#mentions-loading-indicator').dispatchEvent('click');
  await page.locator('#mentions-loading-fixture[data-mentions-indicator="authored"]').waitFor();
  const authoredIndicator = await row.evaluate(node =>
    node.querySelector('[data-authored-mentions-indicator]')?.textContent ?? null);

  await editor.press('Enter');
  const whileLoading = await editor.inputValue();

  await page.locator('#mentions-loading-done').dispatchEvent('click');
  await menu.getByText('Alice', { exact: true }).waitFor();
  await editor.press('Enter');
  const selected = await editor.inputValue();

  await stock.locator(clear).click();
  const cleared = await editor.inputValue();
  const focusedAfterClear = await editor.evaluate(node => document.activeElement === node);
  const events = await page.locator('#mentions-loading-events').textContent();

  return {
    parity: {
      clear: initialClear.artwork, renamed: renamed.artwork.classes, authoredClear, spinner,
      retained, authoredIndicator, whileLoading, selected, cleared, focusedAfterClear, events
    },
    native: { clearFill: initialClear.fill, busy, disabled, decorative }
  };
}
