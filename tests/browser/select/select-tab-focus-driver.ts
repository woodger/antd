// Replays physical Tab gestures on the React and Svelte editors, including owner focus changes.
import type { Page } from '@playwright/test';
import { drainSelectSurface } from '../select-surface-driver.ts';

export interface SelectTabCase {
  mode?: 'multiple' | 'tags';
  active?: boolean;
  disabledOnly?: boolean;
  arrow?: boolean;
  query?: string;
  shift?: boolean;
  repeat?: boolean;
  keepOpen?: boolean;
  customInput?: boolean;
  cancel?: 'input' | 'root' | 'window' | 'stop';
  footer?: boolean;
}

export const tabCases = {
  'first': { repeat: true },
  'backwards': { shift: true, repeat: true },
  'skip-disabled': { arrow: true },
  'filtered': { query: 'be' },
  'replacement-editor': { customInput: true },
  'owner-keeps-open': { keepOpen: true, repeat: true },
  'prevent-at-input': { cancel: 'input' },
  'stop-at-input': { cancel: 'stop' },
  'no-active': { active: false },
  'disabled-only': { disabledOnly: true },
  'no-results': { query: 'unknown' },
  'prevent-without-active': { active: false, cancel: 'root' },
  'replacement-popup': { footer: true },
  'multiple': { mode: 'multiple', repeat: true },
  'tags': { mode: 'tags', repeat: true },
  'multiple-no-active': { mode: 'multiple', active: false },
  'tags-backwards': { mode: 'tags', active: false, shift: true },
  'multiple-prevent-at-input': { mode: 'multiple', active: false, cancel: 'input' },
  'multiple-prevent-at-root': { mode: 'multiple', active: false, cancel: 'root' },
  'tags-prevent-at-window': { mode: 'tags', active: false, cancel: 'window' }
} as const satisfies Record<string, SelectTabCase>;

export type SelectTabProfile = keyof typeof tabCases;
export const tabViewport = { width: 960, height: 640 };
const tabOptions = [
  { value: 0, label: 'Zero' },
  { value: 'locked', label: 'Locked', disabled: true },
  { value: 'beta', label: 'Beta' }
];

/** Keeps the disabled and numeric options in modes that support them. */
export function optionsForTab(settings: SelectTabCase) {
  if (settings.mode === 'tags') {
    return [{ value: 'alpha', label: 'Alpha' }, { value: 'beta', label: 'Beta' }];
  }
  return settings.disabledOnly ? tabOptions.filter(row => row.disabled) : tabOptions;
}

/** Reads queries only while open. Closed editors can display the selection label instead. */
function readEditor(page: Page) {
  return page.locator('#editor').evaluate((editor: HTMLInputElement | HTMLTextAreaElement) => {
    const doc = editor.ownerDocument;
    const open = editor.getAttribute('aria-expanded') === 'true';
    const active = open && doc.querySelector('.ant-select-item-option-active');
    const output = doc.getElementById('events');
    if (!output?.textContent) {
      throw new Error('Missing Select callback log');
    }

    return {
      focus: doc.activeElement?.id ?? '',
      open,
      active: active ? active.textContent?.trim() : null,
      query: open ? editor.value : null,
      events: JSON.parse(output.textContent) as unknown[][]
    };
  });
}

/** Keeps the second key on the actual focus target and excludes events from the initial edit. */
export async function observeTabFocus(page: Page, settings: SelectTabCase) {
  if (settings.cancel === 'window') {
    await page.evaluate(() => {
      window.addEventListener('keydown', event => {
        if (event.key === 'Tab') event.preventDefault();
      });
    });
  }

  const editor = page.locator('#editor');
  await editor.focus();
  await drainSelectSurface(page);
  if (settings.query) await editor.fill(settings.query);
  if (settings.arrow) await page.keyboard.press('ArrowDown');
  await drainSelectSurface(page);
  const { events, ...ready } = await readEditor(page);
  const frames = [{ ...ready, events: [] as unknown[][] }];

  /** Preserves callback order across the entire gesture sequence. */
  async function record() {
    await drainSelectSurface(page);
    const frame = await readEditor(page);
    frames.push({ ...frame, events: frame.events.slice(events.length) });
  }

  const key = settings.shift ? 'Shift+Tab' : 'Tab';
  await page.keyboard.press(key);
  await record();

  if (settings.repeat) {
    await page.keyboard.press(key);
    await record();
  }
  if (settings.footer) {
    await page.locator('#after').focus();
    await record();
  }
  return frames;
}
