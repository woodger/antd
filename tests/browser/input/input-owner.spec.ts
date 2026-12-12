import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../../reference/ant-design-input-owner-reference.json' with { type: 'json' };

type EventLog = unknown[][];

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Reads the live editor and observed callback sequence. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>('#input-owner-fixture input[aria-label="Owner editor"]');
    return {
      owner: JSON.parse(document.getElementById('owner-state')?.textContent ?? 'null'),
      input: input && { text: input.value, focused: document.activeElement === input },
      events: JSON.parse(document.getElementById('owner-events')?.textContent ?? '[]') as EventLog
    };
  });
}

/** Reads the public observations that both libraries expose. */
async function readReactContract(page: Page) {
  const { events, ...state } = await snapshot(page);
  return {
    ...state, events: events.filter(([kind]) => kind !== 'binding' && kind !== 'value' && kind !== 'native-input')
  };
}

/** Replays real input, button, and focus actions and explicit IME boundaries. */
async function interact(page: Page, action: string) {
  const [kind, argument] = action.split(':', 2);
  const input = page.getByLabel('Owner editor', { exact: true });
  switch (kind) {
    case 'focus':
      await input.focus();
      break;
    case 'fill':
      await input.fill(argument);
      break;
    case 'press':
      await input.press(argument);
      break;
    case 'compose':
      await input.dispatchEvent('compositionstart');
      await input.fill(argument);
      await input.dispatchEvent('compositionend');
      break;
    case 'clear':
      await page.locator('#input-owner-fixture .ant-input-clear-icon').click();
      break;
    case 'search':
      await page.getByRole('button', { name: 'Find', exact: true }).click();
      break;
  }
}

for (const { scenario, frames } of reference.profiles) {
  test('Input completes the original action during ' + scenario.id, async ({ page }) => {
    await page.goto('/?fixture=input-owner&profile=' + scenario.id);

    for (const { action, errors, ...state } of frames) {
      await test.step(action, async () => {
        expect(errors).toEqual([]);
        await interact(page, action);
        await expect.poll(() => readReactContract(page)).toEqual(state);
      });
    }
  });
}

for (const { scenario, frames } of reference.observations) {
  test('Input.Search retains a string query during ' + scenario.id, async ({ page }) => {
    await page.goto('/?fixture=input-owner&profile=' + scenario.id);

    for (const { action, errors, events, input, owner } of frames) {
      expect(errors).toEqual([]);
      await interact(page, action);
      const expected = events.map(entry => {
        if (entry[0] !== 'search') return entry;

        expect(input).toBeNull();
        expect(entry.slice(3, 5)).toEqual(['undefined', null]);
        return [...entry.slice(0, 3), 'string', scenario.value, ...entry.slice(5)];
      });

      await expect.poll(() => readReactContract(page)).toEqual({ owner, input, events: expected });
    }
  });
}

test('Input keeps its change and native input callbacks when onValueChange replaces props', async ({ page }) => {
  await page.goto('/?fixture=input-owner&profile=input-changing-handler&phase=value');
  await interact(page, 'fill:other');

  await expect.poll(async () => (await snapshot(page)).events).toEqual([
    ['focus', 0, 'INPUT'], ['binding', 0, 'other'], ['value', 0, 'other'],
    ['change', 0, 'change', 'other', 'input', true, false, false], ['native-input', 0, 'input']
  ]);
});

test('Input completes the originating clear when the value binding unmounts it', async ({ page }) => {
  await page.goto('/?fixture=input-owner&profile=input-clear-change-unmounts&phase=binding');
  await interact(page, 'focus');
  await interact(page, 'clear');

  await expect.poll(async () => (await snapshot(page)).events).toEqual([
    ['focus', 0, 'INPUT'], ['binding', 0, ''], ['value', 0, ''],
    ['change', 0, 'click', '', 'click', true, false, false], ['clear', 0]
  ]);
  await expect(page.getByLabel('Owner editor', { exact: true })).toHaveCount(0);
});

test('Input.Search completes clear when onValueChange unmounts it', async ({ page }) => {
  await page.goto('/?fixture=input-owner&profile=search-clear-search-unmounts&phase=value');
  await interact(page, 'focus');
  await interact(page, 'clear');

  await expect.poll(async () => (await snapshot(page)).events).toEqual([
    ['focus', 0, 'INPUT'], ['binding', 0, ''], ['value', 0, ''],
    ['search', 0, 'clear', 'string', '', 'click', 'INPUT', false],
    ['change', 0, 'click', '', 'click', true, true, false], ['clear', 0]
  ]);
  await expect(page.getByLabel('Owner editor', { exact: true })).toHaveCount(0);
});

for (const [name, profile] of [
  ['Input', 'input-changing-handler'],
  ['Input.Search', 'search-pointer-search-survives-props-update']
]) {
  test(name + ' focuses and selects the original input after props replacement', async ({ page }) => {
    await page.goto('/?fixture=input-owner&profile=' + profile);
    const input = page.getByLabel('Owner editor', { exact: true });
    const original = await input.elementHandle();
    await interact(page, 'fill:updated');

    await page.getByRole('button', { name: 'Blur editor', exact: true }).dispatchEvent('click');
    await expect(input).not.toBeFocused();
    await page.getByRole('button', { name: 'Focus editor', exact: true }).dispatchEvent('click');
    await expect(input).toBeFocused();
    expect(await input.evaluate((node, before) => node === before, original)).toBe(true);
    expect(await input.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd]))
      .toEqual([0, 7]);
  });
}
