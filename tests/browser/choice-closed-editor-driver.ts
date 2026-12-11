// Shares physical key actions and caret measurements with the React capture.
import type { Page } from '@playwright/test';

type ModifiedArrow = `${'Control' | 'Alt' | 'Meta'}+${'ArrowUp' | 'ArrowDown'}`;
type Step = 'focus' | 'caret' | 'focus-caret' | 'click'
  | 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | ModifiedArrow | 'A';

const activeSelectors = {
  AutoComplete: '.ant-select-item-option-active',
  Cascader: '.ant-cascader-menu-item-active',
  Select: '.ant-select-item-option-active',
  TreeSelect: '[class*="-treenode-active"]'
};

export type ClosedEditorComponent = keyof typeof activeSelectors;

export interface ClosedEditorCase {
  closed?: true;
  query?: string;
  readonly?: true;
  textarea?: true;
  componentInput?: 'input' | 'textarea';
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

export const treeSelectClosedEditorCases = {
  ...closedEditorCases,
  textarea: {
    ...closedEditorCases.textarea,
    steps: ['focus-caret', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
  }
} as const satisfies Record<ClosedEditorProfile, ClosedEditorCase>;

const autoCompleteLockedQuery = {
  closed: true,
  query: 'cedar',
  steps: [...closedEditorCases.query.steps, 'Control+ArrowDown', 'Alt+ArrowDown', 'ArrowDown']
} as const satisfies ClosedEditorCase;

export const autoCompleteClosedEditorCases = {
  default: { steps: [...closedEditorCases.default.steps, 'ArrowDown', 'ArrowUp'] },
  query: autoCompleteLockedQuery,
  input: { ...autoCompleteLockedQuery, componentInput: 'input' },
  textarea: {
    ...autoCompleteLockedQuery,
    componentInput: 'textarea',
    steps: ['focus-caret', ...closedEditorCases.default.steps.slice(1)]
  }
} as const satisfies Record<string, ClosedEditorCase>;

export type AutoCompleteClosedEditorProfile = keyof typeof autoCompleteClosedEditorCases;

const modifiedArrows = [
  'Control+ArrowUp', 'Control+ArrowDown', 'Alt+ArrowUp', 'Alt+ArrowDown',
  'Meta+ArrowUp', 'Meta+ArrowDown'
] as const satisfies readonly ModifiedArrow[];

const selectLockedQuery = {
  closed: true,
  query: 'cedar',
  steps: ['focus-caret', ...modifiedArrows, 'caret', 'Control+ArrowDown']
} as const satisfies ClosedEditorCase;

export const selectClosedEditorCases = {
  default: { steps: ['focus', ...modifiedArrows, 'click', 'Control+ArrowDown', 'Alt+ArrowUp'] },
  readonly: { closed: true, readonly: true, steps: ['focus', ...modifiedArrows] },
  query: selectLockedQuery,
  input: { ...selectLockedQuery, componentInput: 'input' },
  textarea: { ...selectLockedQuery, componentInput: 'textarea' }
} as const satisfies Record<string, ClosedEditorCase>;

export type SelectClosedEditorProfile = keyof typeof selectClosedEditorCases;

export const closedEditorOptions = [
  { value: 'alpha', label: 'Alpha' }, { value: 'cedar', label: 'Cedar' }
];

export const selectClosedEditorOptions = [
  ...closedEditorOptions,
  { value: 'last', label: 'Blocked', disabled: true }
];

export const closedEditorTreeData = closedEditorOptions.map(({ value, label }) => ({
  value, title: label
}));

/** Starts from a known caret and delivers the rest of the gestures through the browser. */
export async function actOnClosedEditor(page: Page, step: Step) {
  const editor = page.locator('#closed-editor');
  if (step === 'click') {
    await editor.click();
    return;
  }

  if (step === 'focus' || step === 'focus-caret') {
    await editor.focus();
    if (step === 'focus') return;
  }
  if (step === 'caret' || step === 'focus-caret') {
    await editor.evaluate((node: HTMLInputElement | HTMLTextAreaElement) => {
      node.setSelectionRange(2, 2);
    });
  }
  else {
    await editor.press(step);
  }
}

/** Reads popup state, the editable caret, and the opening and key callbacks. */
export function readClosedEditor(page: Page, component: ClosedEditorComponent) {
  return page.locator('#closed-editor').evaluate((
    editor: HTMLInputElement | HTMLTextAreaElement, activeSelector
  ) => {
    const open = editor.getAttribute('aria-expanded') === 'true';
    const label = open ? document.querySelector(activeSelector) : null;
    const log = document.getElementById('closed-editor-events');

    return {
      open,
      active: label?.textContent?.trim() ?? null,
      focused: document.activeElement === editor,
      value: editor.value,
      selection: [editor.selectionStart, editor.selectionEnd],
      events: JSON.parse(log?.textContent ?? '[]') as unknown[][]
    };
  }, activeSelectors[component]);
}
