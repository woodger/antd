import type { Page } from '@playwright/test';

export const checkableOwnerProfiles = [
  { id: 'checkbox-local', kind: 'checkbox', controlled: false },
  { id: 'checkbox-controlled', kind: 'checkbox', controlled: true },
  { id: 'radio-local', kind: 'radio', controlled: false },
  { id: 'radio-controlled', kind: 'radio', controlled: true },
  { id: 'radio-button-local', kind: 'radio', controlled: false },
  { id: 'radio-button-controlled', kind: 'radio', controlled: true },
  { id: 'radio-peers', kind: 'radio', controlled: true }
] as const;

export type CheckableOwnerProfile = (typeof checkableOwnerProfiles)[number];

/** Gives the controlled cases a default that can distinguish release from reset. */
export function initialChecked(profile: CheckableOwnerProfile) {
  return profile.kind === 'checkbox' || profile.controlled;
}

/** Observes real checked state and native form data through changes of owner. */
export async function observeCheckableOwner(page: Page, profile: CheckableOwnerProfile) {
  const form = page.locator('#checkable-owner-form');
  const primary = page.getByRole(profile.kind, { name: 'Primary choice', exact: true });
  const primaryLabel = page.getByText('Primary choice', { exact: true });
  const neighborLabel = page.getByText('Neighbor choice', { exact: true });
  const owner = page.getByLabel('Checkable owner');
  const original = await primary.elementHandle();

  /** Reads checked state after native and framework updates settle. */
  async function snapshot() {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(null))));
    return form.evaluate((node, before) => {
      const inputs = Array.from(node.querySelectorAll('input'));
      const log = document.getElementById('checkable-owner-events');
      return {
        checked: inputs.map(input => input.checked),
        submitted: new FormData(node as HTMLFormElement).getAll('choice'),
        sameInput: inputs[0] === before,
        revised: Boolean(node.querySelector('label.revised')),
        events: JSON.parse(log?.textContent ?? '[]') as [string, boolean][]
      };
    }, original);
  }

  const frames: Record<string, Awaited<ReturnType<typeof snapshot>>> = {};
  let seen = 0;

  /** Stores only the callbacks delivered by the latest action. */
  async function record(stage: string) {
    const next = await snapshot();
    frames[stage] = { ...next, events: next.events.slice(seen) };
    seen = next.events.length;
  }

  try {
    await record('initial');
    if (!profile.controlled) {
      await primaryLabel.click();
      await record('local-choice');
      await page.getByRole('button', { name: 'Update checkable props' }).click();
      await record('new-props');
      await owner.selectOption('off');
      await record('controlled');
    }

    await primaryLabel.click();
    await record('declined');
    await owner.selectOption('on');
    await record('owner-checked');
    await owner.selectOption('local');
    await record('released');
    if (profile.id === 'radio-peers') {
      await neighborLabel.click();
      await record('neighbor-checked');
    }
    await primaryLabel.click();
    await record('local-again');
    return frames;
  }
  finally {
    await original.dispose();
  }
}
