import { strict as assert } from 'node:assert';
import type { Page } from '@playwright/test';
import observation from '../../reference/ant-design-select-mode-observation.json' with { type: 'json' };
import { selectModeProfiles } from '../fixtures/select-mode-profiles';
import { expect, test } from '../test';

test.use({ viewport: observation.reference.viewport, reducedMotion: 'reduce' });

interface ModeView {
  open: boolean;
  labels: string[];
  selected: string[] | null;
  changes: unknown[];
}

/** Compares the projected choice, open list, and emitted values with the recorded stages. */
async function expectView(page: Page, view: ModeView, selected = view.selected) {
  const editor = page.locator('#mode-choice');
  const labels = page.locator('#select-mode-fixture [data-ant-select-value], ' +
    '#select-mode-fixture .ant-select-selection-item-content');
  const selectedOptions = page.getByRole('option', { selected: true });

  await expect(editor).toHaveAttribute('aria-expanded', String(view.open));
  await expect(labels).toHaveText(view.labels);
  if (selected === null) {
    await expect(selectedOptions).toHaveCount(0);
  }
  else {
    await expect(selectedOptions).toHaveText(selected);
  }
  await expect(page.getByLabel('Mode selection events')).toHaveText(JSON.stringify(view.changes));
}

/** Changes props while leaving focus and popup ownership with the field. */
async function switchMode(page: Page) {
  await page.locator('#switch-select-mode').evaluate((button: HTMLButtonElement) => button.click());
}

for (const { name, before, switched, added, single, restored, replaced, retained } of observation.cases) {
  test(`retains Select choices when changing mode for ${name}`, async ({ page }) => {
    const profile = selectModeProfiles.find(candidate => candidate.name === name);
    assert.ok(profile, `Unknown Select mode profile ${name}`);
    await page.goto('/?fixture=select-mode&profile=' + profile.name);
    const control = page.locator('#select-mode-fixture .ant-select');
    const first = page.getByRole('option', { name: profile.first, exact: true });

    await control.click({ position: { x: 90, y: 15 } });
    if (profile.defaultValue === undefined) {
      await first.click();
      await control.click({ position: { x: 90, y: 15 } });
    }
    await expectView(page, before);

    await switchMode(page);
    await expectView(page, switched);
    await page.getByRole('option', { name: 'Bravo', exact: true }).click();
    await expectView(page, added);

    await switchMode(page);
    // A single-select listbox exposes only its visible choice as selected.
    await expectView(page, single, before.selected);
    await switchMode(page);
    await expectView(page, restored);

    await switchMode(page);
    await first.click();
    await expectView(page, replaced);
    await switchMode(page);
    await expectView(page, retained);
  });
}

test('resets to the original default after Select becomes multiple', async ({ page }) => {
  await page.goto('/?fixture=select-mode&profile=default-zero');
  const form = page.locator('#select-mode-fixture form');
  const values = () => form.evaluate((node: HTMLFormElement) => new FormData(node).getAll('choice'));

  await form.locator('.ant-select').click({ position: { x: 90, y: 15 } });
  await switchMode(page);
  await page.getByRole('option', { name: 'Bravo', exact: true }).click();
  await expect.poll(values).toEqual(['0', 'bravo']);

  await form.evaluate((node: HTMLFormElement) => node.reset());

  await expect.poll(values).toEqual(['0']);
  await expect(page.locator('#mode-choice')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByLabel('Mode selection events')).toHaveText('[[0,"bravo"]]');
});
