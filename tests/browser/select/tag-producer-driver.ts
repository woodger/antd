// Compares the public tag arguments, displayed content, and removal events.
import type { Page } from '@playwright/test';

export const tagProducerFamilies = ['select', 'cascader', 'tree-select'] as const;
export type TagProducerFamily = typeof tagProducerFamilies[number];
export const tagProducerProfiles = ['fixed', 'rich', 'blank', 'disabled'] as const;
export type TagProducerProfile = typeof tagProducerProfiles[number];
export const tagProducerViewport = { width: 980, height: 680 };
export const tagProducerOptions = [
  { value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }, { value: 'c', label: 'Gamma' }
];

interface TagArguments {
  label: unknown;
  value?: string | number;
  index?: number;
  disabled?: boolean;
  closable: boolean;
  isMaxTag: boolean;
  onClose?: unknown;
}

/** Projects scalar labels exactly and records the kind of authored markup. */
export function tagProducerMetadata(info: TagArguments) {
  const label = info.label;
  const markup = typeof label === 'function' || typeof label === 'object' && label !== null;
  return {
    keys: Object.keys(info),
    role: info.isMaxTag ? 'summary' : 'item',
    label: markup ? null : label ?? null,
    labelKind: markup ? 'markup' : label === null ? 'null' : typeof label,
    value: info.value ?? null,
    index: info.index ?? null,
    disabled: info.disabled ?? null,
    closable: info.closable,
    onClose: typeof info.onClose === 'function'
  };
}

/** Reads observable tag bodies and the last callback arguments for each role. */
async function readTags(page: Page) {
  await page.getByRole('button', { name: 'Read tag arguments', exact: true }).dispatchEvent('click');
  const raw = await page.locator('#tag-producer-arguments').textContent();
  const reported = JSON.parse(raw ?? '[]') as ReturnType<typeof tagProducerMetadata>[];
  const events = await page.locator('#tag-producer-events').textContent();
  const actual = await page.locator('.tag-producer-control').evaluate(root => {
    const input = root.querySelector('[role=combobox]');
    const markers = root.querySelectorAll('[data-produced-tag]');
    return {
      tags: Array.from(markers, marker => ({
        role: marker.getAttribute('data-produced-tag'),
        text: marker.parentElement?.textContent?.trim(),
        rich: Boolean(marker.parentElement?.querySelector('[data-rich-tag-label]')),
        disabled: marker.matches('button:disabled')
      })),
      expanded: input?.getAttribute('aria-expanded'),
      focused: Boolean(input && input.ownerDocument.activeElement === input),
      defaultTags: root.querySelectorAll('.ant-select-selection-item').length
    };
  });
  return {
    ...actual, item: reported.findLast(info => info.role === 'item') ?? null,
    summary: reported.findLast(info => info.role === 'summary') ?? null, events
  };
}

/** Exercises a custom tag's close action through native pointer events. */
export async function observeTagProducer(page: Page, profile: TagProducerProfile) {
  const input = page.getByRole('combobox', { name: 'Tag producer', exact: true });
  await input.focus();
  const before = await readTags(page);
  if (profile !== 'fixed') {
    return { before, after: null };
  }

  await page.getByRole('button', { name: 'Remove selected tag', exact: true }).click();
  await page.waitForFunction(() => document.getElementById('tag-producer-events')?.textContent !== '[]');

  return { before, after: await readTags(page) };
}
