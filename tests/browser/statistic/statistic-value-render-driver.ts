// Описывает один сценарий для опубликованного React и собранного Svelte.
import type { Page } from '@playwright/test';

export const statisticValueModes = ['origin', 'zero', 'clone', 'double', 'empty', 'null'] as const;
export type StatisticValueMode = (typeof statisticValueModes)[number];
export const statisticValueInputs = ['12345678901234567890.12', '-91.234', '300.678'];
export const statisticValuePrefixes = ['sample-statistic', 'changed-statistic'];
export const statisticValueViewport = { width: 1040, height: 740 };

/** В исходном Svelte между тремя слотами есть по одному пробелу от шаблона. */
export function statisticContentWithNativeSpacing(content: string | null) {
  if (content === null) {
    return null;
  }
  if (!content.startsWith('[') || !content.endsWith(']')) {
    throw new Error(`Unexpected Statistic reference content: ${content}`);
  }

  return `[ ${content.slice(1, -1)} ]`;
}

/** Читает содержимое SSR, исключая только служебные маркеры и атрибуты фреймворка. */
export function readStatisticValueMarkup(body: string) {
  const markup = body.replace(/<!--[\s\S]*?-->/g, '');
  const content = markup.match(/<div\b[^>]*class="[^"]*\brendered-content\b[^"]*"[^>]*>(.*?)<\/div>/s)?.[1];
  const classes = Array.from(markup.matchAll(/\bclass="([^"]*)"/g), match => match[1].split(/\s+/))
    .flat();

  return {
    skeleton: classes.includes(`${statisticValuePrefixes[0]}-skeleton`),
    content: content?.replace(/<[^>]*>/g, '').trim() ?? null,
    origins: classes.filter(name => name === 'authored-value').length,
    copies: classes.filter(name => name === 'authored-copy').length,
    copyInteger: classes.includes('copy-number-content-value-int'),
    copyDecimal: classes.includes('copy-number-content-value-decimal')
  };
}

/** Читает структуру, стили, состояние поля и журнал вызовов за один переход. */
async function frame(page: Page, phase: string) {
  await page.getByRole('button', { name: 'Read render trace' }).dispatchEvent('click');
  return page.evaluate(phase => {
    const owner = document.getElementById('statistic-value-render');
    const prefix = owner?.getAttribute('data-sample-prefix');
    const content = owner?.querySelector('.rendered-content');
    const selector = '.authored-value, .authored-copy, [data-renderer-mark]';
    const outputs = Array.from(content?.querySelectorAll<HTMLElement>(selector) ?? []);
    const editor = owner?.querySelector<HTMLInputElement>('[data-title-editor]');

    return {
      phase,
      prefix,
      content: content?.textContent ?? null,
      outputs: outputs.map(node => ({
        tag: node.localName,
        kind: node.hasAttribute('data-renderer-mark') ? 'mark'
          : node.classList.contains('authored-copy') ? 'copy' : 'origin',
        text: node.textContent,
        outlineOffset: node.style.outlineOffset,
        standardClass: node.classList.contains(`${prefix}-content-value`),
        integer: node.querySelector('.copy-number-content-value-int')?.textContent ?? null,
        decimal: node.querySelector('.copy-number-content-value-decimal')?.textContent ?? null
      })),
      skeleton: Boolean(owner?.querySelector(`.${prefix}-skeleton`)),
      title: editor?.value ?? null,
      focused: Boolean(editor && document.activeElement === editor),
      trace: JSON.parse(owner?.querySelector('output')?.textContent ?? '[]') as unknown[]
    };
  }, phase);
}

/** Проверяет ленивое форматирование и сохранение DOM при смене значения, загрузки и рендера. */
export async function observeStatisticValue(page: Page) {
  const root = page.locator('.runtime-statistic');
  const title = root.locator('[data-title-editor]');
  const value = root.locator('.authored-value').first();
  const update = page.getByRole('button', { name: 'Change metric' });
  const loading = page.getByRole('button', { name: 'Toggle loading' });
  const mode = page.locator('#statistic-value-mode');
  const originals = await Promise.all([root, title, value].map(locator => locator.elementHandle()));

  try {
    const frames = [await frame(page, 'initial')];
    await title.fill('Draft metric');
    await update.dispatchEvent('click');
    frames.push(await frame(page, 'updated'));
    const sameValue = await value.evaluate((node, previous) => node === previous, originals[2]);

    await mode.selectOption('zero');
    frames.push(await frame(page, 'zero'));

    await loading.dispatchEvent('click');
    frames.push(await frame(page, 'loading'));

    await mode.selectOption('clone');
    frames.push(await frame(page, 'choose-while-loading'));

    await update.dispatchEvent('click');
    frames.push(await frame(page, 'update-while-loading'));

    await loading.dispatchEvent('click');
    frames.push(await frame(page, 'clone'));

    await mode.selectOption('double');
    frames.push(await frame(page, 'double'));

    await mode.selectOption('empty');
    frames.push(await frame(page, 'empty'));

    await mode.selectOption('null');
    frames.push(await frame(page, 'null'));

    await mode.selectOption('origin');
    frames.push(await frame(page, 'restored'));

    const sameOwner = await root.evaluate((node, previous) => node === previous, originals[0]);
    const sameTitle = await title.evaluate((node, previous) => node === previous, originals[1]);
    return { frames, sameValue, sameOwner, sameTitle };
  }
  finally {
    for (const original of originals) {
      await original.dispose();
    }
  }
}
