// The same interactions run against the published React bundle and the built Svelte package.
import type { Page } from '@playwright/test';
import { drainSelectSurface } from '../select-surface-driver.ts';

export const pagerViewport = { width: 1280, height: 720 };
export const pagerLocale = {
  items_per_page: '/ page',
  prev_page: 'Earlier', next_page: 'Later', prev_3: 'Back three', next_3: 'Ahead three'
};
export const pagerRows = Array.from({ length: 42 }, (_, index) => ({
  key: String(index), title: `Item ${index}`, disabled: index === 8
}));
export const pagerTargets = ['0', '1', '2', '3', '4', '5'];

/** Captures only public row content, pager structure, semantic slots and editing state. */
async function readPager(page: Page, step: string) {
  await drainSelectSurface(page);
  return page.locator('.ant-transfer-list-pagination').evaluateAll((pagers, step) => {
    const lists = pagers.map(pager => {
      const editor = pager.querySelector<HTMLInputElement>('.ant-pagination-simple-pager input');
      const content = pager.previousElementSibling;
      const controls = pager.querySelectorAll<HTMLLIElement>(':scope > li');
      const items = Array.from(controls, item => ({
        title: item.title,
        classes: [...item.classList].filter(name =>
          /^ant-pagination-item-\d+$|before-jump|after-jump|custom-icon|^slot-/.test(name)).sort(),
        indent: item.style.textIndent
      }));

      return {
        sibling: content?.matches('.ant-transfer-list-content'),
        rows: Array.from(content?.children ?? [], row => row.textContent?.trim()),
        provider: pager.classList.contains('provider-pager'),
        scope: [...pager.classList].find(name => name.startsWith('scope-')),
        spacing: pager.style.letterSpacing,
        changer: !!pager.querySelector('.ant-pagination-options'),
        draft: editor?.value ?? null,
        focused: !!editor && document.activeElement === editor,
        items
      };
    });
    return { step, lists };
  }, step);
}

/** Exercises the row padding separately from native label and checkbox activation. */
async function selectAcrossPages(page: Page) {
  const source = page.locator('.ant-transfer-section').first();
  const rows = source.locator('.ant-transfer-list-content-item');
  const position = { x: 2, y: 2 };

  await rows.first().click({ position });
  await rows.nth(2).click({ position });
  await source.locator('.ant-pagination-next').click();
  await rows.nth(1).click({ position, modifiers: ['Shift'] });
  await rows.first().locator('.ant-transfer-list-content-item-text').click();
  await rows.nth(1).getByRole('checkbox').press('Space');
  await source.locator('.ant-pagination-prev').click();
  await drainSelectSurface(page);

  return page.locator('#selection').innerText();
}

/** Changes the source count without moving focus, then filters after a jump. */
export async function observeTransferPagination(page: Page) {
  const source = page.locator('.ant-transfer-section').first();
  const editor = source.locator('.ant-pagination-simple-pager input');
  await editor.waitFor();

  const selection = await selectAcrossPages(page);
  const frames = [await readPager(page, 'initial')];
  await editor.fill('abc');
  frames.push(await readPager(page, 'invalid'));
  await editor.fill('3');
  await page.locator('#trim').dispatchEvent('click');
  frames.push(await readPager(page, 'trim'));
  await editor.press('Enter');
  frames.push(await readPager(page, 'commit'));

  await page.locator('#numbers').click();
  frames.push(await readPager(page, 'numbers'));
  await source.locator('.ant-pagination-jump-next').click();
  frames.push(await readPager(page, 'jump'));
  await source.locator('.ant-transfer-list-body-search-wrapper input').fill('Item 1');
  frames.push(await readPager(page, 'filter'));

  await page.locator('#sizes').click();
  await source.getByRole('combobox').click();
  const list = page.getByRole('listbox');
  const larger = list.getByRole('option', { name: '50 / page', exact: true });
  await larger.waitFor();
  const sizes = await list.getByRole('option').allTextContents();
  await larger.click();
  frames.push(await readPager(page, 'controlled-size'));

  return { frames, sizes, selection };
}
