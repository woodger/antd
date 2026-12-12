// Compares editor text and values when an owner changes formatting during a draft.
import type { Page } from '@playwright/test';

export interface InputNumberFormatProfile {
  id: string;
  stringMode?: true;
  initial?: string | number | null;
  defaultValue?: string | number;
  accept?: true;
  keepOnBlur?: true;
  actions: readonly string[];
}

export const inputNumberFormatProfiles: readonly InputNumberFormatProfile[] = [
  { id: 'empty-precision', actions: ['fill:-', 'caret-start', 'precision', 'append:4', 'press:Enter'] },
  { id: 'empty-formatter', initial: null, stringMode: true, accept: true,
    actions: ['fill:.', 'formatter', 'append:5', 'press:Enter'] },
  { id: 'formatter-removal', actions: ['fill:-', 'formatter', 'remove-formatter', 'blur'] },
  { id: 'valid-default', defaultValue: 12.5,
    actions: ['fill:-', 'precision', 'formatter', 'remove-formatter'] },
  { id: 'exact-decimal', initial: '9007199254740993.001', stringMode: true,
    actions: ['fill:-', 'precision', 'formatter'] },
  { id: 'assign-and-format', initial: null, actions: ['fill:-', 'assign'] },
  { id: 'clear-and-format', initial: 6, actions: ['fill:-', 'clear'] },
  { id: 'preserved-on-blur', keepOnBlur: true,
    actions: ['fill:-', 'precision', 'blur', 'append:2', 'press:Enter'] }
];

/** Reads the keyboard draft, committed accessible value, and owner notifications after rendering. */
async function readFrame(page: Page) {
  await page.evaluate(async () => {
    for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
  });

  const editor = page.getByRole('spinbutton', { name: 'Draft number' });
  return editor.evaluate((input: HTMLInputElement) => {
    const focused = input === document.activeElement;
    const journal = document.getElementById('format-events');
    const form = input.form;
    if (!journal || !form) {
      throw new Error('Missing InputNumber formatting fixture');
    }

    const data = new FormData(form);
    return {
      text: input.value,
      committed: input.getAttribute('aria-valuenow'),
      submitted: data.get('number'),
      focused,
      caret: focused ? [input.selectionStart, input.selectionEnd] : null,
      events: JSON.parse(journal.textContent ?? '[]') as (string | number | null)[][]
    };
  });
}

/** Applies settings without moving focus and finishes the draft using real browser input. */
export async function observeInputNumberFormat(page: Page, profile: InputNumberFormatProfile) {
  const input = page.getByRole('spinbutton', { name: 'Draft number' });
  const original = await input.elementHandle();
  const frames = [{ action: 'initial', ...await readFrame(page) }];

  for (const action of profile.actions) {
    const [kind, argument] = action.split(':', 2);
    switch (kind) {
      case 'fill':
        await input.fill(argument);
        break;
      case 'caret-start':
        await input.press('Home');
        break;
      case 'append':
        await input.press('End');
        await page.keyboard.insertText(argument);
        break;
      case 'press':
        await input.press(argument);
        break;
      case 'blur':
        await page.locator('#format-blur').click();
        break;
      default:
        await page.locator('#format-' + action).dispatchEvent('click');
    }
    frames.push({ action, ...await readFrame(page) });
  }

  const sameEditor = await input.evaluate((node, before) => node === before, original);
  return { frames, sameEditor };
}
