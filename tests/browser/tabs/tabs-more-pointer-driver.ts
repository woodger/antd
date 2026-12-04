// Compares callback delivery during pointer actions and the visible menu after each action.
import type { Locator, Page } from '@playwright/test';
import {
  tabsMoreShadowHostId, type TabsMorePointerProfile
} from '../fixtures/tabs-more-runtime-presets.ts';

type Boundary = 'mouseover' | 'mouseout';
interface PointerLog {
  requests: boolean[];
  boundaries: Partial<Record<Boundary, boolean[]>>;
}

/** Provides a common shadow root with an unrelated target and the same component CSS. */
async function prepareShadowPortal(page: Page) {
  await page.evaluate(id => {
    const app = document.getElementById('app');
    if (!app) {
      throw new Error('The More fixture has no application root');
    }

    const host = document.createElement('div');
    host.id = id;
    const root = host.attachShadow({ mode: 'open' });
    const portal = document.createElement('div');
    portal.setAttribute('data-more-portal', '');
    const outside = document.createElement('button');
    outside.type = 'button';
    outside.textContent = 'Outside in More shadow';
    outside.style.position = 'fixed';
    outside.style.left = '1040px';
    outside.style.top = '820px';
    const styles = document.createElement('div');
    root.append(styles, app, portal, outside);
    document.body.append(host);

    /** Includes styles installed when the two lazy popup contents first render. */
    function mirrorStyles() {
      const sourceStyles = document.head.querySelectorAll('style');
      const copied = Array.from(sourceStyles, style => style.cloneNode(true));
      styles.replaceChildren(...copied);
    }

    mirrorStyles();
    const observer = new MutationObserver(mirrorStyles);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    window.addEventListener('pagehide', () => observer.disconnect(), { once: true });
  }, tabsMoreShadowHostId);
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
async function snapshot(
  page: Page,
  step: string,
  options: { boundary?: Boundary; observeNested?: boolean; } = {}
) {
  return page.evaluate(async ({ step, boundary, observeNested, shadowHostId }) => {
    await new Promise<void>(resolve => requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    }));

    const log = Reflect.get(window, 'tabsMorePointerLog') as PointerLog;
    const root = document.getElementById(shadowHostId)?.shadowRoot ?? document;
    const popup = root.querySelector<HTMLElement>('.ant-tabs-dropdown');
    const visible = Boolean(popup?.checkVisibility({ visibilityProperty: true }));
    const nested = observeNested ? root.querySelector('.ant-select-dropdown') : null;
    const nestedVisible = Boolean(nested?.checkVisibility({ visibilityProperty: true }));
    const value = root.querySelector('[aria-label="Portaled More value"]')?.textContent;
    return {
      step, requests: log.requests, visible,
      ...(boundary ? { during: log.boundaries[boundary] ?? null } : {}),
      ...(observeNested ? { nestedVisible } : {}),
      ...(value !== undefined ? { value } : {})
    };
  }, { step, ...options, shadowHostId: tabsMoreShadowHostId });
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

/** Opens the child Select and verifies that its option belongs to a separate DOM subtree. */
async function openPortaledSelect(page: Page) {
  const selector = page.locator('.ant-tabs-dropdown .ant-select');
  await selector.click();
  const option = page.getByRole('option', { name: 'Beta', exact: true });
  await option.waitFor();

  const portaled = await option.evaluate(node => !node.closest('.ant-tabs-dropdown'));
  if (!portaled) {
    throw new Error('The live Select option must be outside the Tabs popup subtree');
  }

  return { selector, option };
}

/** Keeps pointer coordinates available even when the move closes either surface. */
async function center(locator: Locator) {
  const bounds = await locator.boundingBox();
  if (!bounds) {
    throw new Error('The visible control has no layout box');
  }

  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
}

/** Selects a real option rendered outside the DOM subtree of More. */
async function choosePortaledOption(page: Page) {
  const { option } = await openPortaledSelect(page);
  const { x, y } = await center(option);
  await page.mouse.click(x, y);
  return [await snapshot(page, 'portaled-selection')];
}

/** Crosses the portal in both directions and then leaves the entire popup. */
async function hoverPortaledOption(page: Page, profile: TabsMorePointerProfile) {
  const { selector, option } = await openPortaledSelect(page);
  const parent = await center(selector);
  const child = await center(option);
  const options = { observeNested: true };
  const states = [await snapshot(page, 'select-open', options)];
  const outsideDocument = { x: 1100, y: 900 };
  const outside = profile.shadowPortal
    ? await center(page.getByRole('button', { name: 'Outside in More shadow' }))
    : outsideDocument;
  const moves = [
    { step: 'child', point: child },
    { step: 'parent', point: parent },
    { step: 'child-again', point: child },
    { step: 'outside', point: outside }
  ];
  if (profile.shadowPortal) {
    // Rejection keeps the surfaces mounted for a second exit that crosses the shadow host.
    moves.push({ step: 'child-after-rejection', point: child });
    moves.push({ step: 'outside-document', point: outsideDocument });
  }

  const leaveDelay = profile.more?.mouseLeaveDelay ?? 0;
  for (const { step, point } of moves) {
    await page.mouse.move(point.x, point.y);
    if (leaveDelay > 0) {
      // Observe both surfaces after any scheduled close has reached its deadline.
      await page.waitForTimeout(leaveDelay * 1000);
    }

    states.push(await snapshot(page, step, options));
  }
  return states;
}

/** Uses the same real browser actions in the verified UMD and the built Svelte package. */
export async function observeTabsMorePointer(page: Page, profile: TabsMorePointerProfile) {
  await page.mouse.move(1100, 900);
  await installPointerLog(page);

  const button = page.locator('.ant-tabs-nav-more');
  if (profile.action === 'hover') {
    await button.hover();
    const entered = await snapshot(page, 'enter', { boundary: 'mouseover' });

    await page.mouse.move(1100, 900);
    const left = await snapshot(page, 'leave', { boundary: 'mouseout' });
    return [entered, left];
  }
  if (profile.action === 'portaled-hover') {
    if (profile.shadowPortal) {
      await prepareShadowPortal(page);
    }
    // Opening with the pointer already outside isolates the popup's hover boundary.
    await button.dispatchEvent('click');
    return hoverPortaledOption(page, profile);
  }

  await button.click();
  await page.locator('.ant-tabs-dropdown').waitFor();
  return profile.action === 'outside' ? clickAway(page) : choosePortaledOption(page);
}
