import type { ElementHandle, Page } from '@playwright/test';
import observation from '../../reference/ant-design-picker-input-owner-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, locale: 'en-US', timezoneId: 'UTC' });
const fixedTime = new Date(observation.reference.time);
type Profile = typeof observation.react[number]['profile'];

/** Uses the same valid, incomplete, or erased draft as the React capture. */
function editText(profile: Profile) {
  if (profile.edit === 'partial' || profile.edit === 'restore') return '1';
  if (profile.edit.startsWith('erase')) return '';
  const date = profile.endpoint === 'end' ? '2024-06-24' : '2024-06-16';
  const clock = profile.endpoint === 'end' ? '20:34:45' : '15:34:45';
  if (profile.kind.startsWith('datetime')) return date + ' ' + clock;
  return /^(clock|time)/.test(profile.kind) ? clock : date;
}

/** Lets editor text, focus, and panel effects finish on the browser's normal frames. */
function drain(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
  });
}

/** Replays typing or a masked edit starting from a focused editor with a closed panel. */
async function editPicker(page: Page, profile: Profile) {
  await page.clock.setFixedTime(fixedTime);
  const query = new URLSearchParams({ scenario: 'input-owner', profile: JSON.stringify(profile) });
  await page.goto('/picker-selector.html?' + query);
  const selector = '#draft-' + (profile.endpoint ?? 'start');
  const editor = page.locator(selector);
  await expect(editor).toBeVisible();
  if (profile.textarea) {
    await expect(editor).toHaveJSProperty('localName', 'textarea');
  }

  await editor.focus();
  await drain(page);
  const initial = await editor.inputValue();
  const original = await editor.elementHandle();
  const text = editText(profile);
  if (profile.edit === 'paste') {
    await editor.evaluate((node, text) => {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      node.dispatchEvent(new ClipboardEvent('paste', {
        clipboardData: data, bubbles: true, cancelable: true
      }));
    }, text);
  }
  else if (profile.edit === 'segment') {
    await page.keyboard.press('Backspace');
  }
  else {
    await editor.fill(text);
  }

  if (profile.edit === 'restore') {
    await drain(page);
    await editor.fill(initial);
  }
  if (profile.edit === 'erase-commit') {
    await page.keyboard.press('Tab');
    await drain(page);
    await page.keyboard.press('Tab');
  }
  await drain(page);
  return { selector, original, initial };
}

/** Reads all public callbacks and the surviving editors after the input action. */
function readPicker(page: Page, selector: string, original: ElementHandle) {
  return page.evaluate(({ selector, original }) => {
    const root = document.querySelector('.draft-picker');
    const editors = root?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
    const popup = document.querySelector('[data-picker-popup]:not([hidden]):not([inert])');
    const ledger = document.getElementById('draft-events')?.textContent;
    const revision = document.getElementById('draft-revision')?.textContent;
    if (!ledger || revision == null) throw new Error('Missing picker draft output');

    return {
      events: JSON.parse(ledger) as unknown[][],
      revision: Number(revision),
      focus: document.activeElement?.id ?? '',
      open: Boolean(popup?.getClientRects().length),
      mounted: Boolean(root),
      sameEditor: document.querySelector(selector) === original,
      values: Array.from(editors ?? [], editor => editor.value)
    };
  }, { selector, original });
}

for (const { profile, initial, errors: _, ...reference } of observation.react) {
  const { kind, edit, reaction, endpoint, textarea, mask, allowEmpty } = profile;
  const name = [
    kind, edit, reaction, endpoint ?? 'start', textarea ? 'textarea' : 'input',
    mask ? 'mask' : 'plain', allowEmpty ? 'allow empty' : 'required'
  ].join(' / ');
  test(`Picker input follows the source for ${name}`, async ({ page }) => {
    const editor = await editPicker(page, profile);
    expect(editor.initial).toBe(initial);

    const native = observation.native.find(item => JSON.stringify(item.profile) === JSON.stringify(profile));
    const expected = native?.view ?? reference;
    await expect.poll(() => readPicker(page, editor.selector, editor.original)).toEqual(expected);
    if (!expected.mounted) {
      await expect(page.locator('.draft-picker')).toHaveCount(0);
      await expect(page.locator('[data-picker-popup]')).toHaveCount(0);
    }
  });
}
