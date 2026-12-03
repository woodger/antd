import type { Locator, Page } from '@playwright/test';
import reference from '../../reference/ant-design-cascader-control-events-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

/** Mount the built package and identify the editor, owned popup and first option. */
async function load(page: Page, profile: string) {
  await page.goto('/cascader-control-events.html?' + new URLSearchParams({ profile }));
  const field = page.locator(profile.startsWith('children') || profile === 'programmatic-trigger'
    ? '#custom-trigger' : '#cascader-field');
  const popup = page.locator('.ant-cascader-dropdown:popover-open');
  const option = popup.locator('.ant-cascader-menu-item-content').first();
  await field.waitFor();
  return { field, popup, option };
}

/** Read the captured calls without depending on the render frame between native events. */
async function calls(page: Page) {
  const text = await page.locator('#control-events').textContent();
  return JSON.parse(text ?? '[]') as unknown[][];
}

/** Only project the known native DOM and keyboard differences in the React traces. */
function nativeFrame(kind: string, action: string, frame: readonly unknown[][]) {
  const entries = frame.map(entry => [...entry]);
  for (const entry of entries) {
    if (entry[0] === 'mouse-down' && entry[1] === 'div') {
      entry[1] = 'popup';
      entry[2] = 'span';
    }
    if (entry[0] === 'key-down' && (entry[3] === 'ArrowDown' && kind !== 'editor'
      || entry[3] === 'Escape' && kind === 'children')) {
      entry[4] = true;
    }
  }
  if (kind === 'children' && action === 'arrow') entries.unshift(['open', true]);
  if (kind === 'children' && action === 'escape') entries.unshift(['open', false]);
  return entries;
}

/** Drive the measured sequence through actual Chromium focus, keyboard and click events. */
async function act(action: string, field: Locator, option: Locator) {
  switch (action) {
    case 'focus':
      return field.focus();
    case 'arrow':
      return field.press('ArrowDown');
    case 'click-trigger':
      return field.click();
    case 'click-option':
      return option.click();
    case 'escape':
      return field.press('Escape');
    default:
      throw new Error('Unknown Cascader control action ' + action);
  }
}

for (const { kind, steps } of reference.react) {
  test(`reports the selector control sequence for ${kind}`, async ({ page }) => {
    const { field, option } = await load(page, kind);
    const expected: unknown[][] = [];

    for (const [action, frame] of Object.entries(steps)) {
      await act(action, field, option);

      expected.push(...nativeFrame(kind, action, frame ?? []));
      await expect.poll(() => calls(page), { message: action }).toEqual(expected);
    }
    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute('aria-expanded', 'false');
  });
}

test('reports physical press before release and honors a rejected controlled opening', async ({ page }) => {
  const { field } = await load(page, 'controlled');
  await field.hover();

  await page.mouse.down();

  await expect.poll(() => calls(page)).toEqual([
    ['open', true],
    ['mouse-down', 'selector', 'input', null, false]
  ]);
  await expect(field).toHaveAttribute('aria-expanded', 'false');

  await page.mouse.up();

  await expect.poll(() => calls(page)).toEqual([
    ['open', true],
    ['mouse-down', 'selector', 'input', null, false],
    ['click', 'selector', 'input', null, false]
  ]);
  await expect(field).toBeFocused();
});

test('toggles a readonly selector once per mouse gesture', async ({ page }) => {
  const { field } = await load(page, 'readonly');

  await field.click();
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  await field.click();

  await expect.poll(() => calls(page)).toEqual([
    ['open', true],
    ['mouse-down', 'selector', 'input', null, false],
    ['click', 'selector', 'input', null, false],
    ['open', false],
    ['mouse-down', 'selector', 'input', null, false],
    ['click', 'selector', 'input', null, false]
  ]);
  await expect(field).toHaveAttribute('aria-expanded', 'false');
});

test('keeps native click veto and delivers both kinds of key event with their own targets', async ({ page }) => {
  const { field } = await load(page, 'veto');

  await field.click();
  await field.press('ArrowDown');

  await expect.poll(() => calls(page)).toEqual([
    ['native-mouse-down', 'selector', 'input', null, false],
    ['mouse-down', 'selector', 'input', null, false],
    ['native-click', 'selector', 'input', null, true],
    ['click', 'selector', 'input', null, true],
    ['input-key-down', 'input', 'input', 'ArrowDown', true],
    ['key-down', 'selector', 'input', 'ArrowDown', true],
    ['native-key-up', 'input', 'input', 'ArrowDown', false],
    ['key-up', 'selector', 'input', 'ArrowDown', false]
  ]);
  await expect(field).toHaveAttribute('aria-expanded', 'false');
});

test('reports Escape before closing and keeps it within the selector', async ({ page }) => {
  const { field } = await load(page, 'native');
  await page.locator('#mount').evaluate(root => {
    root.addEventListener('keydown', event => {
      if (event instanceof KeyboardEvent && event.key === 'Escape') {
        root.setAttribute('data-escaped', '');
      }
    });
  });
  await field.press('ArrowDown');
  const previous = await calls(page);

  await field.press('Escape');

  const expected = [
    ['input-key-down', 'input', 'input', 'Escape', false],
    ['native-key-down', 'input', 'input', 'Escape', true],
    ['key-down', 'selector', 'input', 'Escape', true]
  ];
  await expect.poll(async () => (await calls(page)).slice(previous.length, previous.length + 3))
    .toEqual(expected);
  await expect(field).toHaveAttribute('aria-expanded', 'false');
  const afterEscape = (await calls(page)).slice(previous.length + 3);
  expect(afterEscape).toContainEqual(['open', false]);
  expect(afterEscape).toContainEqual(['key-up', 'selector', 'input', 'Escape', false]);
  await expect(page.locator('#mount')).not.toHaveAttribute('data-escaped', '');
  await expect(field).toBeFocused();
});

test('delivers one clear click on the selector and keeps Enter out of onKeyDown', async ({ page }) => {
  const { field } = await load(page, 'clear');
  const clear = page.locator('.control-owner .ant-select-clear');
  await clear.focus();

  await page.keyboard.press('Enter');

  await expect.poll(() => calls(page)).toEqual([
    ['change', null],
    ['click', 'selector', 'button', null, false],
    ['key-up', 'selector', 'input', 'Enter', false]
  ]);
  await expect(field).toBeFocused();
});

test('keeps the programmatic trigger callback callable without an event', async ({ page }) => {
  const { field, option } = await load(page, 'programmatic-trigger');

  await field.click();

  await expect(option).toBeVisible();
  await expect.poll(() => calls(page)).toEqual([
    ['open', true],
    ['own-click', 'button', 'button', null, false]
  ]);
});

test('keeps a nested popup click out of the custom trigger callback', async ({ page }) => {
  const { field, option, popup } = await load(page, 'children-nested');
  await field.click();
  await expect(popup).toBeVisible();
  expect(await field.locator('.ant-cascader-dropdown').count()).toBe(1);
  const before = await calls(page);

  await option.click();

  await expect.poll(async () => (await calls(page)).slice(before.length)).toEqual([
    ['mouse-down', 'popup', 'span', null, true],
    ['change', ['choice']],
    ['open', false],
    ['own-click', 'button', 'span', null, false]
  ]);
  await expect(field).toHaveAttribute('aria-expanded', 'false');
});

test('lets authored popup content take focus when it stops mousedown', async ({ page }) => {
  const { field } = await load(page, 'popup-content');
  await field.press('ArrowDown');
  const previous = await calls(page);
  const button = page.locator('#popup-button');

  await button.click();

  await expect(button).toBeFocused();
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(async () => (await calls(page)).slice(previous.length))
    .toEqual([['popup-click', 'button', 'button', null, false]]);
});

test('updates the mousedown callback while the popup is open', async ({ page }) => {
  const { field, option } = await load(page, 'default');
  const listener = page.locator('#listener');
  await field.press('ArrowDown');
  const before = await calls(page);

  await listener.dispatchEvent('click');
  await option.click();

  await expect.poll(async () => (await calls(page)).slice(before.length)).toEqual([
    ['change', ['choice']],
    ['open', false]
  ]);
  await expect(field).toBeFocused();
  await field.press('ArrowDown');
  const reopened = await calls(page);

  await listener.dispatchEvent('click');
  await option.click();

  await expect.poll(async () => (await calls(page)).slice(reopened.length)).toEqual([
    ['mouse-down', 'popup', 'span', null, true],
    ['change', ['choice']],
    ['open', false]
  ]);
  await expect(field).toBeFocused();
});

test.describe('touch-generated mouse events', () => {
  test.use({ hasTouch: true });

  test('reports the option press before selection and preserves the editor focus', async ({ page }) => {
    const { field, option } = await load(page, 'default');
    await field.tap();
    const previous = await calls(page);

    await option.tap();

    await expect.poll(async () => (await calls(page)).slice(previous.length)).toEqual([
      ['mouse-down', 'popup', 'span', null, true],
      ['change', ['choice']],
      ['open', false]
    ]);
    await expect(field).toBeFocused();
  });
});
