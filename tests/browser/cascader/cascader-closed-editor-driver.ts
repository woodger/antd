// Shares physical key actions and caret measurements with the React capture.
import type { Page } from '@playwright/test';

type Step = 'focus' | 'caret' | 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'
  | 'Control+ArrowDown' | 'Alt+ArrowDown' | 'A';

export interface ClosedEditorCase {
  closed?: true;
  query?: string;
  readonly?: true;
  textarea?: true;
  steps: readonly Step[];
}

export const closedEditorCases = {
  default: {
    steps: [
      'focus', 'ArrowLeft', 'ArrowRight', 'ArrowUp',
      'Control+ArrowDown', 'Alt+ArrowDown', 'ArrowDown'
    ]
  },
  readonly: {
    closed: true, readonly: true,
    steps: ['focus', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'A', 'Control+ArrowDown', 'ArrowDown']
  },
  query: {
    closed: true, query: 'cedar',
    steps: ['focus', 'caret', 'ArrowLeft', 'ArrowRight', 'ArrowUp']
  },
  textarea: {
    closed: true, query: 'cedar', textarea: true,
    steps: ['focus', 'caret', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
  }
} as const satisfies Record<string, ClosedEditorCase>;

export type ClosedEditorProfile = keyof typeof closedEditorCases;

export const closedEditorOptions = [
  { value: 'alpha', label: 'Alpha' }, { value: 'cedar', label: 'Cedar' }
];

/** Starts from a known caret and delivers the rest of the gestures through the browser. */
export async function actOnClosedEditor(page: Page, step: Step) {
  const editor = page.locator('#closed-editor');
  if (step === 'focus') {
    await editor.focus();
  }
  else if (step === 'caret') {
    await editor.evaluate((node: HTMLInputElement | HTMLTextAreaElement) => {
      node.setSelectionRange(2, 2);
    });
  }
  else {
    await editor.press(step);
  }
}

/** Reads popup state, the editable caret, and the opening and key callbacks. */
export function readClosedEditor(page: Page) {
  return page.locator('#closed-editor').evaluate((
    editor: HTMLInputElement | HTMLTextAreaElement
  ) => {
    const open = editor.getAttribute('aria-expanded') === 'true';
    const label = open ? document.querySelector('.ant-cascader-menu-item-active') : null;
    const log = document.getElementById('closed-editor-events');

    return {
      open,
      active: label?.textContent?.trim() ?? null,
      focused: document.activeElement === editor,
      value: editor.value,
      selection: [editor.selectionStart, editor.selectionEnd],
      events: JSON.parse(log?.textContent ?? '[]') as unknown[][]
    };
  });
}
