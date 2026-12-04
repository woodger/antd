// Samples data production independently of popup mounting and the closed content cache.
import type { Page } from '@playwright/test';

export const overlayProducerProfiles = [
  { id: 'tooltip-cached', family: 'tooltip', fresh: false, source: 'title' },
  { id: 'tooltip-fresh', family: 'tooltip', fresh: true, source: 'overlay' },
  { id: 'popover-cached', family: 'popover', fresh: false, source: 'title' },
  { id: 'popover-fresh', family: 'popover', fresh: true, source: 'title' }
] as const;
export type OverlayProducerProfile = typeof overlayProducerProfiles[number];
export const overlayProducerViewport = { width: 960, height: 680 };

export type OverlayProducerSlot = 'title' | 'overlay' | 'content';
export type OverlayProducerCall = [phase: number, slot: OverlayProducerSlot];
export const overlayDraftLabel = 'Renderer draft';

declare global {
  interface Window {
    overlayProducerCalls: OverlayProducerCall[];
  }
}

/** Reads the selected payload from either implementation's popup shell. */
function readPayload(node: Element, family: OverlayProducerProfile['family']) {
  const heading = family === 'tooltip' ? '.ant-tooltip-container' : '.ant-popover-title';

  /** Preserves the order and contents of nodes returned by the producer. */
  function readSection(selector: string) {
    const section = node.querySelector(selector);
    return section ? {
      text: section.textContent,
      markers: Array.from(section.querySelectorAll('[data-produced]'), mark => mark.outerHTML)
    } : null;
  }

  return { title: readSection(heading), body: readSection('.ant-popover-content') };
}

/** Changes the data while the surface is open and closed, then requests an empty panel. */
export async function observeOverlayProducers(page: Page, profile: OverlayProducerProfile) {
  const fixture = page.locator('#overlay-producer-fixture');
  const advance = page.getByRole('button', { name: 'Next renderer value', exact: true });
  const trigger = page.getByRole('button', { name: 'Open renderer panel', exact: true });
  const panel = page.locator('.ant-' + profile.family);
  const draft = panel.getByLabel(overlayDraftLabel, { exact: true });
  const events = page.locator('#overlay-producer-events');
  await fixture.waitFor();

  /** Lists the producers that ran before any change in panel visibility. */
  async function callsAt(phase: number) {
    return page.evaluate(phase => {
      const slots = window.overlayProducerCalls.filter(([value]) => value === phase);
      return [...new Set(slots.map(([, slot]) => slot))].sort();
    }, phase);
  }

  /** Applies the next data value without moving focus out of a nested editor. */
  async function changeData(phase: number) {
    await advance.dispatchEvent('click');
    await fixture.locator(`[data-producer-phase="${phase}"]`).waitFor({ state: 'attached' });
  }

  const initial = { calls: await callsAt(0), visible: await panel.isVisible() };
  await trigger.click();
  await panel.waitFor();
  const first = await panel.evaluate(readPayload, profile.family);
  const hasDraft = profile.family === 'popover';
  const original = hasDraft ? await draft.elementHandle() : undefined;

  try {
    if (hasDraft) {
      await draft.fill('Retained renderer draft');
    }

    await changeData(1);
    const changed = await panel.evaluate(readPayload, profile.family);
    const focused = original ? await draft.evaluate(node => node === document.activeElement) : null;

    await trigger.click();
    await panel.waitFor({ state: 'hidden' });
    await changeData(2);
    const hidden = { calls: await callsAt(2), payload: await panel.evaluate(readPayload, profile.family) };

    await trigger.click();
    await panel.waitFor();
    const reopened = await panel.evaluate(readPayload, profile.family);
    const retained = original ? await draft.evaluate((node, before) => node === before, original) : null;
    const draftValue = hasDraft ? await draft.inputValue() : null;

    // Put focus on the trigger before the renderer removes the editor.
    await trigger.focus();
    await changeData(3);
    const zero = await panel.evaluate(readPayload, profile.family);
    await trigger.click();
    await panel.waitFor({ state: 'hidden' });
    await changeData(4);
    await trigger.click();
    const canShowEmpty = profile.family === 'tooltip';
    await panel.waitFor({ state: canShowEmpty ? 'visible' : 'hidden' });
    const empty = canShowEmpty ? await panel.evaluate(readPayload, profile.family) : null;
    const requests = JSON.parse(await events.textContent() ?? '[]') as boolean[];

    return { initial, first, changed, focused, hidden, reopened, retained, draftValue, zero,
      empty, requests };
  }
  finally {
    await original?.dispose();
  }
}
