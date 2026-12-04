import type { Page } from '@playwright/test';

type Key = 'ArrowDown' | 'Enter' | 'Tab';
type KeyStep = readonly [action: 'down' | 'up', key: Key];
type OwnerAction = 'open' | 'close' | 'replace' | 'remove';
export type AutoCompleteKeyboardEditor = 'default' | 'component' | 'snippet';

export interface AutoCompleteKeyboardProfile {
  id: string;
  openByClick?: boolean;
  controlledOpen?: boolean;
  firstActive?: boolean;
  ownerAction?: OwnerAction;
  steps: readonly KeyStep[];
}

export type AutoCompleteKeyboardEvent =
  | ['input' | 'down', number, string, boolean, boolean]
  | ['up', number, string, boolean]
  | ['active' | 'change' | 'select' | 'search', number, string | null]
  | ['open', number, boolean]
  | ['blur', number];

declare global {
  interface Window {
    takeAutoCompleteKeyboardEvents: () => AutoCompleteKeyboardEvent[];
  }
}

export const autoCompleteKeyboardOptions = [
  { value: 'alpha', label: 'Alpha' },
  { value: 'locked', label: 'Locked', disabled: true },
  { value: 'beta', label: 'Beta' }
];
export const autoCompleteReplacementOptions = [
  { value: 'delta', label: 'Delta' },
  { value: 'locked', label: 'Locked', disabled: true },
  { value: 'gamma', label: 'Gamma' }
];

const arrow: readonly KeyStep[] = [['down', 'ArrowDown'], ['up', 'ArrowDown']];
const enter: readonly KeyStep[] = [['down', 'Enter'], ['up', 'Enter']];
const tab: readonly KeyStep[] = [['down', 'Tab'], ['up', 'Tab']];

export const autoCompleteKeyboardProfiles: readonly AutoCompleteKeyboardProfile[] = [
  { id: 'held-enter-tab', openByClick: true, firstActive: true, steps: [
    ['down', 'Enter'], ['down', 'Enter'], ...arrow, ['down', 'Enter'], ...tab,
    ['up', 'Enter'], ...enter, ...enter
  ] },
  { id: 'enter-without-active', steps: [...enter, ...enter] },
  { id: 'owner-opens', controlledOpen: false, ownerAction: 'open', steps: [...arrow, ...arrow, ...enter] },
  { id: 'owner-closes', controlledOpen: true, ownerAction: 'close', steps: [...arrow, ...arrow] },
  { id: 'owner-replaces-suggestions', openByClick: true, ownerAction: 'replace', steps: [...arrow, ...arrow, ...enter] },
  { id: 'owner-removes-editor', openByClick: true, firstActive: true, ownerAction: 'remove', steps: enter }
];

/** Drives physical keys and settles each down or up event before sending the next one. */
export async function observeAutoCompleteKeyboard(page: Page, profile: AutoCompleteKeyboardProfile) {
  const editor = page.locator('#keyboard-editor');
  if (profile.openByClick) {
    await editor.click();
  }
  else {
    await editor.focus();
  }
  if (profile.openByClick || profile.controlledOpen) {
    await page.locator('#keyboard-editor[aria-expanded="true"]').waitFor();
  }

  const initial = { step: 'initial', ...await snapshot(page) };
  initial.events = [];
  const frames = [initial];
  for (const [action, key] of profile.steps) {
    await page.keyboard[action](key);
    const current = await snapshot(page);
    frames.push({ step: `${key} ${action}`, ...current });
  }
  return frames;
}

/** Compares the active option's text so each renderer can keep its own DOM IDs. */
function snapshot(page: Page) {
  return page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);

    const editor = document.querySelector<HTMLInputElement>('#keyboard-editor');
    const activeId = editor?.getAttribute('aria-activedescendant');
    const activeOption = activeId ? document.getElementById(activeId) : null;
    return {
      value: editor?.value ?? null,
      active: activeOption?.textContent ?? null,
      expanded: editor?.getAttribute('aria-expanded') ?? null,
      focus: document.activeElement?.id || null,
      events: window.takeAutoCompleteKeyboardEvents()
    };
  });
}
