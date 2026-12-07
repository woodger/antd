import type { Page } from '@playwright/test';

type ChoiceFamily = 'select' | 'tree-select' | 'auto-complete' | 'cascader';
type ChoiceMode = 'single' | 'multiple' | 'tags';
type Key = 'ArrowDown' | 'Enter' | 'Escape' | 'Backspace';
type OwnerUpdate = 'open' | 'close' | 'disable' | 'options' | 'selection' | 'remove';

export type ChoiceKeyboardEditor = 'default' | 'replacement';
export type ChoiceValue = string | string[] | undefined;
export type ChoiceKeyboardMarker = number | null | ChoiceKeyboardMarker[];
export type ChoiceKeyboardOption = {
  value: string;
  label: string;
  title: string;
  disabled?: boolean;
  marker: number;
};

interface OwnerScenario {
  trigger: Key;
  update: OwnerUpdate;
  open: boolean;
  steps: readonly Key[];
  keepKeys?: boolean;
  search?: string;
}

export type ChoiceKeyboardEvent =
  | ['input' | 'down', number, string, boolean]
  | ['up', number, string]
  | ['window', string, boolean]
  | ['open', number, boolean]
  | ['blur', number]
  | ['active' | 'search', number, string | null]
  | ['select' | 'deselect', number, string | number, number | null]
  | ['change', number, string | readonly string[] | readonly (readonly string[])[] | null,
    ChoiceKeyboardMarker | string];

declare global {
  interface Window {
    takeChoiceOwnerEvents: () => ChoiceKeyboardEvent[];
  }
}

export const choiceKeyboardScenarios = {
  'open-arrow': { trigger: 'ArrowDown', update: 'open', open: false, steps: ['ArrowDown', 'ArrowDown'] },
  'open-enter': { trigger: 'Enter', update: 'open', open: false, steps: ['Enter', 'Enter'] },
  'open-escape': { trigger: 'Escape', update: 'open', open: false, steps: ['Escape', 'ArrowDown'] },
  close: { trigger: 'ArrowDown', update: 'close', open: true, steps: ['ArrowDown', 'ArrowDown'] },
  disable: { trigger: 'ArrowDown', update: 'disable', open: true, steps: ['ArrowDown'] },
  'replace-arrow': { trigger: 'ArrowDown', update: 'options', open: true, steps: ['ArrowDown', 'ArrowDown'] },
  'replace-data': { trigger: 'Enter', update: 'options', open: true, keepKeys: true, steps: ['Enter'] },
  'replace-keys': { trigger: 'Enter', update: 'options', open: true, steps: ['Enter'] },
  remove: { trigger: 'Enter', update: 'remove', open: true, steps: ['Enter'] },
  'remove-arrow': { trigger: 'ArrowDown', update: 'remove', open: true, steps: ['ArrowDown'] },
  backspace: { trigger: 'Backspace', update: 'selection', open: false, steps: ['Backspace'] },
  'submit-tag': { trigger: 'Enter', update: 'remove', open: false, steps: ['Enter'], search: 'fresh' }
} as const satisfies Record<string, OwnerScenario>;

type ScenarioName = keyof typeof choiceKeyboardScenarios;
export interface ChoiceKeyboardProfile {
  id: string;
  family: ChoiceFamily;
  mode: ChoiceMode;
  scenario: ScenarioName;
  settings: OwnerScenario;
  prepare?: Key;
}

/** Identifies the same owner reaction for the reference bundle and the packaged component. */
function profile(
  family: ChoiceFamily, mode: ChoiceMode, scenario: ScenarioName, prepare?: Key
): ChoiceKeyboardProfile {
  const id = `${family}/${mode}/${scenario}`;
  return { family, mode, scenario, id, settings: choiceKeyboardScenarios[scenario], prepare };
}

const single: readonly ScenarioName[] = [
  'open-arrow', 'open-enter', 'open-escape', 'close', 'disable', 'replace-arrow', 'replace-data', 'replace-keys',
  'remove', 'remove-arrow'
];
export const choiceKeyboardProfiles = [
  ...single.map(scenario => profile('select', 'single', scenario)),
  ...single.map(scenario => profile('tree-select', 'single', scenario)),
  profile('select', 'multiple', 'open-enter'),
  profile('select', 'multiple', 'backspace'),
  profile('select', 'tags', 'backspace'),
  profile('select', 'tags', 'submit-tag'),
  profile('tree-select', 'multiple', 'open-enter'),
  profile('tree-select', 'multiple', 'backspace'),
  profile('auto-complete', 'single', 'open-escape'),
  ...single.map(scenario => {
    // Cascader starts without an active row. Enter needs an actual pending option in these profiles.
    const pendingConfirmation = ['replace-data', 'replace-keys', 'remove'].includes(scenario);
    return profile('cascader', 'single', scenario, pendingConfirmation ? 'ArrowDown' : undefined);
  }),
  profile('cascader', 'multiple', 'open-enter'),
  profile('cascader', 'multiple', 'backspace')
];

/** The replacement can preserve identity while supplying a new option record for selection. */
export function choiceKeyboardOptions(owner: ChoiceKeyboardProfile, revised: boolean): ChoiceKeyboardOption[] {
  const changed = revised && owner.settings.update === 'options';
  const replaceKeys = changed && !owner.settings.keepKeys;
  const first = replaceKeys ? { value: 'delta', label: 'Delta' } : { value: 'alpha', label: 'Alpha' };
  const last = replaceKeys ? { value: 'gamma', label: 'Gamma' } : { value: 'beta', label: 'Beta' };
  const disabled = { value: 'locked', label: 'Locked', disabled: true };
  const options = owner.mode === 'tags' ? [first, last] : [first, disabled, last];
  return options.map(option => ({ ...option, title: option.label, marker: Number(changed) }));
}

/** Reads committed focus, visibility, the active row, and the callbacks from one native key event. */
async function frame(page: Page, step: string, family: ChoiceFamily) {
  return page.evaluate(async ({ step, family }) => {
    for (let index = 0; index < 3; index++) await new Promise(requestAnimationFrame);
    const editor = document.querySelector<HTMLInputElement>('#choice-keyboard-editor');
    const expanded = editor?.getAttribute('aria-expanded') ?? null;
    const popupClass = family === 'cascader' ? 'ant-cascader-dropdown' : 'ant-select-dropdown';
    const popup = document.querySelector(`.${popupClass}:not(.ant-select-dropdown-hidden)`);
    const activeId = family === 'cascader' ? editor?.getAttribute('aria-activedescendant') : undefined;
    const activeRow = activeId ? document.getElementById(activeId) : undefined;
    const row = expanded === 'true' ? activeRow ?? popup?.querySelector(
      '.ant-select-item-option-active, .ant-select-tree-treenode-active, .ant-tree-treenode-active, .ant-cascader-menu-item-active'
    ) : undefined;
    return {
      step,
      expanded,
      value: editor?.value ?? null,
      focus: document.activeElement?.id || null,
      active: row?.textContent?.trim() || null,
      events: window.takeChoiceOwnerEvents()
    };
  }, { step, family });
}

/** Separates repeatable keydown and keyup frames so the new owner can handle the next event. */
export async function observeChoiceKeyboardOwner(page: Page, profile: ChoiceKeyboardProfile) {
  await page.locator('#choice-keyboard-editor').focus();
  const frames = [await frame(page, 'initial', profile.family)];
  if (profile.prepare) {
    await page.keyboard.press(profile.prepare);
    frames.push(await frame(page, `${profile.prepare} prepare`, profile.family));
  }
  for (const key of profile.settings.steps) {
    await page.keyboard.down(key);
    frames.push(await frame(page, `${key} down`, profile.family));
    await page.keyboard.up(key);
    frames.push(await frame(page, `${key} up`, profile.family));
  }
  return frames;
}
