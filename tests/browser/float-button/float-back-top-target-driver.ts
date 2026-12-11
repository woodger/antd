import type { Page } from '@playwright/test';

type TargetEvent = ['target', string, boolean] | ['click', number, number];

/** Logs public getter calls and the scroll positions seen by the click callback. */
export function createBackTopTargetProbe() {
  /** Writes directly to the test output without scheduling a component update. */
  function record(event: TargetEvent) {
    const log = document.getElementById('back-target-log');
    if (!log) throw new Error('Missing the BackTop target log');
    const events = JSON.parse(log.textContent ?? '[]') as TargetEvent[];
    events.push(event);
    log.textContent = JSON.stringify(events);
  }

  /** Resolves the named scroll area and records the callback receiver. */
  function target(this: unknown) {
    const id = document.getElementById('back-target-rebind')?.getAttribute('data-target') ?? 'a';
    record(['target', id, this === undefined]);
    return document.getElementById(`back-target-${id}`);
  }

  /** Captures both offsets before the application changes any settings. */
  function onClick() {
    const a = document.getElementById('back-target-a');
    const b = document.getElementById('back-target-b');
    if (!a || !b) throw new Error('Missing the BackTop scroll areas');
    record(['click', a.scrollTop, b.scrollTop]);
  }

  return { target, onClick };
}

/** Reads the current UI, offsets, and the number of public callbacks. */
async function snapshot(page: Page) {
  return page.evaluate(() => {
    const button = document.getElementById('back-target-button');
    const a = document.getElementById('back-target-a');
    const b = document.getElementById('back-target-b');
    const log = document.getElementById('back-target-log');
    if (!a || !b || !log) throw new Error('Missing BackTop target fixture elements');

    return {
      progress: button ? getComputedStyle(button).getPropertyValue('--ant-float-btn-progress').trim() : null,
      offsets: [a.scrollTop, b.scrollTop],
      calls: (JSON.parse(log.textContent ?? '[]') as TargetEvent[]).length
    };
  });
}

/** Waits for the rendered BackTop progress after a scroll or resize. */
async function waitForProgress(page: Page, progress: string) {
  await page.waitForFunction(expected => {
    const node = document.getElementById('back-target-button');
    return node && getComputedStyle(node).getPropertyValue('--ant-float-btn-progress').trim() === expected;
  }, progress);
}

/** Lets a scheduled scroll or resize observer run before checking stable state. */
async function waitForFrame(page: Page) {
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
}

/** Compares the bound scroll source with the getter sampled during click and resize. */
export async function observeBackTopTarget(page: Page) {
  const a = page.locator('#back-target-a');
  const b = page.locator('#back-target-b');
  const back = page.locator('#back-target-button');
  const rebind = page.locator('#back-target-rebind');
  await page.waitForFunction(() => {
    const log = document.getElementById('back-target-log');
    return log && log.textContent !== '[]';
  });
  const initial = await snapshot(page);

  await a.evaluate(node => { node.scrollTop = 320; });
  await waitForProgress(page, '0.4turn');
  const subscribed = await snapshot(page);

  await rebind.evaluate(node => { node.setAttribute('data-target', 'b'); });
  await b.evaluate(node => { node.scrollTop = 240; });
  await back.evaluate((node: HTMLButtonElement) => node.click());
  const clicked = await snapshot(page);

  await b.evaluate(node => {
    node.scrollTop = 40;
    window.dispatchEvent(new Event('resize'));
  });
  await waitForProgress(page, '0.05turn');
  const resized = await snapshot(page);

  await rebind.dispatchEvent('click');
  await waitForFrame(page);
  const rebound = await snapshot(page);

  await a.evaluate(node => { node.scrollTop = 480; });
  await waitForFrame(page);
  const oldScroll = await snapshot(page);

  await b.evaluate(node => { node.scrollTop = 0; });
  await back.waitFor({ state: 'detached' });
  const currentScroll = await snapshot(page);

  await page.locator('#back-target-remove').dispatchEvent('click');
  await waitForFrame(page);
  await b.evaluate(node => {
    node.scrollTop = 300;
    window.dispatchEvent(new Event('resize'));
  });
  await waitForFrame(page);
  const disposed = await snapshot(page);

  const trace = await page.locator('#back-target-log').textContent();
  const calls = JSON.parse(trace ?? '[]') as TargetEvent[];
  return { initial, subscribed, clicked, resized, rebound, oldScroll, currentScroll, disposed, calls };
}
