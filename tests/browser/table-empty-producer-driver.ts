import type { Page } from '@playwright/test';

export interface TableEmptyProducerProfile {
  dataset?: 'empty' | 'rows';
  content?: 'rich' | 'zero' | 'blank' | 'provider';
  pending?: boolean;
  filtered?: boolean;
}

export const tableEmptyProducerRows = [{ key: 'present', name: 'Present' }];
export const tableEmptyProducerViewport = { width: 800, height: 650 };

export const tableEmptyProducerProfiles = [
  { id: 'rich', profile: {} },
  { id: 'zero', profile: { dataset: 'empty', content: 'zero' } },
  { id: 'undefined-result', profile: { content: 'blank' } },
  { id: 'provider', profile: { content: 'provider' } },
  { id: 'rows', profile: { dataset: 'rows' } },
  { id: 'filtered', profile: { dataset: 'rows', filtered: true } },
  { id: 'loading-unknown', profile: { pending: true } },
  { id: 'loading-empty', profile: { dataset: 'empty', pending: true } }
] satisfies { id: string; profile: TableEmptyProducerProfile; }[];

/** Observes the actual placeholder and surviving records without comparing framework markers. */
export function tableEmptyProducerFrame(page: Page) {
  return page.locator('#table-empty-producer').evaluate(root => {
    const cell = root.querySelector('.ant-table-placeholder td');
    return {
      rows: Array.from(root.querySelectorAll('tr[data-row-key]'), row => row.getAttribute('data-row-key')),
      text: cell?.textContent?.trim() ?? null,
      draft: cell?.querySelector('input')?.value ?? null
    };
  });
}

/** Exercises loading, editor preservation, filtered emptiness and the shared renderer fallback. */
export async function observeTableEmptyProducer(page: Page) {
  const root = page.locator('#table-empty-producer');
  await root.locator('table').waitFor();
  const frames = [await tableEmptyProducerFrame(page)];

  await root.getByRole('button', { name: 'Finish loading' }).click();
  await root.getByRole('textbox', { name: 'Empty draft' }).fill('Retained draft');
  frames.push(await tableEmptyProducerFrame(page));

  await root.getByRole('button', { name: 'Rename empty result' }).dispatchEvent('click');
  frames.push(await tableEmptyProducerFrame(page));

  for (const name of ['Show records', 'Exclude records', 'Show zero', 'Leave blank', 'Use shared empty']) {
    await root.getByRole('button', { name, exact: true }).click();
    frames.push(await tableEmptyProducerFrame(page));
  }

  return frames;
}
