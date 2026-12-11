import type { Page } from '@playwright/test';

export const selectionProducerProfiles = ['tree', 'virtual-tree', 'radio', 'empty'] as const;
export type SelectionProducerProfile = typeof selectionProducerProfiles[number];
export interface SelectionProducerRow {
  key: string;
  children?: SelectionProducerRow[];
  disabled?: boolean;
}

export const selectionProducerViewport = { width: 1000, height: 700 };
export const selectionProducerHeader = 'Choose page';
const treeRows: SelectionProducerRow[] = [
  { key: 'parent', children: [{ key: 'leaf-a' }, { key: 'leaf-b' }, { key: 'disabled', disabled: true }] },
  { key: 'hidden', disabled: true },
  { key: 'zero', disabled: true }
];
export const selectionProducerRows: Record<SelectionProducerProfile, SelectionProducerRow[]> = {
  tree: treeRows,
  'virtual-tree': treeRows,
  radio: [{ key: 'a' }, { key: 'b' }, { key: 'disabled', disabled: true }],
  empty: [{ key: 'hidden' }, { key: 'zero' }, { key: 'false' }]
};

/** Observes the produced content and the input's live state rather than its renderer-specific wrapper. */
function selectionProducerFrame(page: Page) {
  return page.locator('#table-selection-render-producer').evaluate(root => {
    /** Reads the renderer's text separately from the built-in input and its label. */
    function content(cell: Element) {
      const input = cell.querySelector('input');
      if (!input) {
        return { text: cell.textContent, input: null };
      }

      const copy = cell.cloneNode(true) as Element;
      copy.querySelector('input')?.closest('label')?.remove();
      return {
        text: copy.textContent,
        input: {
          type: input.type, checked: input.checked, mixed: input.indeterminate, disabled: input.disabled
        }
      };
    }

    const header = root.querySelector('thead .ant-table-selection-column');
    const cells = [...root.querySelectorAll('.ant-table-row [data-selection-producer]')];
    const events = root.querySelector('[data-selection-producer-events]');
    return {
      header: header ? content(header) : null,
      rows: cells.map(cell => ({
        row: cell.closest('[data-row-key]')?.getAttribute('data-row-key') ?? null,
        index: cell.getAttribute('data-selection-producer'),
        ...content(cell)
      })),
      events: JSON.parse(events?.textContent ?? '[]') as unknown[]
    };
  });
}

/** Exercises controls returned by both renderers while the selection owner records every callback. */
export async function observeSelectionProducer(page: Page, profile: SelectionProducerProfile) {
  const root = page.locator('#table-selection-render-producer');
  await root.locator('[data-selection-producer]').first().waitFor({ state: 'visible' });
  const frames = [await selectionProducerFrame(page)];
  if (profile === 'tree' || profile === 'virtual-tree') {
    await root.getByLabel('Choose leaf-a', { exact: true }).press('Space');
    frames.push(await selectionProducerFrame(page));

    await root.getByLabel(selectionProducerHeader, { exact: true }).click();
    frames.push(await selectionProducerFrame(page));
  }
  else if (profile === 'radio') {
    for (const key of ['a', 'b']) {
      await root.getByLabel('Choose ' + key, { exact: true }).press('Space');
      frames.push(await selectionProducerFrame(page));
    }
  }
  return frames;
}
