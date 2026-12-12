// Replays native editor gestures on the published React bundle and the packaged Svelte fields.
import type { Page } from '@playwright/test';

type Editor = HTMLInputElement | HTMLTextAreaElement;
type EditShortcut = `${'Control' | 'Meta' | 'Alt' | 'Shift' | 'Control+Shift'}+${'Home' | 'End'}`
  | `${'Control' | 'Alt' | 'Meta'}+Backspace`;
type KeyStep = 'focus' | 'blur' | 'query' | 'filter' | 'remount' | 'enter-down' | 'enter-up'
  | 'backspace-down' | 'backspace-up' | 'f2' | 60 | 200 | 250
  | 'word' | 'caret' | 'ArrowDown' | EditShortcut;

export interface SelectKeyProfile {
  id: string;
  mode?: 'tags' | 'multiple';
  tree?: boolean;
  customInput?: 'input' | 'textarea';
  trackCaret?: true;
  open?: true;
  selected?: true;
  recordKeyUp?: false;
  steps: KeyStep[];
}

type KeyEvent = ['input' | 'down' | 'up', string, boolean] | ['shortcut', string, boolean];
type SelectionEvent = ['change', string[] | string | undefined] | ['select' | 'deselect', string | number];
export type SelectKeyEvent = KeyEvent | SelectionEvent;

declare global {
  interface Window {
    takeSelectKeyEvents: () => SelectKeyEvent[];
  }
}

export const selectKeyOptions = [
  { value: 'alpha', label: 'Alpha', title: 'Alpha' },
  { value: 'beta', label: 'Beta', title: 'Beta' },
  { value: 'locked', label: 'Locked', title: 'Locked', disabled: true }
];

const holdEnter: KeyStep[] = [
  'focus', 'enter-down', 'enter-down', 'enter-down', 'enter-up', 'enter-down', 'enter-up'
];
const holdAfterErase: KeyStep[] = [
  'focus', 'query', 'backspace-down', 'backspace-down', 'backspace-up',
  'backspace-down', 'backspace-up', 200, 'f2', 60, 'backspace-down', 'backspace-up',
  250, 'backspace-down', 'backspace-down', 'backspace-up'
];
const remountAfterErase: KeyStep[] = [
  'focus', 'query', 'backspace-down', 'backspace-up', 'remount', 'focus',
  'backspace-down', 'backspace-up'
];
const editRange: KeyStep[] = [
  'focus', 'word', 'ArrowDown', 'caret', 'Shift+Home', 'caret', 'Shift+End',
  'caret', 'Control+Shift+Home', 'Control+End', 'Control+Home', 'Control+Shift+End',
  'caret', 'Alt+Home', 'Meta+End'
];
const eraseWordAndTags: KeyStep[] = [
  'focus', 'word', 'Control+Backspace', 'Control+Backspace',
  200, 'Alt+Backspace', 250, 'Control+Backspace', 'Meta+Backspace', 'Alt+Backspace'
];

export const selectKeyProfiles: SelectKeyProfile[] = [
  { id: 'select-open-enter', mode: 'multiple', open: true, recordKeyUp: false, steps: holdEnter },
  { id: 'select-closed-enter', mode: 'multiple', steps: holdEnter },
  {
    id: 'select-custom-input-enter-blur',
    mode: 'multiple',
    open: true,
    customInput: 'input',
    steps: [
      'focus', 'enter-down', 'enter-down', 'blur', 'enter-up', 'focus', 'enter-down', 'enter-up'
    ]
  },
  { id: 'select-tags-enter', mode: 'tags', open: true, steps: [
    'focus', 'query', 'enter-down', 'enter-down', 'enter-up'
  ] },
  { id: 'select-backspace', mode: 'multiple', open: true, selected: true, steps: holdAfterErase },
  { id: 'select-backspace-after-enter', mode: 'multiple', open: true, steps: [
    'focus', 'filter', 'enter-down', 'enter-up', 'backspace-down', 'backspace-up',
    250, 'backspace-down', 'backspace-up'
  ] },
  { id: 'select-tags-backspace', mode: 'tags', open: true, selected: true, steps: holdAfterErase },
  { id: 'tree-select-backspace', tree: true, open: true, selected: true, steps: holdAfterErase },
  {
    id: 'tree-select-custom-input-backspace',
    tree: true,
    open: true,
    customInput: 'input',
    selected: true,
    steps: holdAfterErase
  },
  { id: 'select-remount', mode: 'multiple', open: true, selected: true, steps: remountAfterErase },
  { id: 'tree-select-remount', tree: true, open: true, selected: true, steps: remountAfterErase },
  { id: 'single-range', open: true, trackCaret: true, steps: editRange },
  { id: 'multiple-range', mode: 'multiple', open: true, trackCaret: true, steps: editRange },
  { id: 'tags-range', mode: 'tags', open: true, trackCaret: true, steps: editRange },
  {
    id: 'input-range',
    open: true,
    customInput: 'input',
    trackCaret: true,
    steps: editRange
  },
  {
    id: 'textarea-range',
    open: true,
    mode: 'multiple',
    customInput: 'textarea',
    trackCaret: true,
    steps: editRange
  },
  { id: 'multiple-word', mode: 'multiple', open: true, selected: true, steps: eraseWordAndTags },
  { id: 'tags-word', mode: 'tags', open: true, selected: true, steps: eraseWordAndTags },
  {
    id: 'input-modified-backspace',
    mode: 'multiple',
    selected: true,
    customInput: 'input',
    steps: ['focus', 'Alt+Backspace', 'Control+Backspace', 'Meta+Backspace']
  },
  {
    id: 'tree-modified-backspace',
    tree: true,
    selected: true,
    steps: ['focus', 'Meta+Backspace', 'Alt+Backspace', 'Control+Backspace']
  }
];

/** Takes the same snapshots after physical key events from either implementation. */
export async function observeSelectKeys(page: Page, profile: SelectKeyProfile) {
  const field = page.locator('#key-editor');
  await field.waitFor({ state: 'attached' });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);

  const frames = [];
  for (const step of profile.steps) {
    await applyKeyStep(page, step);
    const snapshot = await field.evaluate((editor: Editor, caret) => {
      const state = {
        query: editor.value,
        expanded: editor.getAttribute('aria-expanded'),
        focused: editor === document.activeElement,
        events: window.takeSelectKeyEvents()
      };
      if (!caret) return state;

      const active = document.querySelector('.ant-select-item-option-active');
      const range = [editor.selectionStart, editor.selectionEnd, editor.selectionDirection];
      return { ...state, active: active?.textContent?.trim() ?? null, range };
    }, profile.trackCaret);
    frames.push({ step, ...snapshot });
  }
  return frames;
}

/** Keeps the browser's repeat, bubbling, and default input behavior in the recording. */
async function applyKeyStep(page: Page, step: KeyStep) {
  switch (step) {
  case 'focus': return page.locator('#key-editor').focus();
  case 'blur': return page.locator('#key-outside').focus();
  case 'query': return page.keyboard.insertText('x');
  case 'filter': return page.keyboard.insertText('be');
  case 'word': return page.keyboard.insertText('alpha');
  case 'caret':
    return page.locator('#key-editor').evaluate((editor: Editor) => {
      editor.setSelectionRange(2, 2);
    });
  case 'remount': return page.locator('#key-outside').evaluate((button: HTMLButtonElement) => button.click());
  case 'enter-down': return page.keyboard.down('Enter');
  case 'enter-up': return page.keyboard.up('Enter');
  case 'backspace-down': return page.keyboard.down('Backspace');
  case 'backspace-up': return page.keyboard.up('Backspace');
  case 'f2': return page.keyboard.press('F2');
  default:
    if (typeof step === 'number') return page.clock.runFor(step);
    return page.keyboard.press(step);
  }
}
