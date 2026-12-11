import type { Page } from '@playwright/test';

export const checkableGroupChoices = [
  { label: 'Numeric zero', value: 0 },
  { label: 'Boolean false', value: false },
  { label: 'Third choice', value: 'third' }
] as const;
export type CheckableGroupChoice = (typeof checkableGroupChoices)[number]['value'];

export interface CheckableGroupValueProfile {
  id: string;
  family: 'checkbox' | 'radio';
  authored: boolean;
  startsControlled: boolean;
}

export const checkableGroupValueProfiles: CheckableGroupValueProfile[] =
  (['checkbox', 'radio'] as const).flatMap(family => [false, true].flatMap(authored =>
    [false, true].map(startsControlled => ({
      id: `${family}-${authored ? 'children' : 'options'}-${startsControlled ? 'owned' : 'local'}`,
      family,
      authored,
      startsControlled
    }))
  ));

/** Captures selection, form submission, live inputs and requests at each ownership transition. */
export async function observeCheckableGroupValue(page: Page, profile: CheckableGroupValueProfile) {
  const form = page.locator('#choice-owner-form');
  const owner = page.getByLabel('Selection owner');
  const zero = form.getByRole(profile.family, { name: 'Numeric zero', exact: true });
  const third = form.getByRole(profile.family, { name: 'Third choice', exact: true });
  const initialInput = await zero.elementHandle();

  /** Reads the native selection after events and effect updates have completed. */
  async function snapshot() {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(null))));
    return form.evaluate((node, original) => {
      const inputs = Array.from(node.querySelectorAll('input'));
      const log = document.getElementById('choice-owner-events');
      return {
        selection: inputs.map(input => input.checked),
        submitted: new FormData(node as HTMLFormElement).getAll('choice'),
        sameInput: inputs[0] === original,
        revised: node.querySelector('#choice-owner-group')?.classList.contains('revised'),
        events: JSON.parse(log?.textContent ?? '[]') as (CheckableGroupChoice | CheckableGroupChoice[])[]
      };
    }, initialInput);
  }

  const frames: Record<string, Awaited<ReturnType<typeof snapshot>>> = {};
  let seen = 0;

  /** Records only callbacks produced since the last action. */
  async function record(stage: string) {
    const next = await snapshot();
    frames[stage] = { ...next, events: next.events.slice(seen) };
    seen = next.events.length;
  }

  try {
    await record('initial');
    if (!profile.startsControlled) {
      await third.click();
      await record('local-choice');
      await page.getByRole('button', { name: 'Update group props' }).click();
      await record('new-props');
      await owner.selectOption('owned');
      await record('controlled');
    }

    await third.click();
    await record('declined');
    await owner.selectOption('local');
    await record('released');
    await zero.click();
    await record('local-again');
    return frames;
  }
  finally {
    await initialInput.dispose();
  }
}
