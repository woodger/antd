import type { Page } from '@playwright/test';
import observation from '../../reference/ant-design-select-controlled-value-observation.json'
  with { type: 'json' };
import { actControlledSelect, observeControlledSelect, selectControlledProfiles,
  type ControlledValue } from '../select-controlled-value';
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

const fixture = '/?fixture=select-controlled-value&sample=';

/** Читает значения, которые форма отправит для принятого выбора. */
function formValues(page: Page) {
  return page.locator('#select-controlled-value-fixture').evaluate((form: HTMLFormElement) => {
    const data = new FormData(form);
    return data.getAll('choice');
  });
}

/** Svelte сериализует ключи из принятого владельцем значения, включая 0 и пустую строку. */
function expectedFormValues(value: ControlledValue, multiple: boolean) {
  const values = Array.isArray(value) ? value : value == null ? [] : [value];
  const keys = values.map(item => typeof item === 'object' ? item.value : item);
  return multiple ? keys.map(String) : [String(keys[0] ?? '')];
}

for (const { id, initial, frames } of observation.cases) {
  test(`Select renders the owner's value for ${id}`, async ({ page }) => {
    const profile = selectControlledProfiles.find(item => item.id === id);
    if (!profile) throw new Error(`Unknown controlled Select profile ${id}`);

    await page.goto(fixture + id);
    const editor = page.getByRole('combobox');
    const node = await editor.elementHandle();

    try {
      await expect.poll(() => page.evaluate(observeControlledSelect)).toEqual(initial);
      await expect.poll(() => formValues(page)).toEqual(expectedFormValues(initial.owner, Boolean(profile.mode)));
      expect(frames.map(frame => frame.action)).toEqual(profile.actions);

      for (const [index, action] of profile.actions.entries()) {
        const { state } = frames[index];
        await actControlledSelect(page, action);

        await expect.poll(() => page.evaluate(observeControlledSelect), { message: action }).toEqual(state);
        const submitted = expectedFormValues(state.owner, Boolean(profile.mode));
        await expect.poll(() => formValues(page)).toEqual(submitted);
        const sameEditor = await editor.evaluate((current, original) => current === original, node);
        expect(sameEditor).toBe(true);
      }
    }
    finally {
      await node.dispose();
    }
  });
}

test('Select discards a rejected choice when the owner releases value', async ({ page }) => {
  await page.goto(fixture + 'single-zero');
  await actControlledSelect(page, 'choose-beta');

  await expect.poll(() => formValues(page)).toEqual(['0']);
  await page.locator('#controlled-value-release').click();

  await expect.poll(() => page.evaluate(observeControlledSelect)).toEqual({
    labels: [], selected: null, owner: null, events: [['change', 'b'], ['select', 'b']]
  });
  await expect.poll(() => formValues(page)).toEqual(['']);

  await actControlledSelect(page, 'choose-beta');

  await expect.poll(() => formValues(page)).toEqual(['b']);
});

test('native reset retains the multiple Select value supplied by its owner', async ({ page }) => {
  await page.goto(fixture + 'multiple');
  await actControlledSelect(page, 'accept');
  await actControlledSelect(page, 'choose-beta');

  await expect.poll(() => formValues(page)).toEqual(['0', 'b']);
  await page.locator('#select-controlled-value-fixture').evaluate((form: HTMLFormElement) => form.reset());

  await expect.poll(() => page.evaluate(observeControlledSelect)).toEqual({
    labels: ['Zero', 'Beta'], selected: null, owner: [0, 'b'],
    events: [['change', [0, 'b']], ['select', 'b']]
  });
  await expect.poll(() => formValues(page)).toEqual(['0', 'b']);
});

test('a controlled reselect reports the supplied label through onValueChange', async ({ page }) => {
  await page.goto(fixture + 'single-labeled');
  await actControlledSelect(page, 'choose-beta');
  await actControlledSelect(page, 'choose-zero');

  const requests = page.locator('#controlled-value-requests');
  await expect.poll(() => requests.evaluate(node => JSON.parse(node.textContent ?? '[]'))).toEqual([
    { label: 'Beta', value: 'b' }, { label: 'Owner label', value: 0 }
  ]);
});
