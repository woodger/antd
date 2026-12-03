import type { Page } from '@playwright/test';

export const platformKeyOptions = [
  { value: 'alpha', label: 'Alpha' },
  { value: 'blocked', label: 'Blocked', disabled: true },
  { value: 'charlie', label: 'Charlie' },
  { value: 'delta', label: 'Delta' }
];

export const platformKeyFields = ['select', 'select-custom', 'complete', 'complete-custom'] as const;
export const escapeKeyFields = [...platformKeyFields, 'select-custom-popup', 'complete-custom-popup'] as const;

export const platformVersions = {
  mac: '5.0 (Macintosh; Intel Mac OS X 10_15_7)',
  linux: '5.0 (X11; Linux x86_64)'
};

export type PlatformKeyEvent = ['input' | 'down' | 'up', string, boolean]
  | ['input' | 'down' | 'up', 'Escape', boolean, 'editor' | 'root' | 'other']
  | ['active', string | null] | ['select', string] | ['change', string | undefined] | ['open', boolean];

declare global {
  interface Window {
    choiceEscapeEvents?: { targetIsWindow: boolean; receiverIsWindow: boolean; prevented: boolean; }[];
    stopChoiceEscape?: boolean;
  }
}

/** Supplies the platform string read by rc-select without relying on the test host OS. */
export function setPlatformVersion(appVersion: string) {
  Object.defineProperty(navigator, 'appVersion', { configurable: true, value: appVersion });
}

/** Records visible activation, backfill, focus, and selection through actual keyboard events. */
export async function observePlatformKeys(page: Page) {
  const input = page.locator('#platform-editor');
  const actions: [string, () => Promise<void>][] = [
    ['focus', () => input.focus()],
    ['closed-next', () => input.press('Control+n')],
    ['open', () => input.click()],
    ['initial-previous', () => input.press('Control+p')],
    ['next', () => input.press('Control+n')],
    ['next-again', () => input.press('Control+n')],
    ['previous', () => input.press('Control+p')],
    ['wrap', () => input.press('Control+p')],
    ['meta', () => input.press('Meta+n')],
    ['arrow', () => input.press('ArrowDown')],
    ['select', () => input.press('Enter')]
  ];

  return observeKeySteps(page, actions);
}

/** Records Escape from closed, open, and replacement popups, with and without propagation. */
export async function observeEscapeKeys(page: Page, field: typeof escapeKeyFields[number]) {
  const input = page.locator('#platform-editor');
  await page.evaluate(() => {
    window.choiceEscapeEvents = [];
    window.onkeydown = function (event) {
      if (event.key === 'Escape') {
        window.choiceEscapeEvents?.push({
          targetIsWindow: event.currentTarget === window,
          receiverIsWindow: this === window,
          prevented: event.defaultPrevented
        });
        event.preventDefault();
      }
    };
  });

  const actions: [string, () => Promise<void>][] = [
    ['focus', () => input.focus()],
    ['closed', () => input.press('Escape')],
    ['open', () => input.click()],
    ['stop-at-input', async () => {
      await page.evaluate(() => { window.stopChoiceEscape = true; });
      await input.press('Escape');
    }],
    ['dismiss', async () => {
      await page.evaluate(() => { window.stopChoiceEscape = false; });
      await page.keyboard.down('Escape');
    }],
    ['release', () => page.keyboard.up('Escape')]
  ];
  if (field.endsWith('-popup')) {
    actions.push(['no-list-arrow', () => input.press('ArrowDown')]);
    actions.push(['no-list-enter', () => input.press('Enter')]);
  }

  return observeKeySteps(page, actions);
}

/** Reports only the new component callbacks after each simulated user action. */
async function observeKeySteps(page: Page, actions: [string, () => Promise<void>][]) {
  let eventCount = 0;
  const frames = [];
  for (const [step, run] of actions) {
    await run();
    const { events, ...state } = await readPlatformState(page);
    frames.push({ step, ...state, events: events.slice(eventCount) });
    eventCount = events.length;
  }

  return frames;
}

/** Settles the option list and reads its visible active row independently of generated IDs. */
async function readPlatformState(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
  return page.locator('#platform-editor').evaluate((input: HTMLInputElement) => {
    const expanded = input.getAttribute('aria-expanded') === 'true';
    const active = expanded ? document.querySelector('.ant-select-item-option-active') : null;
    const output = document.getElementById('platform-events');
    if (!output?.textContent) {
      throw new Error('Missing platform keyboard events');
    }

    return {
      expanded,
      active: active?.textContent?.trim() ?? null,
      text: input.value,
      focused: input === document.activeElement,
      events: JSON.parse(output.textContent) as PlatformKeyEvent[],
      ...(window.choiceEscapeEvents ? { windowEvents: window.choiceEscapeEvents } : {})
    };
  });
}
