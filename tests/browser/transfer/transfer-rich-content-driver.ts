// Compares Transfer header content and actions while the public record lists change.
import type { Page } from '@playwright/test';

export interface TransferRichContentProfile {
  id: string;
  direction: 'ltr' | 'rtl';
  oneWay?: boolean;
  localeTitles?: boolean;
  labelFallbacks?: boolean;
}

export const transferRichContentProfiles: readonly TransferRichContentProfile[] = [
  { id: 'local-titles', direction: 'ltr' },
  { id: 'locale-titles-one-way', direction: 'rtl', localeTitles: true, oneWay: true },
  { id: 'label-fallbacks', direction: 'ltr', labelFallbacks: true }
];

export const transferRichContentRecords = [
  { key: 'a', title: 'Alpha' },
  { key: 'b', title: 'Beta' },
  { key: 'c', title: 'Gamma', disabled: true },
  { key: 't', title: 'Target' }
];
export const transferRichContentViewport = { width: 1120, height: 790 };

/** Reads ordered authored elements, text, move availability and the public callback ledger. */
async function readTransferFrame(page: Page, step: string) {
  return page.evaluate(step => {
    /** Matches consecutive whitespace to how ordinary inline text is rendered. */
    function normalize(value: string) {
      return value.replace(/\s+/g, ' ').trim();
    }

    /** Normalizes whitespace introduced by the native and React button text wrappers. */
    function text(node: Element) {
      return normalize(node.textContent ?? '');
    }

    /** Distinguishes rendered elements from stringified arrays or empty values. */
    function content(node: Element | undefined | null) {
      if (!node) {
        return null;
      }

      const marks = Array.from(node.querySelectorAll<HTMLElement>('[data-transfer-content-part]'));
      if (node instanceof HTMLElement && node.hasAttribute('data-transfer-content-part')) {
        marks.unshift(node);
      }

      return { text: text(node), marks: marks.map(mark => [
        mark.dataset.transferContentPart, mark.localName, text(mark)
      ]) };
    }

    /** Compares separate controls and keeps authored text in its position between them. */
    function readActions(parent: Element | undefined | null) {
      const parts: (string | (NonNullable<ReturnType<typeof content>> & {
        tag: string; disabled: boolean | null;
      }))[] = [];
      let pending = '';

      /** Collapses adjacent text nodes without merging the text of neighboring controls. */
      function collectText() {
        const run = normalize(pending);
        if (run) {
          parts.push(run);
        }
        pending = '';
      }

      for (const child of parent?.childNodes ?? []) {
        if (child.nodeType === Node.TEXT_NODE) {
          pending += child.textContent ?? '';
        }
        else if (child instanceof Element) {
          collectText();
          const data = content(child);
          if (data) {
            parts.push({ ...data, tag: child.localName,
              disabled: child instanceof HTMLButtonElement ? child.disabled : null });
          }
        }
      }
      collectText();
      return parts;
    }

    const root = document.querySelector('#transfer-content');
    const sections = Array.from(root?.querySelectorAll('.ant-transfer-section') ?? []);
    const actions = root?.querySelector('.ant-transfer-actions');
    const search = sections[0]?.querySelector<HTMLInputElement>('.ant-transfer-list-search input');
    const output = document.querySelector('#transfer-content-events');

    return {
      step,
      lists: sections.map(section => ({
        title: content(section.querySelector('.ant-transfer-list-header-title')),
        count: content(section.querySelector('.ant-transfer-list-header-selected')),
        rows: Array.from(section.querySelectorAll('.ant-transfer-list-content-item-text'), text)
      })),
      actions: readActions(actions),
      search: search ? {
        value: search.value,
        focused: document.activeElement === search,
        selection: document.activeElement === search ? [search.selectionStart, search.selectionEnd] : null
      } : null,
      events: JSON.parse(output?.textContent ?? '[]') as unknown[]
    };
  }, step);
}

/** Moves an item using the rich label and activates separately authored content. */
export async function observeTransferRichContent(page: Page) {
  const root = page.locator('#transfer-content .ant-transfer');
  const source = root.locator('.ant-transfer-section').first();
  const search = source.locator('.ant-transfer-list-search input');
  const move = root.getByRole('button', { name: /Move matching 0/ });
  await root.waitFor();

  const initial = await readTransferFrame(page, 'initial');
  await source.getByText('Alpha', { exact: true }).click();
  const selected = await readTransferFrame(page, 'selected');

  await search.fill('Al');
  await search.evaluate((input: HTMLInputElement) => input.setSelectionRange(0, 1));
  const original = await search.elementHandle();
  const filtered = await readTransferFrame(page, 'filtered');

  await page.locator('#transfer-content-revise').dispatchEvent('click');
  const revised = await readTransferFrame(page, 'revised');
  const sameEditor = await search.evaluate((node, before) => node === before, original);
  await original?.dispose();

  await move.click();
  const moved = await readTransferFrame(page, 'moved');
  await root.getByRole('button', { name: 'Inspect selection', exact: true }).click();
  const extra = await readTransferFrame(page, 'extra');

  return { sameEditor, frames: [initial, selected, filtered, revised, moved, extra] };
}
