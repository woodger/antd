import type { Locator, Page } from '@playwright/test';
import observation from '../../reference/ant-design-cascader-token-search-observation.json'
  with { type: 'json' };
import { test, expect } from '../test';

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

/** Mount the packaged selector and wait for the field before driving browser input. */
async function openFixture(page: Page, kind: string) {
  await page.goto('/cascader-token-search.html?' + new URLSearchParams({ kind }));
  const editor = page.locator('#token-input');
  await editor.waitFor();
  return editor;
}

/** Read real editor state and the callbacks observed by its owner. */
function snapshot(editor: Locator) {
  return editor.evaluate(node => ({
    value: node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement ? node.value : null,
    open: node.getAttribute('aria-expanded') === 'true',
    focused: node === document.activeElement,
    events: JSON.parse(document.getElementById('token-events')?.textContent ?? '[]') as unknown[][],
    splits: JSON.parse(document.getElementById('token-splits')?.textContent ?? '[]') as string[]
  }));
}

/** Reproduce clipboard data separately from the text inserted by the browser. */
async function paste(editor: Locator, textarea: boolean) {
  await editor.evaluate(node => {
    const data = new DataTransfer();
    data.setData('text', 'Alpha\r\nBeta');
    const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true });
    node.dispatchEvent(event);
  });
  await editor.fill(textarea ? 'Alpha\nBeta' : 'Alpha Beta');
}

/** Drive the input, focus, and composition operations from the independent trace. */
async function act(page: Page, editor: Locator, kind: string, action: string) {
  switch (action) {
    case 'open':
      return editor.click();
    case 'ordinary':
      return editor.fill(kind === 'controlled-query' ? 'Bet' : 'Al');
    case 'split':
    case 'composition-input':
      return editor.fill('Alpha,Beta');
    case 'only-separator':
      return editor.fill(',');
    case 'ordinary-after-split':
      return editor.fill('Bet');
    case 'outside':
      return page.locator('#outside').click();
    case 'composition-start':
      return editor.dispatchEvent('compositionstart', { data: '' });
    case 'composition-end':
      return editor.dispatchEvent('compositionend', { data: 'Alpha,Beta' });
    case 'newline-paste':
      return paste(editor, kind === 'paste-textarea');
    case 'ordinary-after-paste':
      return editor.fill('Beta');
    default:
      throw new Error('Unknown token search action ' + action);
  }
}

for (const { kind, frames } of observation.react) {
  test(`Cascader matches Ant Design token search in ${kind}`, async ({ page }) => {
    const editor = await openFixture(page, kind);
    const original = await editor.elementHandle();
    const events: unknown[][] = [];
    const splits: string[] = [];

    for (const { action, events: stepEvents, splits: stepSplits, ...frame } of frames) {
      if (action !== 'mount') await act(page, editor, kind, action);

      events.push(...stepEvents);
      splits.push(...stepSplits);
      await expect.poll(() => snapshot(editor), { message: action }).toEqual({
        ...frame, events, splits
      });
      expect(await editor.evaluate((node, initial) => node === initial, original)).toBe(true);
      if (action === 'mount') await editor.focus();
    }
  });
}

test('a newer query keeps the list open after a separator in the same task', async ({ page }) => {
  const editor = await openFixture(page, 'single');
  await editor.fill('Al');

  await editor.evaluate(node => {
    if (!(node instanceof HTMLInputElement)) throw new Error('Expected the standard editor');

    for (const text of ['Alpha,Beta', 'Bet']) {
      node.value = text;
      const event = new InputEvent('input', { bubbles: true });
      node.dispatchEvent(event);
    }
  });

  await expect.poll(() => snapshot(editor)).toEqual({
    value: 'Bet', open: true, focused: true, splits: [],
    events: [['search', 'Al'], ['open', true], ['search', ''], ['search', 'Bet']]
  });
});

test('unmount from onSearch releases the pending token close', async ({ page }) => {
  const editor = await openFixture(page, 'unmount-on-split');
  await editor.fill('Al');

  await editor.fill('Alpha,Beta');

  await expect(editor).toHaveCount(0);
  await expect(page.locator('.ant-cascader-dropdown')).toHaveCount(0);
  await expect(page.locator('#token-events')).toHaveText(JSON.stringify([
    ['search', 'Al'], ['open', true], ['search', '']
  ]));
});
