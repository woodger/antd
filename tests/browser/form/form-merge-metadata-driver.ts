// Shares the public Form writes and reads the resulting values and validation state.
import type { Page } from '@playwright/test';

export const mergeFields = [
  { label: 'Profile', name: 'profile' },
  { label: 'Profile name', name: ['profile', 'name'] },
  { label: 'Preferences', name: ['profile', 'preferences'] },
  { label: 'Rows', name: 'rows' },
  { label: 'First row values', name: ['rows', 0, 'values'] },
  { label: 'Title', name: 'title' }
] as const;

export const mergeInitialValues = {
  profile: { name: 'Ada', preferences: { language: 'en' } },
  rows: [{ values: [0, 1] }],
  title: 'Draft'
};

export const formMergeCases = [
  { id: 'unrelated', action: 'Update title', patch: { title: 'Published' } },
  { id: 'nested', action: 'Update nested name', patch: { profile: { name: 'Bea' } } },
  { id: 'array', action: 'Replace rows', patch: { rows: [{ values: [0, 2] }] } },
  { id: 'empty', action: 'Apply empty merge', patch: {} }
] as const;

type FormMergeCase = (typeof formMergeCases)[number];

/** Reads the settled metadata around one write to a fresh registered form. */
export async function observeFormMerge(page: Page, sample: FormMergeCase) {
  const output = page.getByRole('status', { name: 'Merge snapshot', exact: true });
  await page.getByRole('button', { name: 'Seed merge messages', exact: true }).click();
  const seeded = await readSnapshot();
  await page.getByRole('button', { name: sample.action, exact: true }).click();
  const merged = await readSnapshot();

  return { seeded, merged };

  /** Waits for one frame so the private store and public output reflect the completed write. */
  async function readSnapshot() {
    return output.evaluate(async element => {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      return JSON.parse(element.textContent || '{}') as unknown;
    });
  }
}
