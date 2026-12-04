// Compares callback delivery during pointer actions and the visible menu after each action.
import type { Page } from '@playwright/test';
import type { TabsMorePointerProfile } from '../fixtures/tabs-more-runtime-presets';

type Boundary = 'mouseover' | 'mouseout';
interface PointerLog {
  requests: boolean[];
  boundaries: Partial<Record<Boundary, boolean[]>>;
}

/** Observes the callback before a reactive render can update the fixture's output. */
async function installPointerLog(page: Page) {
  await page.evaluate(() => {
    const log: PointerLog = { requests: [], boundaries: {} };
    Reflect.set(window, 'tabsMorePointerLog', log);
    document.addEventListener('tabs-more-visibility-request', event => {
      log.requests.push((event as CustomEvent<boolean>).detail);
    });

    /** Records delivery by the time the corresponding mouse event reaches the document. */
    function recordBoundary(event: MouseEvent) {
      const button = event.target instanceof Element && event.target.closest('.ant-tabs-nav-more');
      if (!button || event.relatedTarget instanceof Node && button.contains(event.relatedTarget)) {
        return;
      }

      log.boundaries[event.type as Boundary] = [...log.requests];
    }

    document.addEventListener('mouseover', recordBoundary);
    document.addEventListener('mouseout', recordBoundary);
  });
}

/** Samples painted visibility and keeps the request sequence from the event boundary. */
async function snapshot(page: Page, step: string, boundary?: Boundary) {
  return page.evaluate(async ({ step, boundary }) => {
    await new Promise<void>(resolve => requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    }));

    const log = Reflect.get(window, 'tabsMorePointerLog') as PointerLog;
    const popup = document.querySelector<HTMLElement>('.ant-tabs-dropdown');
    const visible = Boolean(popup?.checkVisibility({ visibilityProperty: true }));
    const value = document.querySelector('[aria-label="Portaled More value"]')?.textContent;
    return {
      step, requests: log.requests, visible,
      ...(boundary ? { during: log.boundaries[boundary] ?? null } : {}),
      ...(value !== undefined ? { value } : {})
    };
  }, { step, boundary });
}

/** Uses an actual canceled touch, followed by keyboard and mouse dismissal. */
async function clickAway(page: Page) {
  const button = page.locator('.ant-tabs-nav-more');
  const outside = page.getByLabel('Runtime More outside', { exact: true });
  const bounds = await outside.boundingBox();
  if (!bounds) {
    throw new Error('The outside input has no layout box');
  }

  const states = [await snapshot(page, 'open')];
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }]
    });
    states.push(await snapshot(page, 'touch-start'));

    await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    states.push(await snapshot(page, 'touch-cancel'));
  }
  finally {
    await session.detach();
  }

  await outside.focus();
  await page.keyboard.press('Shift+F10');
  states.push(await snapshot(page, 'outside-context-menu'));

  await button.click();
  await outside.click();
  states.push(await snapshot(page, 'outside-mouse'));
  return states;
}

/** Selects a real option rendered outside the DOM subtree of the containing More menu. */
async function choosePortaledOption(page: Page) {
  await page.locator('.ant-tabs-dropdown .ant-select').click();
  const option = page.getByRole('option', { name: 'Beta', exact: true });
  await option.waitFor();

  const portaled = await option.evaluate(node => !node.closest('.ant-tabs-dropdown'));
  const bounds = await option.boundingBox();
  if (!portaled || !bounds) {
    throw new Error('The live Select option must be outside the Tabs popup subtree');
  }

  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  return [await snapshot(page, 'portaled-selection')];
}

/** Uses the same real browser actions in the verified UMD and the built Svelte package. */
export async function observeTabsMorePointer(page: Page, action: TabsMorePointerProfile['action']) {
  await page.mouse.move(1100, 900);
  await installPointerLog(page);

  const button = page.locator('.ant-tabs-nav-more');
  if (action === 'hover') {
    await button.hover();
    const entered = await snapshot(page, 'enter', 'mouseover');

    await page.mouse.move(1100, 900);
    const left = await snapshot(page, 'leave', 'mouseout');
    return [entered, left];
  }

  await button.click();
  await page.locator('.ant-tabs-dropdown').waitFor();
  return action === 'outside' ? clickAway(page) : choosePortaledOption(page);
}
