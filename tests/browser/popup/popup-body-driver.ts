import type { Page } from '@playwright/test';

export const popupBodyOwners = [
  'tooltip', 'popover', 'popconfirm', 'slider', 'pinned-range', 'active-range', 'typography'
] as const;
export const popupBodyCaches = ['tooltip-cache', 'popover-cache'] as const;
export const popupBodyGates = ['tooltip-empty', 'popover-empty', 'popconfirm-empty'] as const;
export const popupBodyProfiles = [
  ...popupBodyOwners, ...popupBodyCaches, ...popupBodyGates, 'shared'
] as const;
export type PopupBodyProfile = typeof popupBodyProfiles[number];
export const popupBodyServerProfiles = ['tooltip', 'popover', 'popconfirm', 'slider', 'shared'] as const;
export const popupBodyServerStates = ['closed', 'open', 'forced'] as const;
export type PopupBodyServerState = typeof popupBodyServerStates[number];
type PopupBodyOwner = typeof popupBodyOwners[number];

const panel = '.popup-body-probe';
const container = '.ant-tooltip-container,.ant-popover-container';
const trigger = '#popup-body-trigger';
const outside = '#popup-body-next';

/** Lets the owner, portal, and alignment settle at each recorded stage. */
async function settle(page: Page, stage: number) {
  await page.waitForFunction(expected =>
    document.getElementById('popup-body-stage')?.textContent === expected, String(stage));
  await page.evaluate(async () => {
    for (let frame = 0; frame < 4; frame++) {
      await new Promise(requestAnimationFrame);
    }
  });
}

/** Changes the authored options without moving the pointer or focus. */
async function advance(page: Page, stage: number) {
  await page.locator(outside).evaluate((button: HTMLButtonElement) => button.click());
  await settle(page, stage);
}

/** Waits for measurable surfaces, including the shared panel's first aligned paint. */
async function waitForBodies(page: Page, count = 1) {
  await page.waitForFunction(({ selector, count }) => [...document.querySelectorAll(selector)]
    .filter(node => node.checkVisibility({ visibilityProperty: true, opacityProperty: true })).length === count,
  { selector: panel, count });
}

/** Records the actual layout boundary and treats the standard widgets as owned content. */
function readBodies(page: Page) {
  return page.locator(panel).evaluateAll((nodes, container) => nodes.flatMap(node => {
    if (!node.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return [];

    const authored = node.querySelector('[data-direct-body]');
    const builtIn = Boolean(node.querySelector(container));
    return [{
      container: builtIn,
      text: builtIn ? null : node.textContent?.trim() ?? '',
      directChild: authored ? authored.parentElement === node : null
    }];
  }), container);
}

/** Reads event ordering through the owner's observer without comparing framework event objects. */
async function readLog(page: Page) {
  const raw = await page.locator('#popup-body-log').textContent();
  return JSON.parse(raw ?? '[]') as string[];
}

/** Replaces and restores the whole visible body while retaining the surrounding surface. */
export async function observePopupBodyOwner(page: Page, profile: PopupBodyOwner) {
  await settle(page, 0);
  if (profile === 'active-range') await page.getByRole('slider').first().focus();
  if (profile === 'typography') await page.locator(trigger).hover();
  const count = profile === 'pinned-range' ? 2 : 1;
  await waitForBodies(page, count);
  const surface = page.locator(panel).filter({ visible: true }).first();
  const initial = await surface.elementHandle();
  const frames = [await readBodies(page)];
  let stable = true;
  let description: { hasId: boolean; resolves: boolean } | null = null;

  try {
    for (const stage of [1, 2, 3, 4, 5, 6]) {
      await advance(page, stage);
      await waitForBodies(page, count);
      frames.push(await readBodies(page));
      stable = stable && await surface.evaluate((node, original) => node === original, initial);
      if (stage === 1 && profile === 'tooltip') {
        description = await page.locator(trigger).evaluate(node => {
          const id = node.getAttribute('aria-describedby');
          return { hasId: id !== null, resolves: id !== null && Boolean(document.getElementById(id)) };
        });
      }
      if (stage === 1 && ['tooltip', 'popover', 'popconfirm'].includes(profile)) {
        const action = page.locator('[data-direct-body]');
        await action.click();
      }
    }

    return { frames, stable, events: await readLog(page), description };
  }
  finally {
    await initial.dispose();
  }
}

/** Samples the authored editor rather than a shell retained by the popup owner. */
async function readEditor(page: Page) {
  const editor = page.locator('input[data-popup-draft]');
  if (!await editor.count()) return null;

  return editor.evaluate((node: HTMLInputElement, panel) => ({
    value: node.value,
    text: node.closest(panel)?.textContent?.trim(),
    shown: node.checkVisibility({ visibilityProperty: true, opacityProperty: true })
  }), panel);
}

/** Exercises the initial lazy mount, retention, fresh, destruction, and a forced hidden mount. */
export async function observePopupBodyCache(page: Page) {
  await settle(page, 0);
  const beforeOpening = await page.locator('#popup-body-stage').getAttribute('data-produced');
  const frames = [await readEditor(page)];
  await advance(page, 1);
  const editor = page.locator('input[data-popup-draft]');
  await editor.fill('Draft');
  const original = await editor.elementHandle();
  frames.push(await readEditor(page));
  let kept = true;

  try {
    for (const stage of [2, 3, 4, 5]) {
      await advance(page, stage);
      frames.push(await readEditor(page));
      if (stage < 4) kept = kept && await editor.evaluate((node, before) => node === before, original);
    }
    const reCreated = await editor.evaluate((node, before) => node !== before, original);

    return { beforeOpening, frames, kept, reCreated };
  }
  finally {
    await original.dispose();
  }
}

/** Measures the options held by the shared panel until it acquires the owner again. */
export async function observeSharedPopupBody(page: Page) {
  await settle(page, 0);
  const owner = page.locator(trigger);
  await owner.hover();
  const surface = page.locator(panel).filter({ visible: true });
  await waitForBodies(page);
  const frames = [await readBodies(page)];
  await advance(page, 1);
  frames.push(await readBodies(page));
  await page.locator(outside).hover();
  await surface.waitFor({ state: 'hidden' });
  await owner.hover();
  await waitForBodies(page);
  frames.push(await readBodies(page));

  return frames;
}

/** Checks request gating separately from a programmatic open with a replacement body. */
export async function observePopupBodyGate(page: Page) {
  await settle(page, 0);
  const owner = page.locator(trigger);
  await owner.click();
  const initial = await readBodies(page);
  await advance(page, 1);
  await waitForBodies(page);
  const opened = await readBodies(page);
  await owner.click();

  return { initial, opened, events: await readLog(page) };
}
