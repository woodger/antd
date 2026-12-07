import type { Page } from '@playwright/test';

export const expansionProducerProfiles = ['retained', 'virtual', 'tree'] as const;
export type ExpansionProducerProfile = typeof expansionProducerProfiles[number];
export interface ExpansionProducerRow {
  key: string;
  children?: ExpansionProducerRow[];
}
export const expansionProducerRows: ExpansionProducerRow[] = [
  { key: 'a' }, { key: 'b' }, { key: 'c' }, { key: 'blocked' }
];
export const expansionProducerTree: ExpansionProducerRow[] = [
  { key: 'branch', children: [{ key: 'leaf' }] }, { key: 'peer' }
];
export const expansionProducerPrefix = 'audit-expand';
export const expansionProducerViewport = { width: 1000, height: 850 };

/** Reads authored toggle content, detail lifetime, and the observed expansion events. */
function expansionProducerFrame(page: Page) {
  return page.locator('#table-expansion-render-producer').evaluate((root, prefix) => ({
    rows: [...root.querySelectorAll(`.${prefix}-row[data-row-key]`)].map(row => {
      const button = row.querySelector('button');
      return {
        key: row.getAttribute('data-row-key'),
        label: row.querySelector('[data-produced-expand]')?.textContent ?? null,
        expanded: button?.getAttribute('aria-expanded') ?? null,
        authored: Boolean(button?.hasAttribute('data-authored-expand'))
      };
    }),
    details: [...root.querySelectorAll(`.${prefix}-expanded-row`)].map(row => ({
      key: [...row.classList].find(name => name.startsWith('producer-detail-')) ?? null,
      visible: getComputedStyle(row).display !== 'none',
      text: row.textContent,
      draft: row.querySelector('input')?.value ?? null
    })),
    events: JSON.parse(root.querySelector('[data-expansion-producer-events]')?.textContent ?? '[]') as unknown[]
  }), expansionProducerPrefix);
}

/** Toggles rows through the supplied original control and a custom handler. */
export async function observeExpansionProducer(page: Page, profile: ExpansionProducerProfile) {
  const root = page.locator('#table-expansion-render-producer');
  const toggle = (key: string) => root.locator(`[data-row-key="${key}"] button`);
  const first = profile === 'tree' ? 'branch' : 'a';
  await toggle(first).waitFor({ state: 'visible' });
  const frames = [await expansionProducerFrame(page)];

  await toggle(first).press('Space');
  frames.push(await expansionProducerFrame(page));
  if (profile !== 'tree') {
    await root.getByRole('textbox', { name: 'Detail draft', exact: true }).fill('Edited draft');
    await toggle(first).click();
    frames.push(await expansionProducerFrame(page));
  }

  await root.getByRole('button', { name: 'Use local renderer', exact: true }).click();
  frames.push(await expansionProducerFrame(page));
  await toggle(first).press('Enter');
  frames.push(await expansionProducerFrame(page));
  if (profile !== 'tree') {
    await toggle('b').press('Space');
    frames.push(await expansionProducerFrame(page));
    await toggle('c').click();
    frames.push(await expansionProducerFrame(page));
  }
  return frames;
}
