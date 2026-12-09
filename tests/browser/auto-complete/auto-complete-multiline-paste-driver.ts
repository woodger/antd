// Measures clipboard edits through the control and its public query callbacks.
import type { Page } from '@playwright/test';

type PasteProfile = {
  id: string;
  editor: 'default' | 'children' | 'component-input' | 'component-textarea';
  separators: 'none' | 'newline' | 'function';
  followup?: 'clear' | 'composition' | 'cancel' | 'replace';
};

export const autoCompletePasteProfiles: readonly PasteProfile[] = [
  { id: 'default-plain', editor: 'default', separators: 'none' },
  { id: 'default-newline', editor: 'default', separators: 'newline' },
  { id: 'default-clear', editor: 'default', separators: 'function', followup: 'clear' },
  { id: 'default-replace', editor: 'default', separators: 'function', followup: 'replace' },
  { id: 'authored-textarea', editor: 'children', separators: 'newline' },
  { id: 'authored-cancel', editor: 'children', separators: 'newline', followup: 'cancel' },
  { id: 'ancestor-cancel', editor: 'default', separators: 'newline', followup: 'cancel' },
  { id: 'component-input', editor: 'component-input', separators: 'newline' },
  { id: 'component-composition', editor: 'component-textarea', separators: 'function', followup: 'composition' }
];

/** Sends a real Chromium paste and reads the editor, callbacks, and popup after each action. */
export async function observeAutoCompletePaste(page: Page, profile: PasteProfile) {
  const editor = page.getByRole('combobox', { name: 'Paste query', exact: true });

  /** Waits for the editor's controlled writeback and the first popup render. */
  async function state() {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return editor.evaluate((input: HTMLInputElement | HTMLTextAreaElement) => {
      const output = document.getElementById('auto-complete-paste-events');
      return {
        value: input.value,
        tag: input.localName,
        focused: document.activeElement === input,
        open: input.getAttribute('aria-expanded') === 'true',
        leakedProp: input.hasAttribute('tokenseparators'),
        events: JSON.parse(output?.textContent ?? 'null') as (string | number | boolean | null)[][]
      };
    });
  }

  await page.context().grantPermissions(['clipboard-write', 'clipboard-read'], {
    origin: new URL(page.url()).origin
  });
  await editor.focus();
  if (profile.followup === 'composition') await editor.dispatchEvent('compositionstart');
  await page.evaluate(() => navigator.clipboard.writeText('alpha\r\nbeta\n'));
  await page.keyboard.press('Control+V');
  const event = profile.followup === 'cancel' ? 'paste' : 'search';
  await page.waitForFunction(name => document.querySelector('#auto-complete-paste-events')
    ?.textContent?.includes(`"${name}"`), event);
  const pasted = await state();

  if (profile.followup === 'clear') {
    await page.locator('.ant-select-clear, button[aria-label="Clear paste query"]').click();
  }
  else if (profile.followup === 'composition') {
    await editor.dispatchEvent('compositionend', { data: 'alpha\nbeta\n' });
    await page.keyboard.insertText('x');
  }
  else if (profile.followup === 'cancel') {
    await page.keyboard.insertText('alpha beta');
  }
  else {
    return { pasted, after: null };
  }

  return { pasted, after: await state() };
}
