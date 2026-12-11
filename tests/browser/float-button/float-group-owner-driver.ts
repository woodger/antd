import type { Page } from '@playwright/test';

export const floatGroupOwnerProfiles = [
  'release-click', 'release-hover', 'release-initial-open', 'replace-handler', 'remove-owner'
] as const;
export type FloatGroupOwnerProfile = (typeof floatGroupOwnerProfiles)[number];

/** Records the trigger, list and public callbacks after each owner or pointer action. */
export async function observeFloatGroupOwner(page: Page, profile: FloatGroupOwnerProfile) {
  const trigger = page.getByRole('button', { name: 'Floating actions' });
  const item = page.getByRole('button', { name: 'Floating child' });
  const control = page.getByLabel('Floating visibility owner');
  const outside = page.getByRole('button', { name: 'Outside floating control' });
  const hover = profile === 'release-hover';
  const start = new Date('2026-02-01T00:00:00Z');
  await page.clock.install({ time: start });
  const paused = new Date(start.valueOf() + 1000);
  await page.clock.pauseAt(paused);
  const original = await trigger.elementHandle();

  /** Observes the actual list DOM after the motion and render tasks settle. */
  function snapshot() {
    return page.evaluate(previous => {
      const root = document.querySelector('.float-owner-audit');
      const button = root?.querySelector('.ant-float-btn-group-trigger');
      const list = root?.querySelector('.ant-float-btn-group-list');
      const output = document.getElementById('float-owner-events');
      return {
        visible: Boolean(list?.getClientRects().length),
        trigger: button?.textContent.trim() ?? null,
        retainedTrigger: button ? button === previous : null,
        events: JSON.parse(output?.textContent ?? '[]') as string[]
      };
    }, original);
  }

  const frames: Record<string, Awaited<ReturnType<typeof snapshot>>> = {};
  let seen = 0;

  /** Captures only the callback deliveries since the previous action. */
  async function record(name: string) {
    await page.clock.runFor(450);
    const current = await snapshot();
    frames[name] = { ...current, events: current.events.slice(seen) };
    seen = current.events.length;
  }

  /** Uses the actual trigger action for this profile. */
  function activate() {
    return hover ? trigger.hover() : trigger.click();
  }

  try {
    await record('initial');
    if (profile === 'replace-handler' || profile === 'remove-owner') {
      await activate();
      await record('first-action');
      if (profile === 'replace-handler') {
        await activate();
      }
      else {
        await outside.click();
      }
      await record('next-action');
      return frames;
    }

    await activate();
    await record(profile === 'release-initial-open' ? 'declined-close' : 'opened');
    if (profile !== 'release-initial-open') {
      await control.selectOption('closed');
      await record('owner-closed');
      if (hover) await outside.hover();
      await activate();
      await record('declined-open');
    }

    await control.selectOption('local');
    await record('released');
    if (profile === 'release-hover' || profile === 'release-click') {
      if (hover) await outside.hover();
      else await outside.click();
      await record('outside-after-release');
    }
    await activate();
    await record('reopened');
    if (!hover && frames.reopened.visible) {
      await item.click();
      await record('item-action');
    }

    if (hover) await outside.hover();
    else await outside.click();
    await record('dismissed');
    return frames;
  }
  finally {
    await original.dispose();
  }
}
