import type { Page } from '@playwright/test';

type Picker = 'date' | 'week' | 'quarter' | 'month' | 'year';
type Editor = 'single' | 'start' | 'end';
type Edit = 'matching' | 'malformed' | 'matching-then-malformed';

export interface PickerTypedDraftProfile {
  id: string;
  picker: Picker;
  editor: Editor;
  edit: Edit;
  confirm?: boolean;
  dismiss?: 'enter' | 'outside';
}

const primaryPickers = ['date', 'week', 'quarter'] as const;
const primaryEditors = ['single', 'start'] as const;
const edits = ['matching', 'malformed', 'matching-then-malformed'] as const;

export const pickerTypedDraftProfiles: readonly PickerTypedDraftProfile[] = [
  ...primaryPickers.flatMap(picker => primaryEditors.flatMap(editor => edits.map(edit => ({
    id: `${picker}-${editor}-${edit}`, picker, editor, edit
  })))),
  { id: 'date-end-matching', picker: 'date', editor: 'end', edit: 'matching' },
  { id: 'month-single-matching', picker: 'month', editor: 'single', edit: 'matching' },
  { id: 'year-end-matching', picker: 'year', editor: 'end', edit: 'matching' },
  {
    id: 'date-single-confirm', picker: 'date', editor: 'single', edit: 'matching', confirm: true
  },
  {
    id: 'quarter-end-confirm', picker: 'quarter', editor: 'end', edit: 'matching', confirm: true
  },
  {
    id: 'date-single-outside', picker: 'date', editor: 'single', edit: 'matching', dismiss: 'outside'
  },
  {
    id: 'date-start-outside', picker: 'date', editor: 'start', edit: 'matching', dismiss: 'outside'
  },
  {
    id: 'date-single-enter', picker: 'date', editor: 'single', edit: 'matching', dismiss: 'enter'
  },
  {
    id: 'week-single-enter', picker: 'week', editor: 'single', edit: 'matching', dismiss: 'enter'
  }
];

/** Observes the active editor, validation, and public events after layout and deferred close. */
async function frame(page: Page) {
  await page.evaluate(async () => {
    for (let index = 0; index < 5; index++) {
      await new Promise(requestAnimationFrame);
    }
  });

  return page.evaluate(() => {
    const inputs = [...document.querySelectorAll<HTMLInputElement>('#typed-draft-host input')];
    const popup = document.querySelector(
      '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden):not([hidden]):not([inert])'
    );
    const confirmation = popup?.querySelector<HTMLButtonElement>('.ant-picker-ok button');
    const output = document.getElementById('typed-draft-events');
    return {
      fields: inputs.map(input => input.value),
      invalid: inputs.map(input => input.getAttribute('aria-invalid') === 'true'),
      focused: document.activeElement?.id ?? '',
      open: Boolean(popup?.getClientRects().length),
      confirmDisabled: confirmation?.disabled ?? null,
      events: JSON.parse(output?.textContent ?? '[]') as unknown[][]
    };
  });
}

/** Types the same visible date or malformed text before dismissing without a selection. */
export async function observePickerTypedDraft(page: Page, profile: PickerTypedDraftProfile) {
  const index = profile.editor === 'end' ? 1 : 0;
  const editor = page.locator('#typed-draft-host input').nth(index);
  const initial = await editor.inputValue();
  const original = await editor.elementHandle();
  const texts = profile.edit === 'matching-then-malformed' ? [initial, 'not-a-date']
    : [profile.edit === 'matching' ? initial : 'not-a-date'];
  const frames = [];

  await editor.click();
  for (const text of texts) {
    await editor.press('Control+A');
    await page.keyboard.type(text);
    frames.push(await frame(page));
  }
  if (profile.dismiss === 'outside') {
    await page.getByRole('button', { name: 'Outside picker', exact: true }).click();
  }
  else {
    await editor.press(profile.dismiss === 'enter' ? 'Enter' : 'Escape');
  }
  frames.push(await frame(page));
  const sameEditor = await editor.evaluate((node, previous) => node === previous, original);

  return { initial, frames, sameEditor };
}
