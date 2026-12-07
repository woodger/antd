// Reads search callback order, row content, and selection from either Cascader build.
import type { Page } from '@playwright/test';

export const searchProducerModes = ['numeric', 'blank', 'composed'] as const;
export type SearchProducerMode = typeof searchProducerModes[number];
export const searchProducerFields = { label: 'name', value: 'code', children: 'branches' } as const;
export const searchProducerPrefix = 'destination';
export const searchProducerViewport = { width: 920, height: 620 };

export type SearchPlace = {
  code: string | number;
  name: string;
  branches?: SearchPlace[];
};

/** Uses a branch with more matches than the configured limit. */
export function searchProducerOptions(): SearchPlace[] {
  return [{ code: 0, name: 'Region', branches: [
    { code: 'a', name: 'Alpha' }, { code: 'b', name: 'Beta' }, { code: 'c', name: 'Gamma' }
  ] }];
}

/** Confirms the displayed result, captures callback order, and selects the result by keyboard. */
export async function observeSearchProducer(page: Page) {
  const input = page.getByRole('combobox', { name: 'Search producer' });
  const original = await input.elementHandle();
  const row = page.locator(`.${searchProducerPrefix}-menu-item:visible`);

  try {
    await row.waitFor();
    await input.focus();
    const option = await row.evaluate((node, prefix) => {
      const target = node.matches('[role=menuitemcheckbox]') ? node : node.querySelector('button');
      const content = node.querySelector(`.${prefix}-menu-item-content`);
      return {
        key: node.getAttribute('data-path-key'), text: content?.textContent?.trim(),
        title: target?.getAttribute('title'), glyph: content?.querySelector('[data-search-result]')?.textContent
          ?? null
      };
    }, searchProducerPrefix);

    await page.getByRole('button', { name: 'Read search callbacks' }).dispatchEvent('click');
    const log = await page.locator('#search-traversal').textContent();
    const trace = JSON.parse(log ?? '[]') as unknown[][];
    const callbacks = [];
    let sortSeen = false;
    let sortAfterMatches = true;
    for (const entry of trace) {
      if (entry[0] === 'sort') {
        sortSeen = true;
      }
      else {
        callbacks.push(entry);
        if (sortSeen) {
          sortAfterMatches = false;
        }
      }
    }

    await input.press('ArrowDown');
    await input.press('Enter');
    await page.waitForFunction(() => document.querySelector('#search-selection')?.textContent !== '[]');
    const selected = await page.locator('#search-selection').textContent();
    const editor = await input.evaluate((node, before) => ({
      same: node === before, focused: node === document.activeElement
    }), original);

    return { option, callbacks, sortSeen, sortAfterMatches, selected, editor };
  }
  finally {
    await original.dispose();
  }
}
