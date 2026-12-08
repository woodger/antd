// Drives the same popup lifecycle in the pinned React build and the Svelte package.
import type { Page } from '@playwright/test';

export const dropdownCompletionProfiles = [
  'retained', 'destroyed', 'forced', 'initially-open', 'controlled', 'built-in', 'motion'
] as const;
export type DropdownCompletionProfile = typeof dropdownCompletionProfiles[number];
export type DropdownCompletionEvent =
  | ['request', boolean, string]
  | ['after', string, boolean, boolean, boolean];

// A paused animation keeps each active phase observable until its explicit end event.
export const dropdownCompletionCss = `
  .completion-motion-appear-active,
  .completion-motion-enter-active,
  .completion-motion-leave-active {
    animation: completion-probe 60s linear both paused;
  }
  @keyframes completion-probe {
    from { opacity: 0.9; }
    to { opacity: 1; }
  }
`;

/** Supplies the mounting and motion options shared between the two fixtures. */
export function getDropdownCompletionOptions(profile: DropdownCompletionProfile) {
  return {
    animated: profile === 'motion' || profile === 'built-in',
    customMotion: profile === 'motion',
    destroyOnHidden: profile !== 'retained',
    forceRender: profile === 'forced',
    initiallyOpen: profile === 'initially-open',
    acceptRequests: profile !== 'controlled'
  };
}

/** Records callbacks, final visibility and DOM retention at each public action. */
export async function observeDropdownCompletion(page: Page, profile: DropdownCompletionProfile) {
  const options = getDropdownCompletionOptions(profile);
  const panel = page.locator('.completion-popup');
  const events = page.locator('#completion-events');
  const frames: Array<{ step: string; panel: boolean | null; events: DropdownCompletionEvent[] }> = [];

  /** Operates the owner without moving focus into or out of the popup. */
  async function click(action: string) {
    await page.locator(`#completion-${action}`).evaluate((button: HTMLButtonElement) => button.click());
  }

  /** Counts completed changes independently of the owner's requests. */
  async function waitForCompletion(count: number) {
    await page.waitForFunction(expected => {
      const log: DropdownCompletionEvent[] = JSON.parse(
        document.getElementById('completion-events')?.textContent ?? '[]'
      );
      return log.filter(([event]) => event === 'after').length >= expected;
    }, count);
  }

  /** Reads the DOM after the action has reached the expected phase or completion. */
  async function record(step: string) {
    const visible = await panel.evaluateAll(nodes => nodes[0]?.checkVisibility() ?? null);
    const calls: DropdownCompletionEvent[] = JSON.parse(await events.innerText());
    frames.push({ step, panel: visible, events: calls });
  }

  /** Waits for visible CSS motion so a synthetic end event reaches the real motion listener. */
  async function waitForMotion(phase: 'in' | 'out') {
    const active = phase === 'out' ? '.completion-motion-leave-active'
      : ':is(.completion-motion-appear-active, .completion-motion-enter-active)';
    await page.waitForFunction(selector => document.querySelector(selector)?.getAnimations().length,
      `.completion-popup${active}`);
  }

  /** Completes the chosen element's animation; child events must leave the popup active. */
  async function endMotion(target = panel) {
    await target.dispatchEvent('animationend', { animationName: 'completion-probe', bubbles: true });
  }

  /** Waits for the hidden popup to be removed when its callback returns. */
  async function waitForRemoval() {
    await panel.waitFor({ state: 'detached' });
  }

  await events.waitFor({ state: 'attached' });
  if (options.initiallyOpen) await waitForCompletion(1);
  if (options.forceRender) await panel.waitFor({ state: 'attached' });
  await record('initial');

  if (options.customMotion) {
    await click('open');
    await waitForMotion('in');
    await record('opening');
    await endMotion(page.locator('#completion-content'));
    await record('child-animation-ended');
    await endMotion();
    await waitForCompletion(1);
    await record('opened');

    await click('close');
    await waitForMotion('out');
    await record('closing');
    await click('open');
    await waitForMotion('in');
    await record('reversing-close');
    await endMotion();
    await waitForCompletion(2);
    await record('reopened');

    await click('close');
    await waitForMotion('out');
    await click('replace');
    await endMotion();
    await waitForCompletion(3);
    await waitForRemoval();
    await record('closed-with-replaced-listener');

    await click('open');
    await waitForMotion('in');
    await click('remove');
    await waitForRemoval();
    await record('owner-removed-mid-opening');
    return frames;
  }

  if (!options.initiallyOpen) {
    await click('trigger');
    if (!options.acceptRequests) {
      await record('declined-open');
      await click('open');
    }
    await waitForCompletion(1);
    await record('opened');
  }

  await click('trigger');
  if (!options.acceptRequests) {
    await record('declined-close');
    await click('close');
  }
  await waitForCompletion(2);
  if (options.destroyOnHidden && !options.forceRender) await waitForRemoval();
  await record('closed');

  return frames;
}
