import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-switch-value-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeSwitchValue, switchValueProfiles, type SwitchValueProfile } from './switch-value-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

/** Mounts the public package in an empty fixture page with the selected owner. */
async function mount(page: Page, profile: SwitchValueProfile['id'], refuse?: 'checked' | 'value') {
  const url = `/select-components-hydration.html?profile=${profile}`;
  await page.goto(refuse ? `${url}&refuse=${refuse}` : url);
  await page.addScriptTag({ type: 'module', url: '/switch-value.client.ts' });
}

for (const profile of switchValueProfiles) {
  test(`Switch ${profile.id} matches the React checked state across owner changes`, async ({ page }) => {
    await mount(page, profile.id);
    const actual = await observeSwitchValue(page, profile);

    const expected = Object.entries(reference.cases[profile.id]).map(([stage, frame]) => [
      stage,
      {
        ...frame,
        // Svelte keeps the required ARIA state explicit and submits through a hidden input.
        ariaChecked: frame.ariaChecked ?? 'false',
        submitted: frame.checked ? ['on'] : []
      }
    ]);
    expect(actual).toEqual(Object.fromEntries(expected));
  });
}

for (const profile of ['checked', 'value'] as const) {
  test(`Switch retains ${profile} across native reset and restores the default after release`, async ({ page }) => {
    await mount(page, profile);
    const control = page.getByRole('switch', { name: 'Owned switch', exact: true });
    const reset = page.getByRole('button', { name: 'Reset owned switch' });
    await expect(control).toHaveAttribute('aria-checked', 'false');

    await reset.evaluate((button: HTMLButtonElement) => new Promise<void>(resolve => {
      button.click();
      setTimeout(resolve, 0);
    }));

    await expect(control).toHaveAttribute('aria-checked', 'false');
    await page.getByLabel('Switch state owner').selectOption('local');
    await reset.click();

    await expect(control).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#switch-value-events')).toHaveText('[]');
  });
}

for (const { binding, profile, before } of [
  { binding: 'checked', profile: 'handoff', before: true },
  { binding: 'value', profile: 'value', before: false }
] as const) {
  test(`Switch preserves the accepted state when bind:${binding} declines a request`, async ({ page }) => {
    await mount(page, profile, binding);
    const control = page.getByRole('switch', { name: 'Owned switch', exact: true });
    await expect(control).toHaveAttribute('aria-checked', String(before));

    await control.click();

    await expect(control).toHaveAttribute('aria-checked', String(before));
    await expect(page.locator('#switch-value-requests')).toHaveText(JSON.stringify([!before]));
    const events = [['change', !before, 'click'], ['click', !before, 'click']];
    await expect(page.locator('#switch-value-events')).toHaveText(JSON.stringify(events));
  });
}
