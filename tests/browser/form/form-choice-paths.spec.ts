import { expect, test } from '../test';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-form-choice-paths-observation.json'
  with { type: 'json' };
import { observeFormChoicePaths } from './form-choice-paths-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

test('FormList choice groups use the current NamePath and own their field identifier', async ({ page }) => {
  const { version, revision, archiveSha256 } = registry.upstream;
  expect(reference.reference).toMatchObject({ version, revision });
  expect(reference.reference.archives).toContainEqual(expect.objectContaining({
    name: `antd-${version}.tgz`, sha256: archiveSha256
  }));

  await page.goto('/?fixture=form-choice-paths');

  const steps = await observeFormChoicePaths(page);

  // Native submissions use the full list path. React names the radios from the item-relative path.
  // At the move frame the React DOM loses row 1's checked radio while its model still holds zero.
  const expected = reference.steps.map(step => ({
    ...step,
    rows: step.rows.map(row => ({
      ...row,
      tone: {
        ...row.tone,
        radioNames: row.tone.radioNames.map(name => `rows_${name}`),
        checked: step.step === 'moved' && row.key === '1' ? [true, false, false] : row.tone.checked
      }
    }))
  }));
  expect(steps).toEqual(expected);
  const form = page.locator('#form-choice-paths-fixture form');
  const entries = await form.evaluate(element => {
    if (!(element instanceof HTMLFormElement)) {
      throw new Error('Missing choice form');
    }

    const data = new FormData(element);
    return [...data.entries()];
  });
  expect(entries).toEqual([
    ['rows_0_flags', '0'],
    ['rows_0_tone', '0'],
    ['rows_1_flags', '0'],
    ['rows_1_flags', 'false'],
    ['rows_1_tone', 'auto']
  ]);

  await page.locator('label').filter({ hasText: /^Tone 1$/ }).click();
  const selected = page.locator('[data-choice-row="1"]').getByRole('radio', { name: 'Zero mode' });
  await expect(selected).toBeFocused();
});
