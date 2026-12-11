import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-slider-value-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeSliderValue, sliderValueProfiles, type SliderValueProfile } from './slider-value-driver';

interface ReferenceFrame {
  values: number[];
  sameInput: boolean;
  revised: boolean;
  submitted: string[];
  events: (string | number | number[])[][];
}

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
const formId = '#slider-value-form';
const declinedScalarCompletions = new Set(['declined-key', 'declined-key-again', 'declined-release']);
const cases: Record<SliderValueProfile['id'], Record<string, ReferenceFrame>> = reference.cases;

/** Mounts the selected Slider mode through the public package. */
async function mount(page: Page, profile: SliderValueProfile['id']) {
  await page.goto(`/select-components-hydration.html?profile=${profile}`);
  await page.addScriptTag({ type: 'module', url: '/slider-value.client.ts' });
}

/** Reads submitted values independently of aria-valuenow or the visual handle. */
async function submitted(page: Page) {
  return page.locator(formId).evaluate((form: HTMLFormElement) => new FormData(form).getAll('choice'));
}

for (const profile of sliderValueProfiles) {
  test(`Slider ${profile.id} keeps its supplied value through rejected actions and releases control`, async ({ page }) => {
    await mount(page, profile.id);
    const actual = await observeSliderValue(page, profile);

    const expected = Object.entries(cases[profile.id]).map(([stage, frame]) => {
      // The scalar native contract requires an accepted change for a gesture completion.
      const events = !profile.range && declinedScalarCompletions.has(stage)
        ? frame.events.filter(([kind]) => kind !== 'complete') : frame.events;
      return [stage, { ...frame, events, submitted: frame.values.map(String) }];
    });

    expect(actual).toEqual(Object.fromEntries(expected));
  });

  test(`Slider ${profile.id} keeps controlled form values on reset and restores the local default`, async ({ page }) => {
    await mount(page, profile.id);
    const owner = page.getByLabel('Slider value owner');
    const reset = page.getByRole('button', { name: 'Reset owned slider' });
    const fixed = [profile.fixed].flat().map(String);
    await owner.selectOption('fixed');
    await expect.poll(() => submitted(page)).toEqual(fixed);

    await reset.evaluate((button: HTMLButtonElement) => new Promise<void>(resolve => {
      button.click();
      setTimeout(resolve, 0);
    }));

    expect(await submitted(page)).toEqual(fixed);
    await owner.selectOption('local');
    await reset.click();

    await expect.poll(() => submitted(page)).toEqual([profile.initial].flat().map(String));
    await expect(page.locator('#slider-value-events')).toHaveText('[]');
  });

  test(`Slider ${profile.id} restores the supplied form value after a declined native input`, async ({ page }) => {
    await mount(page, profile.id);
    await page.getByLabel('Slider value owner').selectOption('fixed');
    const control = page.getByRole('slider').first();

    await control.evaluate((element: HTMLInputElement) => {
      element.value = '50';
      element.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const requested = profile.range ? [50, 80] : 50;
    await expect(page.locator('#slider-value-events')).toHaveText(JSON.stringify([['change', requested]]));
    expect(await submitted(page)).toEqual([profile.fixed].flat().map(String));
  });
}
