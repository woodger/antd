import type { ElementHandle, Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../../reference/ant-design-sider-owner-reference.json'
  with { type: 'json' };

type Sample = (typeof reference.cases)[number];
type Width = keyof typeof reference.widths;
const trigger = '#owner-sider .ant-layout-sider-trigger';

/** Identifies viewport actions from the captured profile. */
function isWidth(step: string): step is Width {
  return Object.hasOwn(reference.widths, step);
}

/** Reads the live panel and the callbacks emitted since the preceding action. */
function readFrame(page: Page, previousEvents: number, original: ElementHandle) {
  return page.evaluate(({ previousEvents, original }) => {
    const node = document.getElementById('owner-sider');
    const log = document.getElementById('sider-owner-events');
    const events: unknown[][] = JSON.parse(log?.textContent ?? '[]');
    const sider = node ? {
      width: getComputedStyle(node).width,
      below: node.classList.contains('ant-layout-sider-below'),
      sameNode: node === original
    } : null;
    return { sider, events: events.slice(previousEvents) };
  }, { previousEvents, original });
}

/** Gives media-query listeners and UI updates a chance to finish on every step. */
function settle(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 4; frame++) {
      const nextFrame = new Promise(requestAnimationFrame);
      await nextFrame;
    }
  });
}

/** Opens a clean owner with the requested viewport and binding mode. */
async function mount(page: Page, profile: Sample['profile'], binding?: string) {
  const start = profile.start ?? 'wide';
  if (!isWidth(start)) throw new Error(`Unknown Sider starting viewport ${start}`);

  await page.setViewportSize({ width: reference.widths[start], height: reference.height });
  const query = new URLSearchParams({ fixture: 'sider-owner', case: profile.id });
  if (binding) query.set('binding', binding);
  await page.goto('/?' + query);
  await expect(page.locator('#sider-owner-fixture')).toBeVisible();
  const original = await page.locator('#owner-sider').elementHandle();
  if (!original) throw new Error('Missing Sider');
  return original;
}

/** Performs the source scenario without dispatching a synthetic media query. */
async function perform(page: Page, step: string) {
  if (isWidth(step)) {
    await page.setViewportSize({ width: reference.widths[step], height: reference.height });
  }
  else if (step === 'click') {
    await page.locator(trigger).click();
  }
  else {
    await page.locator(`#${step}`).click();
  }
}

for (const { profile, frames } of reference.cases) {
  test(`Sider uses the source state and callback order for ${profile.id}`, async ({ page }) => {
    const original = await mount(page, profile);
    let previousEvents = 0;

    for (const { step, ...frame } of frames) {
      if (step !== 'initial') await perform(page, step);
      await settle(page);
      await expect.poll(() => readFrame(page, previousEvents, original), { message: step }).toEqual(frame);
      previousEvents += frame.events.length;
    }
  });
}

for (const binding of ['replace', 'unmount', 'reject'] as const) {
  test(`Sider completes the original keyboard request when a binding can ${binding}`, async ({ page }) => {
    const profile = reference.cases[0].profile;
    const original = await mount(page, profile, binding);
    await expect.poll(() => readFrame(page, 0, original)).toMatchObject({
      events: [['breakpoint', 0, false]]
    });
    await page.locator(trigger).press('Enter');
    await settle(page);
    await expect.poll(() => readFrame(page, 1, original)).toEqual({
      sider: binding === 'unmount' ? null : {
        width: binding === 'reject' ? '200px' : '80px', below: false, sameNode: true
      },
      events: [['binding', 0, true], ['collapse', 0, true, 'clickTrigger']]
    });

    if (binding === 'replace') {
      await page.locator(trigger).press('Space');
      await expect.poll(() => readFrame(page, 3, original)).toEqual({
        sider: { width: '200px', below: false, sameNode: true },
        events: [['binding', 1, false], ['collapse', 1, false, 'clickTrigger']]
      });
    }
    if (binding === 'unmount') {
      await perform(page, 'narrow');
      await settle(page);
      expect(await readFrame(page, 3, original)).toEqual({ sider: null, events: [] });
    }
  });
}

test('Sider completes a responsive request after the binding owner has already accepted it', async ({ page }) => {
  const sample = reference.cases.find(({ profile }) => profile.id === 'accept-in-breakpoint');
  if (!sample) throw new Error('Missing accepting Sider profile');
  const original = await mount(page, sample.profile, 'accept');
  const [{ step: _initial, ...initial }, { step, ...next }] = sample.frames;
  await expect.poll(() => readFrame(page, 0, original)).toEqual(initial);

  await perform(page, step);
  await settle(page);
  await expect.poll(() => readFrame(page, initial.events.length, original)).toEqual(next);
});
