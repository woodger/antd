// Shares a stateful filter between the React capture and the Svelte package test.
import type { Page } from '@playwright/test';
import type { FormFieldMeta, FormFilterFunc, FormInstance } from '@woodger/antd';

export const filterOrderQueries = ['config', 'all', 'named'] as const;
type FilterOrderQuery = (typeof filterOrderQueries)[number];

/** Updates metadata before a later filter and writes values from a rejected filter. */
export function snapshotFilterOrder(
  form: FormInstance<Record<string, unknown>>,
  query: FilterOrderQuery
) {
  const nestedName = ['user', 'name'] as const;
  const calls: {
    name: FormFieldMeta['name'] | null;
    errors: readonly string[];
    current: unknown;
  }[] = [];

  // The rejected field still has observable side effects on earlier selections.
  const filter: FormFilterFunc = (meta) => {
    const current = form.getFieldValue(nestedName);
    calls.push({ name: meta?.name ?? null, errors: meta?.errors ?? [], current });

    if (meta?.name[0] === 'user') {
      form.setFields([{ name: 'user.name', errors: ['Message from earlier filter'] }]);
    }
    if (meta?.name[0] === 'user.name') {
      form.setFields([
        { name: nestedName, value: 'Changed by filter' },
        { name: 'unbound', value: 'Updated by filter' }
      ]);
      return false;
    }

    return true;
  };

  const selected = readSelected();
  return { calls, selected, current: form.getFieldValue(nestedName) };

  // Use the same callback for all three public filtered overloads.
  function readSelected() {
    if (query === 'all') {
      return form.getFieldsValue(true, filter);
    }
    if (query === 'named') {
      return form.getFieldsValue([nestedName, 'unbound', 'user.name'], filter);
    }
    return form.getFieldsValue({ filter });
  }
}

/** Reads the snapshot after the form and fixture have applied the write. */
export async function observeFilterOrder(page: Page, query: FilterOrderQuery) {
  const output = page.getByRole('status', { name: 'Filter order snapshot', exact: true });
  await page.getByRole('button', { name: `Project with ${query} filter`, exact: true }).click();

  return output.evaluate(async node => {
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    return JSON.parse(node.textContent || '{}') as unknown;
  });
}
