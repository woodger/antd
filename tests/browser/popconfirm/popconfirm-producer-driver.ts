// Observes data production at the boundaries of the confirmation panel's mounted lifetime.
import type { Page } from '@playwright/test';

export const confirmationProducerProfiles = [
  { id: 'cached', fresh: false, forceRender: false, destroyOnHidden: false },
  { id: 'fresh', fresh: true, forceRender: false, destroyOnHidden: false },
  { id: 'forced', fresh: false, forceRender: true, destroyOnHidden: false },
  { id: 'destroyed', fresh: true, forceRender: false, destroyOnHidden: true },
  { id: 'forced-destroy', fresh: true, forceRender: true, destroyOnHidden: true }
] as const;
export type ConfirmationProducerProfile = typeof confirmationProducerProfiles[number];
export type ConfirmationProducerSlot = 'title' | 'description';
export type ConfirmationProducerCall = [phase: number, slot: ConfirmationProducerSlot];
export const confirmationProducerViewport = { width: 890, height: 650 };
export const confirmationDraftLabel = 'Confirmation draft';
export const confirmationPanelSelector = '.ant-popconfirm';

declare global {
  interface Window {
    confirmationProducerCalls: ConfirmationProducerCall[];
  }
}

/** Reads the component's actual sections and the producer phases observed by the owner. */
async function frame(page: Page, selector: string) {
  const panel = page.locator(selector);
  const content = await page.evaluate(selector => {
    const panel = document.querySelector(selector);

    /** Keeps an empty section distinct from an omitted one. */
    function section(name: string) {
      const element = panel?.querySelector('.ant-popconfirm-' + name);
      return element ? {
        text: element.textContent,
        parts: [...element.querySelectorAll('[data-confirm-produced]')].map(part => part.outerHTML)
      } : null;
    }

    const calls = [...new Set(window.confirmationProducerCalls.map(call => call.join(':')))].sort();
    return { calls, title: section('title'), description: section('description') };
  }, selector);
  return { ...content, visible: await panel.isVisible() };
}

/** Opens, updates, closes, and reopens the real confirmation card. */
export async function observeConfirmationProducers(page: Page, profile: ConfirmationProducerProfile) {
  const fixture = page.locator('#confirmation-producer-fixture');
  const panel = page.locator(confirmationPanelSelector);
  const trigger = page.getByRole('button', { name: 'Remove entry', exact: true });
  const draft = panel.getByLabel(confirmationDraftLabel, { exact: true });
  const advance = page.getByRole('button', { name: 'Advance confirmation data', exact: true });
  const events = page.locator('#confirmation-producer-events');
  await fixture.waitFor();

  /** Updates the parent state without the click moving focus away from the retained field. */
  async function advanceTo(phase: number) {
    await advance.dispatchEvent('click');
    await fixture.locator(`[data-confirmation-phase="${phase}"]`).waitFor({ state: 'attached' });
  }

  /** Waits until exit or entry is settled before reading hidden state or removing the card. */
  async function waitForMotion(completed: number) {
    await page.waitForFunction(completed => {
      const output = document.getElementById('confirmation-producer-events');
      const values: string[] = JSON.parse(output?.textContent ?? '[]');
      return values.filter(value => value.startsWith('after:')).length === completed;
    }, completed);
  }

  if (profile.forceRender) {
    await panel.locator('[data-confirm-produced=title]').waitFor({ state: 'attached' });
  }
  const initial = await frame(page, confirmationPanelSelector);
  await advanceTo(1);
  const beforeOpen = await frame(page, confirmationPanelSelector);
  await trigger.click();
  await panel.waitFor();
  await waitForMotion(1);
  const firstOpen = await frame(page, confirmationPanelSelector);
  await draft.fill('Kept confirmation draft');
  const original = await draft.elementHandle();

  try {
    await advanceTo(2);
    const changed = await frame(page, confirmationPanelSelector);
    const focused = await draft.evaluate(node => node === document.activeElement);
    await trigger.click();
    await panel.waitFor({ state: 'hidden' });
    await waitForMotion(2);
    if (profile.destroyOnHidden && !profile.forceRender) {
      await draft.waitFor({ state: 'detached' });
    }

    await advanceTo(3);
    const hidden = await frame(page, confirmationPanelSelector);
    await trigger.click();
    await panel.waitFor();
    await waitForMotion(3);
    const reopened = await frame(page, confirmationPanelSelector);
    const retained = await draft.evaluate((node, before) => node === before, original);
    const draftValue = await draft.inputValue();

    // Test section presence with focus on the trigger before removing an interactive field.
    await trigger.focus();
    await advanceTo(4);
    const zero = await frame(page, confirmationPanelSelector);
    await advanceTo(5);
    const empty = await frame(page, confirmationPanelSelector);
    await panel.getByRole('button', { name: 'Confirm removal', exact: true }).click();
    await panel.waitFor({ state: 'hidden' });
    await waitForMotion(4);

    return { initial, beforeOpen, firstOpen, changed, focused, hidden, reopened, retained,
      draftValue, zero, empty, events: JSON.parse(await events.textContent() ?? '[]') as string[] };
  }
  finally {
    await original.dispose();
  }
}
