// Измеряет панель, выбранные подписи и события поверх публичного DOM.
import { expect, type Page } from '@playwright/test';
import type { ComputedTitleProfile } from './tree-computed-titles-data';

const revision = '#computed-titles-revision';
const events = '#computed-titles-events';
const dialogNode = '[data-ant-tree-content], .ant-tree-node-content-wrapper, .ant-select-tree-node-content-wrapper';

/** Читает строки отдельно от состояния выбора и авторской разметки символа. */
function readTree(page: Page) {
  return page.locator('[data-computed-tree]').evaluate(node => {
    const rows = [...node.querySelectorAll('[data-computed-node]')].map(row => ({
      key: row.getAttribute('data-computed-node'),
      title: row.querySelector('.ant-tree-title')?.textContent?.trim(),
      glyph: row.querySelector('[data-computed-glyph]')?.getAttribute('data-computed-glyph') ?? null
    }));
    return { rows, events: JSON.parse(document.querySelector('#computed-titles-events')?.textContent ?? '[]') };
  });
}

/** Читает одиночный или множественный выбор и доступную панель. */
function readChoice(page: Page, single: boolean) {
  return page.locator('[data-computed-selection]').evaluate((node, single) => {
    const input = node.querySelector<HTMLInputElement>('input[role="combobox"]');
    const open = input?.getAttribute('aria-expanded') === 'true';
    const content = node.querySelector('.ant-select-content');
    const summary = content?.querySelector('[data-computed-summary]')?.getAttribute('data-computed-summary');
    const tags = [...content?.querySelectorAll('.ant-select-selection-item-content') ?? []]
      .filter(item => !item.querySelector('[data-computed-summary]'))
      .map(item => item.textContent?.trim());
    const singleLabel = input?.value || content?.textContent?.trim() || '';
    const panel = open ? [...document.querySelectorAll('.ant-select-dropdown [data-computed-node]')].map(row => ({
      key: row.getAttribute('data-computed-node'),
      title: row.querySelector('.ant-select-tree-title, .ant-tree-title')?.textContent?.trim(),
      glyph: row.querySelector('[data-computed-glyph]')?.getAttribute('data-computed-glyph') ?? null
    })) : [];
    return {
      selected: single ? open ? [] : [singleLabel] : tags,
      glyph: content?.querySelector('[data-computed-glyph]')?.getAttribute('data-computed-glyph') ?? null,
      summary: summary ? JSON.parse(summary) : null,
      panel,
      events: JSON.parse(document.querySelector('#computed-titles-events')?.textContent ?? '[]')
    };
  }, single);
}

/** Обновляет записи из владельца без перевода фокуса. */
async function revise(page: Page) {
  await page.locator('#computed-titles-revise').dispatchEvent('click');
  await expect(page.locator(revision)).toHaveText('2');
}

/** Проверяет исходную запись, обновление заголовка и выбор того же узла. */
export async function observeComputedTree(page: Page) {
  const tree = page.locator('[data-computed-tree]');
  const row = tree.locator('[data-computed-node="rich"]');
  await expect(tree.locator('[data-computed-node="own"] .ant-tree-title')).toHaveText('Own own');
  const original = await row.elementHandle();
  const initial = await readTree(page);
  await revise(page);
  await expect(row.locator('[data-computed-glyph="2"]')).toBeVisible();
  const revised = await readTree(page);
  const sameRow = await row.evaluate((element, before) => element === before, original);
  await original.dispose();
  await row.locator(dialogNode).click();
  await expect(page.locator(events)).toHaveText('[["tree",["rich"],"rich","rich"]]');
  const selected = await readTree(page);

  return { initial, revised, selected, sameRow };
}

/** Сверяет открытие, выбор, скрытые подписи и обновление после замены данных. */
export async function observeComputedSelection(page: Page, profile: Exclude<ComputedTitleProfile, 'tree'>) {
  const single = profile === 'single';
  const selection = page.locator('[data-computed-selection]');
  const content = selection.locator('.ant-select-content');
  const input = page.getByRole('combobox', { name: 'Computed selection', exact: true });
  const popup = page.locator('.ant-select-dropdown');

  /** Выбирает строку с известным исходным ключом независимо от её видимого текста. */
  async function choose(key: string) {
    await popup.locator(`[data-computed-node="${key}"]`).locator(dialogNode).click();
    await expect(page.locator(events)).toContainText(JSON.stringify(['select', key, key]));
  }

  await expect(input).toBeVisible();
  if (!single) {
    await expect(selection.locator('[data-computed-summary]')).toHaveText('Summary');
  }
  const initial = await readChoice(page, single);
  const original = await input.elementHandle();
  await input.click();
  await expect(popup.locator('[data-computed-node="absent"]')).toBeVisible();
  const opened = await readChoice(page, single);

  if (single) {
    await choose('rich');
    await expect(input).toHaveAttribute('aria-expanded', 'false');
  }
  else {
    await choose('false');
    await choose('absent');
  }
  const changed = await readChoice(page, single);

  if (!single) {
    await page.locator('#computed-titles-expand-tags').dispatchEvent('click');
    await expect(selection.locator('[data-computed-summary]')).toHaveCount(0);
  }
  await expect(content.locator('[data-computed-glyph="1"]')).toBeVisible();
  const expanded = await readChoice(page, single);
  await revise(page);
  await expect(content.locator('[data-computed-glyph="2"]')).toBeVisible();
  const revised = await readChoice(page, single);
  const sameEditor = await input.evaluate((node, before) => node === before, original);
  await original.dispose();
  await expect(input).toBeFocused();

  return { initial, opened, changed, expanded, revised, sameEditor };
}
