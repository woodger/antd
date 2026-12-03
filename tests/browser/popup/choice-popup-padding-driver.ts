import type { Locator, Page } from '@playwright/test';

export const paddingFields = ['select', 'auto-complete', 'cascader'] as const;
export const paddingProfiles = [
  'default', 'without-callback', 'nested', 'replacement-editor', 'controlled', 'unfocused', 'return-focus'
] as const;
export const paddingOptions = [{ value: 'alpha', label: 'Alpha' }, { value: 'beta', label: 'Beta' }];

export type PaddingField = (typeof paddingFields)[number];
export type PaddingProfile = (typeof paddingProfiles)[number];

/** Reads the actual editor focus, ARIA open state, and public event log. */
function snapshot(editor: Locator) {
  return editor.evaluate(node => {
    const doc = node.ownerDocument;
    const active = doc.activeElement;
    const popup = doc.querySelector('.padding-probe-popup');
    const events = doc.getElementById('padding-events')?.textContent ?? '[]';
    return {
      active: active === node ? 'editor' : active?.id || active?.localName,
      expanded: node.getAttribute('aria-expanded') === 'true',
      popup: Boolean(popup?.getClientRects().length),
      events: JSON.parse(events) as unknown[][]
    };
  });
}

/** Uses a real pointer and checks that the hit is the outer shell rather than menu content. */
async function pressPadding(page: Page, popup: Locator) {
  const point = await popup.evaluate(node => {
    const bounds = node.getBoundingClientRect();
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + 1;
    if (node.ownerDocument.elementFromPoint(x, y) !== node) {
      throw new Error('Pointer must hit the outer popup padding');
    }
    return { x, y };
  });
  await page.mouse.click(point.x, point.y);
}

/** Returns focus from the native focusout before a posted close task can run. */
async function refocusOnBlur(editor: Locator) {
  await editor.evaluate(node => {
    if (!(node instanceof HTMLElement)) {
      throw new Error('Missing the popup padding editor');
    }
    node.ownerDocument.addEventListener('focusout', () => {
      queueMicrotask(() => node.focus());
    }, { once: true });
  });
}

/** Waits through the close task and its DOM updates before reading the final state. */
async function settle(page: Page) {
  await page.evaluate(async () => {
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
  });
}

/** Replays the same focus and padding actions against either implementation. */
export async function observePopupPadding(page: Page, profile: PaddingProfile) {
  const editor = page.getByRole('combobox');
  const popup = page.locator('.padding-probe-popup');
  if (profile === 'unfocused') {
    await page.locator('#padding-outside').focus();
  }
  else if (profile === 'controlled') {
    await editor.focus();
  }
  else {
    await page.locator('.padding-probe-selector').click();
  }
  await popup.waitFor();

  const before = await snapshot(editor);
  const startingFocus = profile === 'unfocused' ? 'padding-outside' : 'editor';
  if (!before.expanded || before.active !== startingFocus) {
    throw new Error(`${profile}: expected an open popup and focus on ${startingFocus}`);
  }
  if (profile === 'return-focus') {
    await refocusOnBlur(editor);
  }
  await pressPadding(page, popup);

  await settle(page);
  const after = await snapshot(editor);
  return { ...after, events: after.events.slice(before.events.length) };
}
