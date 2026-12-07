import type { Locator, Page } from '@playwright/test';

export const contentFields = ['select', 'auto-complete', 'cascader', 'tree-select'] as const;
export const contentProfiles = [
  'background', 'without-callback', 'replacement', 'button', 'nested-button', 'nested-editor',
  'focus-return', 'multiple-button', 'stopped-button', 'touch-button'
] as const;
// Both options match the query so clearing it does not move the authored click target.
export const contentOptions = [{ value: 'alpha', label: 'Alpha' }, { value: 'alpine', label: 'Alpine' }];
export const contentTree = contentOptions.map(({ value, label }) => ({ value, title: label }));

export type ContentField = (typeof contentFields)[number];
export type ContentProfile = (typeof contentProfiles)[number];

/** Reads the search text, real focus, and open state after the native event and close task. */
async function frame(editor: Locator) {
  return editor.evaluate(async node => {
    await new Promise<void>(resolve => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        channel.port2.close();
        resolve();
      };
      channel.port2.postMessage(null);
    });
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

    if (!(node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement)) {
      throw new Error('Missing the popup content editor');
    }
    const doc = node.ownerDocument;
    const active = doc.activeElement;
    const popup = doc.querySelector('.content-probe-popup');
    return {
      active: active === node ? 'editor' : active?.id || active?.localName,
      text: node.value,
      expanded: node.getAttribute('aria-expanded') === 'true',
      popup: Boolean(popup?.getClientRects().length),
      events: JSON.parse(doc.getElementById('content-events')?.textContent ?? '[]') as unknown[][]
    };
  });
}

/** Returns focus to an authored control before the popup's queued blur close. */
async function returnToPopup(button: Locator) {
  await button.evaluate(async node => {
    const outside = node.ownerDocument.getElementById('content-outside');
    if (!(node instanceof HTMLElement) || !outside) {
      throw new Error('Missing the popup and outside controls');
    }
    outside.focus();
    await Promise.resolve();
    node.focus();
  });
}

/** Exercises native focus and callbacks for authored popup content and the next outside action. */
export async function observePopupContent(page: Page, profile: ContentProfile) {
  const editor = page.getByRole('combobox');
  const background = page.locator('#content-background');
  const button = page.locator('#content-button');
  const outside = page.locator('#content-outside');
  if (profile === 'stopped-button') {
    await editor.press('ArrowDown');
  }
  else {
    await page.locator('.content-probe-selector').click();
  }
  await page.keyboard.type('Al');
  await background.waitFor();

  const before = await frame(editor);
  if (before.active !== 'editor' || before.text !== 'Al' || !before.expanded || !before.popup) {
    throw new Error(`${profile}: expected the focused editor and visible popup with a query`);
  }

  const actions: [string, () => Promise<void>][] = [
    ['button', () => profile === 'touch-button' ? button.tap() : button.click()]
  ];
  if (profile === 'background' || profile === 'without-callback' || profile === 'replacement') {
    actions.unshift(['background', () => background.click()]);
    actions.push(['background-from-button', () => background.click()], ['outside-press', () => outside.click()]);
  }
  else {
    if (profile === 'focus-return') {
      actions.push(['focus-return', () => returnToPopup(button)]);
    }
    actions.push(['outside-focus', () => outside.focus()]);
  }

  const frames: Record<string, Awaited<ReturnType<typeof frame>>> = {};
  let eventCount = before.events.length;
  for (const [action, run] of actions) {
    await run();
    const state = await frame(editor);
    frames[action] = { ...state, events: state.events.slice(eventCount) };
    eventCount = state.events.length;
    if (!state.expanded) break;
  }
  return frames;
}

/** Checks the editor's targets and selection with authored content in place of the menu. */
export async function observeReplacementKeyboard(page: Page) {
  const editor = page.getByRole('combobox');
  await editor.click();
  await page.locator('#content-background').waitFor();
  await editor.press('ArrowDown');
  const targets = await editor.evaluate(node => {
    const doc = node.ownerDocument;
    const controls = node.getAttribute('aria-controls');
    const active = node.getAttribute('aria-activedescendant');
    return {
      controls: Boolean(controls && doc.getElementById(controls)),
      active: Boolean(active && doc.getElementById(active))
    };
  });

  await editor.press('Enter');
  const state = await frame(editor);

  return { targets, expanded: state.expanded, focused: state.active === 'editor',
    changes: state.events.filter(event => event[0] === 'change') };
}
