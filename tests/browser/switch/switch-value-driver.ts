import type { Page } from '@playwright/test';

export const switchOwners = {
  local: {},
  'checked-off': { checked: false },
  'value-off': { value: false },
  'both-supplied': { checked: false, value: true },
  'value-on': { value: true }
} as const;

type SwitchOwner = keyof typeof switchOwners;

export const switchValueProfiles = [
  { id: 'checked', start: 'checked-off', useDefaultValue: false },
  { id: 'value', start: 'value-off', useDefaultValue: true },
  { id: 'handoff', start: 'local', useDefaultValue: false }
] as const;

export type SwitchValueProfile = (typeof switchValueProfiles)[number];

/** Observes the same native button, semantics and callbacks across ownership changes. */
export async function observeSwitchValue(page: Page, profile: SwitchValueProfile) {
  const button = page.getByRole('switch', { name: 'Owned switch', exact: true });
  const owner = page.getByLabel('Switch state owner');
  const original = await button.elementHandle();

  /** Reads the accepted state and form contribution after native and framework updates settle. */
  async function snapshot() {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(null))));

    return button.evaluate((element: HTMLButtonElement, before) => {
      const form = element.form;
      const events = document.getElementById('switch-value-events');
      return {
        ariaChecked: element.getAttribute('aria-checked'),
        checked: element.classList.contains('ant-switch-checked'),
        sameButton: element === before,
        revised: element.classList.contains('revised'),
        semanticProps: Array.from(element.classList).filter(name => name.startsWith('incoming-')),
        submitted: form ? new FormData(form).getAll('choice') : [],
        events: JSON.parse(events?.textContent ?? '[]') as [string, boolean, string][]
      };
    }, original);
  }

  const frames: Record<string, Awaited<ReturnType<typeof snapshot>>> = {};
  let seen = 0;

  /** Records only the callbacks caused by the preceding action. */
  async function record(stage: string) {
    const next = await snapshot();
    frames[stage] = { ...next, events: next.events.slice(seen) };
    seen = next.events.length;
  }

  /** Replaces the incoming alias without remounting the switch. */
  async function takeControl(mode: SwitchOwner, stage: string) {
    await owner.selectOption(mode);
    await record(stage);
  }

  try {
    await record('initial');
    if (profile.start === 'local') {
      await button.click();
      await record('local-choice');
      await page.getByRole('button', { name: 'Revise switch props' }).click();
      await record('new-props');
      await takeControl('value-off', 'alias-takes-control');
    }

    await button.click();
    await record('declined-click');
    await takeControl('both-supplied', 'checked-takes-precedence');
    await button.press('ArrowRight');
    await record('declined-arrow');
    await takeControl('value-on', 'value-keeps-control');
    await button.press('Space');
    await record('declined-space');
    await takeControl('local', 'released');
    await button.click();
    await record('local-again');
    return frames;
  }
  finally {
    await original.dispose();
  }
}
