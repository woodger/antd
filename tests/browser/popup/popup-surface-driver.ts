import type { Page } from '@playwright/test';

export const surfaceProfiles = [
  'tooltip', 'popover', 'popconfirm', 'slider', 'typography', 'shared'
] as const;
export const overlayProfiles = ['single', 'pinned-range', 'active-range'] as const;
export const popupSurfaceProfiles = [
  ...surfaceProfiles, ...overlayProfiles, 'requests', 'force-render'
] as const;

type SurfaceProfile = typeof surfaceProfiles[number];
type OverlayProfile = typeof overlayProfiles[number];
export type PopupSurfaceProfile = typeof popupSurfaceProfiles[number];

const rootSelector = '.ant-tooltip, .ant-popover, .ant-tooltip-unique-controlled';
const sharedSelector = '.ant-tooltip-unique-controlled';
const sharedOpenSelector = `${sharedSelector}:not(.ant-tooltip-hidden)`;
const stageSelector = '#popup-surface-stage';

/** Waits for owner updates, panel motion with motion disabled, and the initial geometry frame. */
async function settle(page: Page, stage: number) {
  const state = page.locator(stageSelector);
  await state.waitFor({ state: 'attached' });
  await page.waitForFunction(({ selector, expected }) =>
    document.querySelector(selector)?.textContent === expected,
  { selector: stageSelector, expected: String(stage) });

  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }));
}

/** Advances the owner without moving keyboard focus away from its current trigger. */
async function advance(page: Page, stage: number) {
  const button = page.locator('#popup-surface-next');
  await button.evaluate((node: HTMLButtonElement) => node.click());
  await settle(page, stage);
}

/** Reads authored root and container fields that remain comparable across popup implementations. */
async function readSurface(page: Page, profile: SurfaceProfile) {
  const selector = profile === 'shared' ? sharedOpenSelector : rootSelector;
  const popup = page.locator(selector).filter({ visible: true });
  await popup.waitFor();

  return popup.evaluate((node: HTMLElement) => {
    const container = node.querySelector<HTMLElement>('.ant-tooltip-container, .ant-popover-container');
    const markers = ['authored-root', 'semantic-root', 'ant-slider-tooltip', 'ant-popconfirm',
      'override-root'];

    return {
      classes: markers.filter(name => node.classList.contains(name)),
      root: {
        font: node.style.fontSize,
        top: node.style.paddingTop,
        left: node.style.paddingLeft,
        width: node.style.width,
        zIndex: node.style.zIndex
      },
      container: {
        className: container?.classList.contains('semantic-container'),
        bottom: container?.style.paddingBottom,
        lineHeight: container?.style.lineHeight,
        color: container?.style.backgroundColor
      }
    };
  });
}

/** Measures live replacement, explicit clears, and restoration on the same open panel. */
export async function observePopupSurface(page: Page, profile: SurfaceProfile) {
  await settle(page, 0);
  if (profile === 'shared' || profile === 'typography') {
    await page.locator('#popup-surface-trigger').hover();
  }

  const snapshots = [await readSurface(page, profile)];
  const paintedAfterClose: boolean[] = [];
  for (const stage of [1, 2, 3, 4]) {
    await advance(page, stage);
    if (profile === 'shared') {
      snapshots.push(await readSurface(page, profile));
      await page.locator('#popup-surface-next').hover();
      // The hidden state class is observable even when replacing React's CSS-in-JS scope class.
      await page.locator(sharedOpenSelector).waitFor({ state: 'hidden' });
      const painted = await page.locator(sharedSelector).evaluate(node =>
        node.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
      paintedAfterClose.push(painted);
      await page.locator('#popup-surface-trigger').hover();
    }

    snapshots.push(await readSurface(page, profile));
  }

  return { snapshots, paintedAfterClose };
}

/** Reads visible Slider text and excludes the shells retained by a closed popup. */
async function readOverlays(page: Page) {
  return page.locator('.ant-slider-tooltip').evaluateAll(nodes => nodes.flatMap(node => {
    if (!node.checkVisibility({ visibilityProperty: true, opacityProperty: true })) {
      return [];
    }
    const container = node.querySelector('.ant-tooltip-container');
    return [container?.textContent?.trim() ?? ''];
  }).sort());
}

/** Uses the same focused thumb while replacing authored content and its formatter. */
export async function observeSliderOverlay(page: Page, profile: OverlayProfile) {
  await settle(page, 0);
  await page.getByRole('slider').first().focus();
  await settle(page, 0);

  const snapshots = [await readOverlays(page)];
  for (const stage of [1, 2, 3, 4, 5, 6, 7]) {
    await advance(page, stage);
    snapshots.push(await readOverlays(page));
  }

  const focused = await page.getByRole('slider').first().evaluate(node => document.activeElement === node);
  return { profile, snapshots, focused };
}

/** Records a focus request while the Slider owner keeps a null formatter closed. */
export async function observeSliderOverlayRequest(page: Page) {
  await settle(page, 0);
  const handle = page.getByRole('slider');
  await handle.focus();
  await settle(page, 0);

  const overlays = await readOverlays(page);
  const description = await handle.getAttribute('aria-describedby');
  await page.locator('#popup-surface-next').focus();
  await settle(page, 0);

  const requests = await page.locator('#popup-surface-requests').textContent();
  return { overlays, description, requests: JSON.parse(requests ?? '[]') as boolean[] };
}

/** Checks initial content and refresh behavior in a force-rendered closed tooltip. */
export async function observeForcedSliderOverlay(page: Page) {
  const popup = page.locator('.ant-slider-tooltip');
  await settle(page, 0);
  await popup.waitFor({ state: 'attached' });

  /** Reads the retained payload alongside its current visibility. */
  async function read() {
    return popup.evaluate(node => ({
      text: node.textContent?.trim(),
      visible: node.checkVisibility()
    }));
  }

  const initial = await read();
  await advance(page, 1);
  const cached = await read();
  await advance(page, 2);
  const fresh = await read();

  return { initial, cached, fresh };
}
