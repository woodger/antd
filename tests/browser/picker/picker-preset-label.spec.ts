import type { ElementHandle, Page } from '@playwright/test';
import reference from '../fixtures/ant-design-picker-preset-label-reference.json'
  with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US', timezoneId: 'UTC' });

/** Reads the visible native buttons and the current editor value and callback history. */
function readFrame(page: Page, original: ElementHandle[]) {
  return page.evaluate(original => ({
    choices: [...document.querySelectorAll('.ant-picker-presets li button')].map((node, index) => ({
      text: node.textContent,
      emphasis: node.querySelector('[data-probe-preset]')?.textContent ?? null,
      same: node === original[index]
    })),
    values: [...document.querySelectorAll<HTMLInputElement>('.ant-picker input')]
      .map(input => input.value),
    calls: Number(document.getElementById('probe-calls')?.textContent),
    events: JSON.parse(document.getElementById('probe-events')?.textContent ?? 'null')
  }), original);
}

for (const [index, profile] of reference.settings.profiles.entries()) {
  const { frames, selection } = reference.cases[index];

  test('Picker renders and selects structured presets for ' + profile, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile);
    await page.addScriptTag({ type: 'module', url: '/picker-preset-label.client.ts' });
    const popup = page.locator('.ant-picker-dropdown');
    const choices = popup.locator('.ant-picker-presets li button');
    await expect(choices.last()).toBeVisible();
    const original = await choices.elementHandles();

    for (const [phase, frame] of frames.entries()) {
      await setStylePhase(page, phase);
      await expect.poll(() => readFrame(page, original), { message: 'Label phase ' + phase })
        .toEqual(frame);
    }
    await expect(popup.getByRole('button', { name: '0', exact: true })).toBeVisible();
    const named = popup.getByRole('button', { name: 'Select window 0', exact: true });
    await named.locator('[data-probe-preset]').click();

    await expect(popup).toBeHidden();
    const { values, calls, events } = await readFrame(page, original);
    expect({ values, calls, events }).toEqual(selection);
  });
}
