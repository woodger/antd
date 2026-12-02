import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../../reference/ant-design-input-otp-owner-reference.json' with { type: 'json' };

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Reads the cells and callbacks after the input has had time to restore selection. */
async function snapshot(page: Page, includeBlur = false) {
  await page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  return page.evaluate(includeBlur => {
    const group = document.querySelector('[aria-label="Owner code"]');
    const inputs = Array.from(group?.querySelectorAll('input') ?? []);
    const focused = inputs.findIndex(input => input === document.activeElement);
    const active = inputs[focused];
    const eventLog = document.getElementById('otp-owner-events')?.textContent;
    const events: unknown[][] = JSON.parse(eventLog ?? '[]');
    return {
      owner: JSON.parse(document.getElementById('otp-owner-state')?.textContent ?? 'null'),
      cells: inputs.map(input => input.value),
      rootRef: document.getElementById('otp-owner-ref')?.textContent === 'true',
      focused: active ? focused : null,
      selection: active ? [active.selectionStart, active.selectionEnd] : null,
      events: includeBlur ? events : events.filter(([kind]) => kind !== 'blur')
    };
  }, includeBlur);
}

/** Replays native edits, arrow keys, focus and the public group ref. */
async function interact(page: Page, action: string) {
  const [kind, index, argument] = action.split(':', 3);
  const input = page.getByLabel(`OTP Input ${Number(index) + 1}`, { exact: true });
  if (kind === 'focus') await input.focus();
  else if (kind === 'fill') await input.fill(argument);
  else if (kind === 'type') {
    await input.focus();
    await page.keyboard.type(argument);
  }
  else if (kind === 'press') await input.press(argument);
  else if (kind === 'focus-ref') await page.getByRole('button', { name: 'Focus OTP' }).dispatchEvent('click');
  else if (kind === 'blur-ref') await page.getByRole('button', { name: 'Blur OTP' }).dispatchEvent('click');
  else throw new Error(`Unknown OTP action ${action}`);
}

for (const { scenario, initial, frames } of reference.profiles) {
  test('InputOTP preserves the current edit during ' + scenario.id, async ({ page }) => {
    await page.goto('/?fixture=input-otp-owner&profile=' + scenario.id);
    await expect.poll(() => snapshot(page)).toEqual(initial);
    const group = page.getByRole('group', { name: 'Owner code', exact: true });
    const originalRoot = await group.elementHandle();

    for (const { action, ...state } of frames) {
      await test.step(action, async () => {
        await interact(page, action);
        await expect.poll(() => snapshot(page)).toEqual(state);
        if (state.owner.mounted) {
          expect(await group.evaluate((node, before) => node === before, originalRoot)).toBe(true);
        }
      });
    }
  });
}

test('InputOTP keeps its registered Form ref after replacing props', async ({ page }) => {
  await page.goto('/?fixture=input-otp-owner&profile=complete-with-new-callbacks&form');
  const group = page.getByRole('group', { name: 'Owner code', exact: true });
  const first = group.locator('input').first();
  const readRef = page.getByRole('button', { name: 'Read form ref' });
  await readRef.click();
  await expect(page.locator('#otp-owner-form-ref')).toHaveText('true');

  await first.fill('123');

  await readRef.click();
  await expect(page.locator('#otp-owner-form-ref')).toHaveText('true');
  await page.getByRole('button', { name: 'Focus form field' }).click();
  await expect(first).toBeFocused();
});

test('InputOTP dispatches the focused cell blur when onInput removes the group', async ({ page }) => {
  await page.goto('/?fixture=input-otp-owner&profile=complete-while-input-unmounts');

  await interact(page, 'fill:0:123');

  await expect.poll(async () => (await snapshot(page, true)).events).toEqual([
    ['focus', 0, 0, true], ['input', 0, ['1', '2', '3']], ['blur', 0, 0], ['change', 0, '123']
  ]);
});
