import type { Page } from '@playwright/test';

type Key = 'ArrowDown' | 'Enter' | 'Escape' | 'Tab';
type KeyStep = readonly [action: 'down' | 'up' | 'press', key: Key];
type EditorStep = readonly [action: 'click-editor' | 'focus-outside' | 'clear']
  | readonly [action: 'edit' | 'hover-option', text: string];
type OwnerStep = readonly [action: 'update', label: string, update: AutoCompleteOwnerUpdate];
type OwnerAction = 'open' | 'close' | 'replace' | 'remove';
export type AutoCompleteKeyboardEditor = 'default' | 'component' | 'snippet';

export interface AutoCompleteOwnerUpdate {
  open?: boolean;
  value?: string;
  options?: keyof typeof autoCompleteKeyboardOptions;
  backfill?: boolean;
  disabled?: boolean;
}

export interface AutoCompleteKeyboardProfile {
  id: string;
  openByClick?: boolean;
  controlledOpen?: boolean;
  defaultOpen?: boolean;
  startUnfocused?: boolean;
  initiallyDisabled?: boolean;
  disableThroughProvider?: boolean;
  firstActive?: boolean;
  ownerAction?: OwnerAction;
  defaultValue?: string;
  value?: string;
  options?: keyof typeof autoCompleteKeyboardOptions;
  allowClear?: boolean;
  recordKeyEvents?: boolean;
  steps: readonly (KeyStep | EditorStep | OwnerStep)[];
}

export type AutoCompleteKeyboardEvent =
  | ['input' | 'down', number, string, boolean, boolean]
  | ['up', number, string, boolean]
  | ['active' | 'change' | 'select' | 'search', number, string | null]
  | ['open', number, boolean]
  | ['blur' | 'clear', number];

declare global {
  interface Window {
    takeAutoCompleteKeyboardEvents: () => AutoCompleteKeyboardEvent[];
    updateAutoCompleteKeyboardOwner: (update: AutoCompleteOwnerUpdate) => void;
  }
}

const alpha = { value: 'alpha', label: 'Alpha' };
const beta = { value: 'beta', label: 'Beta' };
const locked = { value: 'locked', label: 'Locked', disabled: true };
const delta = { value: 'delta', label: 'Delta' };
const gamma = { value: 'gamma', label: 'Gamma' };

export const autoCompleteKeyboardOptions = {
  standard: [alpha, locked, beta],
  replacement: [delta, locked, gamma],
  removed: [alpha, locked, gamma],
  grown: [delta, locked, beta, alpha],
  disabled: [alpha, locked, { ...beta, disabled: true }],
  emptyValue: [{ value: '', label: 'Empty' }, locked, beta],
  none: []
};

const arrow: readonly KeyStep[] = [['down', 'ArrowDown'], ['up', 'ArrowDown']];
const enter: readonly KeyStep[] = [['down', 'Enter'], ['up', 'Enter']];
const tab: readonly KeyStep[] = [['down', 'Tab'], ['up', 'Tab']];
const highlight: readonly KeyStep[] = [['press', 'ArrowDown'], ['press', 'ArrowDown']];
const escape: KeyStep = ['press', 'Escape'];
const reopen: EditorStep = ['click-editor'];
const confirm: KeyStep = ['press', 'Enter'];
const ownerCloses: OwnerStep = ['update', 'owner closes', { open: false }];
const ownerOpens: OwnerStep = ['update', 'owner opens', { open: true }];

const backfillProfiles: AutoCompleteKeyboardProfile[] = [
  { id: 'backfill-escape', steps: [...highlight, escape, ['press', 'ArrowDown'], confirm] },
  { id: 'backfill-blur', steps: [...highlight, ['focus-outside'], reopen, confirm] },
  { id: 'backfill-controlled-open', controlledOpen: true, steps: [
    ...highlight, ownerCloses, ownerOpens, confirm
  ] },
  { id: 'backfill-grown-list', controlledOpen: true, steps: [
    ...highlight, ownerCloses, ['update', 'owner grows list', { options: 'grown' }], ownerOpens,
    ['press', 'ArrowDown'], confirm
  ] },
  { id: 'backfill-empty-list', controlledOpen: true, steps: [
    ...highlight, ['update', 'owner empties list', { options: 'none' }],
    ['update', 'owner restores options', { options: 'standard' }], ['press', 'ArrowDown'], confirm
  ] },
  { id: 'backfill-removed-option', controlledOpen: true, steps: [
    ...highlight, ownerCloses, ['update', 'owner removes beta', { options: 'removed' }], ownerOpens, confirm
  ] },
  { id: 'backfill-disabled-option', controlledOpen: true, steps: [
    ...highlight, ['update', 'owner disables beta', { options: 'disabled' }], ownerCloses, ownerOpens,
    ['press', 'ArrowDown'], confirm
  ] },
  { id: 'backfill-controlled-value', value: 'draft', steps: [
    ...highlight, ['update', 'owner replaces value', { value: 'remote' }], escape, reopen
  ] },
  { id: 'backfill-edit', steps: [...highlight, ['edit', 'typed'], escape, reopen] },
  { id: 'backfill-clear', allowClear: true, steps: [...highlight, ['clear'], escape, reopen] },
  { id: 'backfill-empty-value', options: 'emptyValue', steps: [
    ...highlight, ['press', 'ArrowDown'], confirm, reopen
  ] },
  { id: 'backfill-hover', steps: [...highlight, ['hover-option', 'Alpha'], escape, reopen, confirm] },
  { id: 'backfill-toggle', steps: [
    ...highlight, ['update', 'owner disables backfill', { backfill: false }], ['press', 'ArrowDown'], escape, reopen
  ] }
];

const disableEditor: OwnerStep = ['update', 'owner disables editor', { disabled: true }];
const enableEditor: OwnerStep = ['update', 'owner enables editor', { disabled: false }];
const disabledProfiles: AutoCompleteKeyboardProfile[] = [
  { id: 'disabled-local-default-open', defaultOpen: true, steps: [disableEditor, enableEditor, reopen] },
  // An explicit false keeps React's disabled context mounted before the owner disables it.
  { id: 'disabled-provider-default-open', defaultOpen: true, initiallyDisabled: false,
    disableThroughProvider: true, steps: [disableEditor, enableEditor, reopen] },
  { id: 'disabled-keeps-controlled-open', controlledOpen: true, steps: [disableEditor, enableEditor] },
  { id: 'disabled-initial-default-open', defaultOpen: true, initiallyDisabled: true,
    steps: [enableEditor, reopen] }
];

export const autoCompleteKeyboardProfiles: readonly AutoCompleteKeyboardProfile[] = [
  { id: 'held-enter-tab', openByClick: true, firstActive: true, steps: [
    ['down', 'Enter'], ['down', 'Enter'], ...arrow, ['down', 'Enter'], ...tab,
    ['up', 'Enter'], ...enter, ...enter
  ] },
  { id: 'enter-without-active', steps: [...enter, ...enter] },
  { id: 'owner-opens', controlledOpen: false, ownerAction: 'open', steps: [...arrow, ...arrow, ...enter] },
  { id: 'owner-closes', controlledOpen: true, ownerAction: 'close', steps: [...arrow, ...arrow] },
  { id: 'owner-replaces-suggestions', openByClick: true, ownerAction: 'replace', steps: [...arrow, ...arrow, ...enter] },
  { id: 'owner-removes-editor', openByClick: true, firstActive: true, ownerAction: 'remove', steps: enter },
  ...backfillProfiles.map(profile => ({
    ...profile, openByClick: profile.controlledOpen === undefined, defaultValue: 'draft', recordKeyEvents: false
  })),
  ...disabledProfiles.map(profile => ({
    ...profile, startUnfocused: true, defaultValue: 'draft', recordKeyEvents: false
  }))
];

/** Exercises the editor and waits for owner updates to reach the rendered control. */
export async function observeAutoCompleteKeyboard(page: Page, profile: AutoCompleteKeyboardProfile) {
  const editor = page.locator('#keyboard-editor');
  if (profile.openByClick) {
    await editor.click();
  }
  else if (!profile.startUnfocused) {
    await editor.focus();
  }
  if (profile.initiallyDisabled) {
    await page.locator('#keyboard-editor:disabled').waitFor();
  }
  else if (profile.openByClick || profile.controlledOpen || profile.defaultOpen) {
    await page.locator('#keyboard-editor[aria-expanded="true"]').waitFor();
  }

  const originalEditor = profile.startUnfocused ? await editor.elementHandle() : undefined;
  try {
    const recordKeyEvents = profile.recordKeyEvents !== false;
    const initial = { step: 'initial', ...await snapshot(page, recordKeyEvents) };
    initial.events = [];
    const frames = [initial];
    for (const action of profile.steps) {
      const step = await performKeyboardStep(page, action);
      const current = await snapshot(page, recordKeyEvents);
      frames.push({ step, ...current });
    }
    if (originalEditor && !await editor.evaluate((current, original) => current === original, originalEditor)) {
      throw new Error(`The editor was replaced during ${profile.id}`);
    }
    return frames;
  }
  finally {
    await originalEditor?.dispose();
  }
}

interface BackfillFrame {
  step: string;
  expanded: string | null;
  events: readonly (readonly unknown[])[];
}

/** Compares completed actions across either order of the active effect and the delayed close. */
export function settleBackfillFrames<Frame extends BackfillFrame>(frames: readonly Frame[]) {
  return frames.map(frame => {
    if (frame.step !== 'Enter press' && frame.step !== 'clear query') {
      return frame;
    }

    const events = [...frame.events];
    const active = events.findIndex(([kind], index) => {
      const next = events[index + 1];
      return kind === 'active' && next?.[0] === 'open' && next[2] === false;
    });
    if (active >= 0) {
      const close = active + 1;
      [events[active], events[close]] = [events[close], events[active]];
    }

    // On an uncontrolled close, the last effect can report the confirmed row or the unset row.
    const selected = events.find(([kind]) => kind === 'select');
    const last = events.at(-1);
    if (frame.expanded === 'false' && selected && last?.[0] === 'active' && last[2] === selected[2]) {
      events[events.length - 1] = ['active', last[1], null];
    }
    return { ...frame, events };
  });
}

/** Applies the same physical interactions and committed owner updates in both renderers. */
async function performKeyboardStep(page: Page, step: AutoCompleteKeyboardProfile['steps'][number]) {
  const [action, detail, update] = step;
  switch (action) {
  case 'down':
  case 'up':
  case 'press':
    await page.keyboard[action](detail);
    return `${detail} ${action}`;
  case 'click-editor':
    await page.locator('#keyboard-editor').click();
    return 'click editor';
  case 'focus-outside':
    await page.locator('#keyboard-outside').focus();
    return 'focus outside';
  case 'edit':
    await page.locator('#keyboard-editor').fill(detail);
    return 'edit query';
  case 'clear':
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    return 'clear query';
  case 'hover-option':
    await page.locator('.ant-select-dropdown:visible').getByText(detail, { exact: true }).hover();
    return `hover ${detail}`;
  case 'update':
    await page.evaluate(settings => window.updateAutoCompleteKeyboardOwner(settings), update);
    if (update.disabled !== undefined) {
      const state = update.disabled ? 'disabled' : 'enabled';
      await page.locator(`#keyboard-editor:${state}`).waitFor();
    }
    return detail;
  }
}

/** Compares the active option's text so each renderer can keep its own DOM IDs. */
function snapshot(page: Page, recordKeyEvents: boolean) {
  return page.evaluate(async recordKeys => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);

    const editor = document.querySelector<HTMLInputElement>('#keyboard-editor');
    const activeId = editor?.getAttribute('aria-activedescendant');
    const activeOption = activeId ? document.getElementById(activeId) : null;
    const recorded = window.takeAutoCompleteKeyboardEvents();
    const events = recordKeys ? recorded
      : recorded.filter(([kind]) => kind !== 'input' && kind !== 'down' && kind !== 'up');
    return {
      value: editor?.value ?? null,
      active: activeOption?.textContent ?? null,
      expanded: editor?.getAttribute('aria-expanded') ?? null,
      focus: document.activeElement?.id || null,
      events
    };
  }, recordKeyEvents);
}
