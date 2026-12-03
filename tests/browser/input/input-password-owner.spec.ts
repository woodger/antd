import type { ElementHandle, Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../../reference/ant-design-input-password-owner-reference.json' with { type: 'json' };

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Reads the editor, form and callbacks after the hidden value attribute has settled. */
async function snapshot(page: Page, original: ElementHandle<HTMLElement | SVGElement> | null = null) {
  await page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  return page.evaluate(original => {
    const section = document.getElementById('password-owner-fixture');
    const input = section?.querySelector('input');
    const toggle = section?.querySelector<HTMLElement>('.ant-input-password-icon');
    const model = document.getElementById('password-owner-state')?.textContent;
    const owner = JSON.parse(model ?? 'null');
    const eventLog = document.getElementById('password-owner-events')?.textContent;
    const refs = document.getElementById('password-owner-refs')?.textContent?.split(':');
    const form = input?.form ? new FormData(input.form) : undefined;
    return {
      owner,
      editor: input ? {
        type: input.type,
        text: input.value,
        attribute: input.getAttribute('value'),
        disabled: input.disabled,
        focused: input === document.activeElement,
        selection: [input.selectionStart, input.selectionEnd, input.selectionDirection],
        formData: form?.get(input.name),
        leafRef: refs?.[0] === 'true',
        rootRef: refs?.[1] === 'true'
      } : null,
      toggle: toggle ? {
        focused: toggle === document.activeElement,
        pressed: toggle.getAttribute('aria-pressed'),
        disabled: toggle.getAttribute('aria-disabled'),
        tab: toggle.tabIndex,
        label: toggle.getAttribute('aria-label')
      } : null,
      detachedAttribute: !owner?.mounted && original ? original.getAttribute('value') : null,
      events: JSON.parse(eventLog ?? '[]') as unknown[][]
    };
  }, original);
}

/** Keeps range direction and compares collapsed carets by position. */
function comparable<T extends { editor: { selection: unknown[]; } | null; events: unknown[][]; }>(state: T) {
  const events = state.events.filter(([kind]) => kind !== 'unmount-blur');
  const editor = state.editor;
  if (!editor) return { ...state, events };

  const [start, end, direction] = editor.selection;
  const selection = start === end ? [start, end] : [start, end, direction];
  return { ...state, editor: { ...editor, selection }, events };
}

/** Replays the real visibility interactions and native form reset. */
async function interact(page: Page, action: string) {
  const input = page.getByLabel('Owner password', { exact: true });
  const toggle = page.locator('.owner-password .ant-input-password-icon');
  const buttons: Record<string, string> = {
    'focus-ref': 'Focus editor',
    'blur-ref': 'Blur editor',
    range: 'Set range',
    'toggle-off': 'Hide toggle',
    release: 'Release visibility',
    replace: 'Replace value'
  };

  if (action === 'click') await toggle.click();
  else if (action === 'dispatch-click') await toggle.dispatchEvent('click');
  else if (action === 'hover') await toggle.hover();
  else if (action === 'leave') await page.getByRole('button', { name: 'Set range' }).hover();
  else if (action.startsWith('key:')) await toggle.press(action.slice(4));
  else if (action === 'repeat-key') {
    await toggle.dispatchEvent('keydown', { key: 'Enter', repeat: true });
  }
  else if (action.startsWith('fill:')) await input.fill(action.slice(5));
  else if (action === 'reset') await input.evaluate((node: HTMLInputElement) => node.form?.reset());
  else if (buttons[action]) await page.getByRole('button', { name: buttons[action] }).dispatchEvent('click');
  else throw new Error(`Unknown password action ${action}`);
}

for (const { scenario, initial, frames } of reference.profiles) {
  if (scenario.id === 'external-value-while-hidden') continue;

  test('InputPassword preserves the source action during ' + scenario.id, async ({ page }) => {
    await page.goto('/?fixture=input-password-owner&profile=' + scenario.id);
    const input = page.getByLabel('Owner password', { exact: true });
    const original = await input.elementHandle();
    await expect.poll(async () => comparable(await snapshot(page))).toEqual(comparable(initial));

    for (const { action, ...frame } of frames) {
      await test.step(action, async () => {
        await interact(page, action);
        // The Svelte editor keeps the hidden value attribute absent through owner rerenders.
        const expected = frame.editor?.type === 'password'
          ? { ...frame, editor: { ...frame.editor, attribute: null } }
          : frame;
        await expect.poll(async () => comparable(await snapshot(page, original)))
          .toEqual(comparable(expected));
        if (frame.editor) {
          expect(await input.evaluate((node, before) => node === before, original)).toBe(true);
        }
      });
    }
  });
}

test('InputPassword keeps a hidden controlled replacement out of the value attribute', async ({ page }) => {
  const profile = reference.profiles.find(entry => entry.scenario.id === 'external-value-while-hidden');
  expect(profile?.frames[0].editor?.attribute).toBe('updated');
  expect(profile?.frames[1].editor?.formData).toBe('updated');

  await page.goto('/?fixture=input-password-owner&profile=external-value-while-hidden');
  await interact(page, 'replace');

  await expect.poll(async () => (await snapshot(page)).editor).toMatchObject({
    type: 'password', text: 'updated', attribute: null, formData: 'updated'
  });

  await interact(page, 'reset');

  const state = await snapshot(page);
  expect(state.editor).toMatchObject({ type: 'password', text: '', attribute: null, formData: '' });
  expect(state.owner.model).toBe('updated');
  expect(state.events).toEqual([]);
});

test('Input respects a suffix click that stops propagation before the wrapper focuses it', async ({ page }) => {
  await page.goto('/?fixture=input-password-owner&suffix');
  await page.getByRole('button', { name: 'Stop suffix click' }).click();

  const state = await snapshot(page);
  expect(state.events).toEqual([['suffix']]);
  expect(state.editor?.focused).toBe(false);
});
