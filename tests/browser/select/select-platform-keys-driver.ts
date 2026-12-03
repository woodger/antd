import type { Page } from '@playwright/test';

export const platformKeyOptions = [
  { value: 'alpha', label: 'Alpha' },
  { value: 'blocked', label: 'Blocked', disabled: true },
  { value: 'charlie', label: 'Charlie' },
  { value: 'delta', label: 'Delta' }
];

export const platformKeyFields = ['select', 'select-custom', 'complete', 'complete-custom'] as const;
export type PlatformKeyField = typeof platformKeyFields[number];

export const platformVersions = {
  mac: '5.0 (Macintosh; Intel Mac OS X 10_15_7)',
  linux: '5.0 (X11; Linux x86_64)'
};

export type PlatformKeyEvent = ['input' | 'down' | 'up', string, boolean]
  | ['active', string | null] | ['select', string] | ['change', string | undefined] | ['open', boolean];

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
      events: JSON.parse(output.textContent) as PlatformKeyEvent[]
    };
  });
}
