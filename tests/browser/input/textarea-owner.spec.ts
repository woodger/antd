import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../../reference/ant-design-textarea-owner-reference.json' with { type: 'json' };

type EventLog = unknown[][];

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Waits for resize notifications and reads the public effects of the last action. */
async function snapshot(page: Page, sizing = false) {
  await page.evaluate(frames => new Promise(resolve => {
    function advance() {
      if (--frames === 0) resolve(undefined);
      else requestAnimationFrame(advance);
    }
    requestAnimationFrame(advance);
  }), sizing ? 5 : 2);
  return page.evaluate(sizing => {
    const editor = document.querySelector<HTMLTextAreaElement>('#textarea-owner-fixture textarea');
    const style = editor && sizing && getComputedStyle(editor);
    const events = document.getElementById('textarea-owner-events')?.textContent;
    return {
      owner: JSON.parse(document.getElementById('textarea-owner-state')?.textContent ?? 'null'),
      editor: editor && {
        value: editor.value,
        focused: document.activeElement === editor,
        selection: [editor.selectionStart, editor.selectionEnd],
        root: editor.closest('.owner-editor')?.tagName,
        size: style ? [editor.offsetWidth, editor.offsetHeight, style.resize] : null
      },
      events: JSON.parse(events ?? '[]') as EventLog
    };
  }, sizing);
}

/** Compares the callbacks shared with the upstream component. */
async function reactContract(page: Page, sizing: boolean) {
  const { events, ...state } = await snapshot(page, sizing);
  return {
    ...state,
    events: events.filter(([kind]) => kind !== 'binding' && kind !== 'value'
      && kind !== 'unmount-blur' && !String(kind).startsWith('native-'))
  };
}

/** Replays editing, native composition, and imperative focus without moving focus to the buttons. */
async function interact(page: Page, action: string) {
  const editor = page.getByLabel('Owner textarea', { exact: true });
  if (action.startsWith('fill:')) await editor.fill(action.slice(5));
  else if (action.startsWith('press:')) await editor.press(action.slice(6));
  else if (action === 'clear') await page.locator('.owner-editor .ant-input-clear-icon').click();
  else if (action === 'focus') await editor.focus();
  else if (action === 'click') await editor.click();
  else if (action === 'begin') await editor.dispatchEvent('compositionstart');
  else if (action === 'end') await editor.dispatchEvent('compositionend');
  else if (action === 'ime-enter') {
    await editor.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true });
  }
  else if (action === 'focus-ref') await page.getByRole('button', { name: 'Focus editor' }).dispatchEvent('click');
  else if (action === 'blur-ref') await page.getByRole('button', { name: 'Blur editor' }).dispatchEvent('click');
  else if (action === 'width') await page.getByRole('button', { name: 'Resize editor' }).dispatchEvent('click');
  else throw new Error(`Unknown TextArea action ${action}`);
}

for (const { scenario, initial, frames } of reference.profiles) {
  test('TextArea preserves the originating action during ' + scenario.id, async ({ page }) => {
    await page.goto('/?fixture=textarea-owner&profile=' + scenario.id);
    const sizing = Boolean(scenario.autosize);
    await expect.poll(() => reactContract(page, sizing)).toEqual(initial);
    const editor = page.getByLabel('Owner textarea', { exact: true });
    const original = await editor.elementHandle();

    for (const { action, ...frame } of frames) {
      await test.step(action, async () => {
        await interact(page, action);
        const preservesSelection = scenario.id === 'formatter-replaces-change-callback'
          && action === 'fill:abcde';
        if (preservesSelection) expect(frame.editor?.selection).toEqual([0, 0]);
        // Native selection survives the props update and is then clamped to the formatted value.
        const expected = preservesSelection && frame.editor
          ? { ...frame, editor: { ...frame.editor, selection: [3, 3] } }
          : frame;
        await expect.poll(() => reactContract(page, sizing)).toEqual(expected);
        if (frame.editor) {
          expect(await editor.evaluate((node, original) => node === original, original)).toBe(true);
        }
        if (sizing) {
          await expect(page.locator('textarea[name="hiddenTextarea"]'))
            .toHaveCount(frame.owner.mounted && frame.owner.autoSize ? 1 : 0);
        }
      });
    }
  });
}

for (const profile of ['plain-edits-through-repeated-props', 'wrapped-edits-through-repeated-props']) {
  test('TextArea keeps its registered Form root during ' + profile, async ({ page }) => {
    await page.goto('/?fixture=textarea-owner&form&profile=' + profile);
    const editor = page.getByLabel('Owner textarea', { exact: true });
    const readRef = page.getByRole('button', { name: 'Read form ref' });
    await readRef.click();
    await expect(page.locator('#textarea-owner-form-ref')).toHaveText('true');

    await editor.fill('replaced props');

    await readRef.click();
    await expect(page.locator('#textarea-owner-form-ref')).toHaveText('true');
    await page.getByRole('button', { name: 'Focus form field' }).click();
    await expect(editor).toBeFocused();
  });
}

test('TextArea keeps both bindings through a props update and releases them on unmount', async ({ page }) => {
  await page.goto('/?fixture=textarea-owner&refs&profile=wrapped-edits-through-repeated-props');
  const refs = page.locator('#textarea-owner-refs');
  await expect(refs).toHaveText('TEXTAREA:SPAN');

  await interact(page, 'fill:next');
  await expect(refs).toHaveText('TEXTAREA:SPAN');

  await page.getByRole('button', { name: 'Unmount editor' }).dispatchEvent('click');
  await expect(refs).toHaveText(':');
});

test('TextArea retains the original Svelte callbacks when onValueChange replaces props', async ({ page }) => {
  await page.goto('/?fixture=textarea-owner&profile=plain-edits-through-repeated-props&phase=value');
  await interact(page, 'fill:one');

  await expect.poll(async () => (await snapshot(page)).events).toEqual([
    ['focus', 0, 'TEXTAREA'], ['native-focus', 0, 'focus'], ['native-beforeinput', 0, 'beforeinput'],
    ['value', 0, 'one'],
    ['change', 0, 'change', 'one', 'input', true, false], ['native-input', 0, 'input']
  ]);
});

test('TextArea completes clear when the value binding unmounts the field', async ({ page }) => {
  await page.goto('/?fixture=textarea-owner&profile=clear-removes-editor-in-change&phase=binding');
  await interact(page, 'focus');
  await interact(page, 'clear');

  const { editor, events } = await snapshot(page);
  expect(editor).toBeNull();
  expect(events).toEqual([
    ['focus', 0, 'TEXTAREA'], ['native-focus', 0, 'focus'], ['binding', 0, ''],
    ['unmount-blur', 0, 'TEXTAREA'], ['native-blur', 0, 'blur'], ['value', 0, ''],
    ['change', 0, 'click', '', 'click', true, false], ['clear', 0]
  ]);
});

test('TextArea forwards native blur to the initiating handlers during removal', async ({ page }) => {
  await page.goto('/?fixture=textarea-owner&profile=change-removes-focused-editor');
  await interact(page, 'fill:one');

  await expect.poll(async () => (await snapshot(page)).events).toEqual([
    ['focus', 0, 'TEXTAREA'], ['native-focus', 0, 'focus'], ['native-beforeinput', 0, 'beforeinput'],
    ['value', 0, 'one'],
    ['change', 0, 'change', 'one', 'input', true, false],
    ['unmount-blur', 0, 'TEXTAREA'], ['native-blur', 0, 'blur'], ['native-input', 0, 'input']
  ]);
});

test('TextArea forwards every native input from a multiline insertion and reports one change', async ({ page }) => {
  await page.goto('/?fixture=textarea-owner&profile=plain-edits-through-repeated-props');
  const editor = page.getByLabel('Owner textarea', { exact: true });
  await editor.evaluate(element => {
    let count = 0;
    element.addEventListener('input', () => { element.dataset.nativeInputs = String(++count); });
  });

  await interact(page, 'fill:first\nline');

  const observed = Number(await editor.getAttribute('data-native-inputs'));
  const { events } = await snapshot(page);
  expect(observed).toBeGreaterThan(0);
  expect(events.filter(([kind]) => kind === 'native-input')).toHaveLength(observed);
  const valueEvents = events.filter(([kind]) => kind === 'value');
  expect(valueEvents).toHaveLength(observed);
  expect(valueEvents.map(([, , value]) => value)).toEqual(Array(observed).fill('first\nline'));
  expect(events.filter(([kind]) => kind === 'change')).toEqual([
    ['change', 0, 'change', 'first\nline', 'input', true, false]
  ]);
});

test('TextArea reports each new attempt to edit an unchanged bound value', async ({ page }) => {
  await page.goto('/?fixture=textarea-owner&profile=controlled-rejection-after-props-spread');
  const editor = page.getByLabel('Owner textarea', { exact: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    await interact(page, 'fill:first\nline');
    await expect(editor).toHaveValue('seed');
  }

  const { events } = await snapshot(page);
  expect(events.filter(([kind]) => kind === 'native-beforeinput')).toHaveLength(2);
  expect(events.filter(([kind]) => kind === 'change')).toEqual([
    ['change', 0, 'change', 'first\nline', 'input', true, false],
    ['change', 1, 'change', 'first\nline', 'input', true, false]
  ]);
});
