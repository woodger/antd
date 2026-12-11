import type { Locator, Page } from '@playwright/test';

export const selectPasteComponents = ['select', 'cascader', 'tree-select'] as const;

type PasteComponent = (typeof selectPasteComponents)[number] | 'auto-complete';

type PasteInsertion = {
  id: string;
  component: PasteComponent;
  before: string;
  range: [number, number];
  clipboard: string;
  textarea?: boolean;
  maxlength?: number;
  afterCanceledPaste?: string;
  programmaticValue?: string;
};

const insertionComponents: readonly PasteComponent[] = [...selectPasteComponents, 'auto-complete'];
export const selectPasteInsertions: readonly PasteInsertion[] = [
  ...insertionComponents.flatMap((component): PasteInsertion[] => [
    {
      id: component + '-repeated', component, before: 'alpha beta | placeholder tail',
      range: [13, 24], clipboard: 'alpha\r\nbeta\n'
    },
    {
      id: component + '-literal', component, before: 'pre [] post',
      range: [4, 6], clipboard: '$&\nbeta'
    }
  ]),
  {
    id: 'textarea-repeated', component: 'auto-complete', textarea: true,
    before: 'alpha beta | placeholder tail', range: [13, 24], clipboard: 'alpha\r\nbeta\n'
  },
  {
    id: 'truncated-input', component: 'select', maxlength: 3,
    before: '', range: [0, 0], clipboard: 'a\nbcd'
  },
  {
    id: 'beforeinput-canceled', component: 'select', afterCanceledPaste: 'alpha beta',
    before: 'alpha beta | ', range: [13, 13], clipboard: 'alpha\nbeta'
  },
  {
    id: 'newline-only', component: 'select',
    before: 'left | right', range: [6, 6], clipboard: '\n\n'
  },
  {
    id: 'authored-input-event', component: 'select', before: 'alpha beta | placeholder tail',
    range: [13, 24], clipboard: 'alpha\r\nbeta\n', programmaticValue: 'alpha beta | alpha beta tail'
  }
];

/** Reads the settled editor value and the public input callbacks. */
async function readPasteState(page: Page, editor: Locator) {
  await page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  return editor.evaluate((node: HTMLInputElement | HTMLTextAreaElement) => {
    const log = document.getElementById('select-paste-events');
    return {
      value: node.value,
      focused: document.activeElement === node,
      events: JSON.parse(log?.textContent ?? 'null') as string[][]
    };
  });
}

/** Issues a trusted paste using the clipboard attached to the test origin. */
async function pasteText(page: Page, text: string) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: new URL(page.url()).origin
  });
  await page.evaluate(clipboard => navigator.clipboard.writeText(clipboard), text);
  await page.keyboard.press('Control+V');
}

/** Replays an authored value write with no caret or data on its input notification. */
async function pasteProgrammatically(editor: Locator, clipboard: string, value: string) {
  await editor.evaluate((input: HTMLInputElement, { clipboard, value }) => {
    const transfer = new DataTransfer();
    transfer.setData('text', clipboard);
    const paste = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: transfer });
    if (!input.dispatchEvent(paste)) {
      return;
    }

    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (!setter) throw new Error('The input value setter is unavailable');
    setter.call(input, value);
    const edit = new Event('input', { bubbles: true });
    input.dispatchEvent(edit);
  }, { clipboard, value });
}

/** Observes a trusted paste and the next edit after cancellation. */
export async function observeSelectPaste(page: Page, cancel: boolean) {
  const editor = page.getByRole('combobox', { name: 'Clipboard query', exact: true });
  await editor.focus();
  await pasteText(page, 'alpha\r\nbeta\n');
  const firstEvent = cancel ? 'paste' : 'search';
  await page.waitForFunction(name => document.getElementById('select-paste-events')
    ?.textContent?.includes(`"${name}"`), firstEvent);
  const pasted = await readPasteState(page, editor);

  if (!cancel) {
    return { pasted, after: null };
  }

  await page.keyboard.insertText('alpha beta');
  const after = await readPasteState(page, editor);
  return { pasted, after };
}

/** Observes replacement of the selected range through native or authored input events. */
export async function observeSelectPasteInsertion(page: Page, profile: PasteInsertion) {
  const editor = page.getByRole('combobox', { name: 'Clipboard query', exact: true });
  await editor.focus();
  if (profile.before) await page.keyboard.insertText(profile.before);
  const initial = await readPasteState(page, editor);
  if (initial.value !== profile.before) {
    throw new Error('The editor did not retain its starting query for ' + profile.id);
  }

  await editor.evaluate((node: HTMLInputElement | HTMLTextAreaElement, profile) => {
    if (profile.maxlength !== undefined) node.maxLength = profile.maxlength;
    node.setSelectionRange(...profile.range);
    if (profile.afterCanceledPaste !== undefined) {
      document.body.addEventListener('beforeinput', event => {
        if (event.target === node && event.inputType === 'insertFromPaste') {
          event.preventDefault();
        }
      });
    }
  }, profile);

  if (profile.programmaticValue !== undefined) {
    await pasteProgrammatically(editor, profile.clipboard, profile.programmaticValue);
  }
  else {
    await pasteText(page, profile.clipboard);
  }
  if (profile.afterCanceledPaste !== undefined) {
    await page.keyboard.insertText(profile.afterCanceledPaste);
  }

  const result = await readPasteState(page, editor);
  return { ...result, events: result.events.slice(initial.events.length) };
}
