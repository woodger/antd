// Observes an asynchronous rule while a programmatic merge runs between start and completion.
import type { Page } from '@playwright/test';

export const initialMergeValidationValues = {
  name: 'Anna',
  details: { archived: false, weights: [0, 1] }
};

export type FormMergeValidationValues = typeof initialMergeValidationValues;

export interface FormMergeValidationCase {
  id: string;
  patch: Partial<FormMergeValidationValues>;
  mode?: 'validate-only' | 'submit';
  invalid?: true;
}

export type FormMergeValidationOutcome =
  | { kind: 'validated' | 'submitted'; values: FormMergeValidationValues; }
  | {
    kind: 'invalid';
    values: Readonly<Record<string, unknown>>;
    outOfDate: boolean;
    errors: string[];
  };

export const formMergeValidationCases: readonly FormMergeValidationCase[] = [
  { id: 'empty-check', patch: {} },
  { id: 'empty-check-error', patch: {}, invalid: true },
  {
    id: 'equal-peer-check',
    patch: { details: { archived: false, weights: [0, 1] } },
    invalid: true
  },
  { id: 'equal-field-check', patch: { name: 'Anna' } },
  { id: 'equal-field-probe', patch: { name: 'Anna' }, mode: 'validate-only', invalid: true },
  { id: 'empty-submit', patch: {}, mode: 'submit' },
  {
    id: 'equal-peer-submit',
    patch: { details: { archived: false, weights: [0, 1] } },
    mode: 'submit'
  },
  { id: 'changed-peer-check', patch: { details: { archived: false, weights: [0, 2] } } }
];

interface FormMergeValidationFrame {
  calls: number;
  validating: boolean;
  errors: string[];
  values: FormMergeValidationValues;
  outcome: FormMergeValidationOutcome | null;
}

/** Keeps the same rule unresolved across the merge, then releases it and captures the result. */
export async function observeFormMergeValidation(page: Page) {
  const state = page.getByTestId('merge-validation-state');

  /** Reads values and metadata exposed through the model's public methods. */
  async function readFrame(): Promise<FormMergeValidationFrame> {
    return JSON.parse(await state.innerText());
  }

  await page.getByRole('button', { name: 'Start check' }).click();
  await page.waitForFunction(() => {
    const node = document.querySelector('[data-testid="merge-validation-state"]');
    return node?.textContent && JSON.parse(node.textContent).calls === 1;
  });
  const started = await readFrame();

  await page.getByRole('button', { name: 'Merge values' }).click();
  const merged = await readFrame();

  await page.getByRole('button', { name: 'Release check' }).click();
  await page.waitForFunction(() => {
    const node = document.querySelector('[data-testid="merge-validation-state"]');
    return node?.textContent && JSON.parse(node.textContent).outcome !== null;
  });
  const settled = await readFrame();

  return { started, merged, settled };
}
