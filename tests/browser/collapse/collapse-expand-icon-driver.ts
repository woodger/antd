// Снимает структуру пользовательской стрелки и публичные события раскрытия.
import type { Page } from '@playwright/test';

export const collapseIconPrefix = 'sample-collapse';
export const collapseIconViewport = { width: 940, height: 640 };
export const collapseIconModes = ['context', 'svg', 'button', 'stop', 'disabled', 'zero', 'array'] as const;
export type CollapseIconMode = (typeof collapseIconModes)[number];

export const collapseIconPlainResults = {
  undefined: undefined,
  null: null,
  false: false,
  zero: 0,
  'empty-text': '',
  true: true,
  'empty-array': [],
  text: 'Plain glyph',
  nested: ['Plain glyph', [0, false]]
} as const;
export const collapseIconTags = ['em', 'svg', 'img', 'button'] as const;

/** Сверяет наличие обёртки и класс фактического корня после SSR. */
export function readCollapseIconMarkup(markup: string) {
  const classes = Array.from(markup.matchAll(/\bclass="([^"]*)"/g), match => match[1].split(/\s+/))
    .flat();
  const marker = markup.match(/<([a-z]+)\b[^>]*\bdata-authored-icon="ssr"[^>]*>/);
  const rootClasses = marker?.[0].match(/\bclass="([^"]*)"/)?.[1].split(/\s+/) ?? [];

  return {
    wrappers: classes.filter(value => value === `${collapseIconPrefix}-expand-icon`).length,
    arrows: classes.filter(value => value === `${collapseIconPrefix}-arrow`).length,
    authoredTag: marker?.[1] ?? null,
    hasOriginalClass: rootClasses.includes('authored-glyph'),
    hasArrowClass: rootClasses.includes(`${collapseIconPrefix}-arrow`),
    hasPlainContent: markup.includes('Plain glyph')
  };
}

/** Читает тег, namespace, классы и состояние панели независимо от DOM переключателя. */
async function frame(page: Page, phase: string) {
  return page.evaluate(phase => {
    const owner = document.getElementById('collapse-expand-icon');
    const prefix = owner?.getAttribute('data-sample-prefix');
    const panel = owner?.querySelector('.collapse-icon-primary');
    const glyph = panel?.querySelector('[data-authored-icon]');
    const wrapper = panel?.querySelector(`.${prefix}-expand-icon`);
    const hidden = owner?.querySelector(`.collapse-icon-hidden .${prefix}-expand-icon`);

    return {
      phase,
      prefix,
      wrapper: Boolean(wrapper),
      hiddenWrapper: Boolean(hidden),
      glyph: glyph ? {
        tag: glyph.localName,
        namespace: glyph.namespaceURI,
        marker: glyph.getAttribute('data-authored-icon'),
        name: glyph.getAttribute('aria-label'),
        styled: glyph.classList.contains('authored-glyph') && glyph.classList.contains(`${prefix}-arrow`),
        text: glyph.textContent,
        viewBox: glyph.getAttribute('viewBox'),
        disabled: glyph instanceof HTMLButtonElement ? glyph.disabled : null
      } : null,
      open: panel?.classList.contains(`${prefix}-item-active`),
      events: JSON.parse(owner?.querySelector('output')?.textContent ?? '[]') as string[]
    };
  }, phase);
}

/** Выполняет одинаковые действия на опубликованном React и собранном Svelte. */
export async function observeCollapseExpandIcon(page: Page) {
  const owner = page.locator('#collapse-expand-icon');
  const panel = owner.locator('.collapse-icon-primary');
  const mode = owner.locator('#collapse-icon-mode');
  const glyph = panel.locator('[data-authored-icon]');
  const title = panel.getByText('Details', { exact: true });
  await glyph.waitFor();
  const frames = [await frame(page, 'inherited')];

  await glyph.click();
  frames.push(await frame(page, 'expanded'));

  await mode.selectOption('svg');
  frames.push(await frame(page, 'svg'));

  await owner.getByRole('button', { name: 'Switch prefix' }).click();
  frames.push(await frame(page, 'prefix'));

  await mode.selectOption('button');
  await glyph.click();
  frames.push(await frame(page, 'authored-click'));

  await mode.selectOption('stop');
  await glyph.click();
  frames.push(await frame(page, 'stopped-click'));

  await mode.selectOption('disabled');
  await title.click();
  frames.push(await frame(page, 'disabled-icon'));

  await mode.selectOption('zero');
  frames.push(await frame(page, 'zero'));

  await mode.selectOption('array');
  frames.push(await frame(page, 'empty-array'));

  return frames;
}
