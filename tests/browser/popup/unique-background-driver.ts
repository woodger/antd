// Captures shared background ownership and inline styles in the React and Svelte fixtures.
import type { Page } from '@playwright/test';
import type { TooltipProps } from '@woodger/antd';

export const backgroundOwners = [
  'tooltip', 'popover', 'popconfirm', 'slider', 'typography', 'avatar'
] as const;
export const uniqueBackgroundProfiles = [
  ...backgroundOwners, 'standalone', 'priority', 'transfer'
] as const;
const backgroundSelector = '.ant-tooltip-unique-container, .ant-popover-unique-container';
const panelSelector = '.unique-background-panel';

export type BackgroundOwner = typeof backgroundOwners[number];
export type UniqueBackgroundProfile = typeof uniqueBackgroundProfiles[number];
type BackgroundOptions = Pick<TooltipProps, 'uniqueContainerClassName' | 'uniqueContainerStyle'>;
type PopupMotion = NonNullable<TooltipProps['popupMotion']>;
type End = NonNullable<PopupMotion['onAppearEnd']>;
export type BackgroundPhase = {
  target: 'background' | 'panel';
  width: string;
  height: string;
  opacity: string;
  paddingLeft: string;
  deadline: boolean;
};

/** Exercises independent overrides, explicit empty values, and restoration by omission. */
export function uniqueBackgroundOverride(stage: number): BackgroundOptions {
  switch (stage) {
    case 1: return { uniqueContainerClassName: 'replacement-background' };
    case 2: return { uniqueContainerStyle: { paddingLeft: 15, backgroundColor: 'rgb(1, 2, 3)' } };
    case 3: return {
      uniqueContainerClassName: 'replacement-background',
      uniqueContainerStyle: { paddingLeft: 17, opacity: 0.4, backgroundColor: 'rgb(6, 5, 4)' }
    };
    case 4: return { uniqueContainerClassName: '', uniqueContainerStyle: {} };
    case 5: return { uniqueContainerClassName: undefined, uniqueContainerStyle: undefined };
    default: return {};
  }
}

/** Keeps the body styles fixed so measurements distinguish the author's background from its sibling. */
export function backgroundSurface(profile: UniqueBackgroundProfile, stage: number) {
  const authored: BackgroundOptions = profile === 'priority' ? {
    uniqueContainerStyle: stage === 0
      ? { width: undefined, height: null, opacity: '', paddingLeft: 0 }
      : { width: 171, height: 52, opacity: 0, paddingLeft: 0 }
  } : uniqueBackgroundOverride(profile === 'standalone' ? 3 : stage);
  return {
    title: 'Background payload',
    rootClassName: 'unique-background-panel',
    classNames: profile === 'slider' ? undefined : { container: 'semantic-background-slot' },
    styles: { root: { fontSize: 16 }, container: { paddingLeft: 11, backgroundColor: 'rgb(4, 5, 6)' } },
    placement: profile === 'priority' ? 'bottom' : undefined,
    trigger: 'hover' as const,
    unique: profile !== 'standalone',
    mouseEnterDelay: 0,
    mouseLeaveDelay: profile === 'transfer' ? 0.15 : 0,
    ...authored
  } satisfies Omit<TooltipProps, 'children'>;
}

/** Records the active inline frame after both generated geometry and authored styles were applied. */
export function createBackgroundPriorityMotion(record: (frame: BackgroundPhase) => void): PopupMotion {
  /** Supplies values the author can replace or explicitly clear on the background only. */
  function active() {
    return { width: 125, height: 57, opacity: 0.6, paddingLeft: 9 };
  }

  /** Reads both motion nodes without imposing an order on their separate deadlines. */
  const end: End = (node, event) => {
    const target = node.classList.contains('ant-tooltip-unique-container') ? 'background' : 'panel';
    const { width, height, opacity, paddingLeft } = node.style;
    record({ target, width, height, opacity, paddingLeft, deadline: 'deadline' in event });
  };

  return {
    motionName: 'unique-background-priority',
    motionDeadline: 80,
    onAppearActive: active,
    onAppearEnd: end,
    onEnterActive: active,
    onEnterEnd: end
  };
}

/** Selects the component's own pointer target, including the two delegated controls. */
export function getBackgroundTrigger(page: Page, profile: UniqueBackgroundProfile) {
  if (profile === 'slider') {
    return page.locator('.ant-slider-handle');
  }
  if (profile === 'avatar') {
    return page.getByText('+1', { exact: true });
  }
  return page.locator('#unique-background-trigger');
}

/** Moves over the visual thumb, which the native range input covers in Svelte. */
async function hoverBackgroundTrigger(page: Page, profile: BackgroundOwner | 'standalone') {
  const trigger = getBackgroundTrigger(page, profile);
  if (profile !== 'slider') {
    await trigger.hover();
    return;
  }

  const rect = await trigger.boundingBox();
  if (!rect) {
    throw new Error('The Slider handle has no visible bounds');
  }

  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
}

/** Flushes owner changes and closing effects before sampling the next stable state. */
async function nextFrame(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

/** Mutates the owner while the pointer stays within its trigger. */
async function advanceOwner(page: Page, stage: number) {
  await page.locator('#unique-background-next').evaluate((button: HTMLButtonElement) => button.click());
  await page.waitForFunction(stage => Number(
    document.querySelector('#unique-background-stage')?.textContent
  ) === stage, stage);
  await nextFrame(page);
}

/** Reads the shared background, body and root separately on both implementations. */
async function observeSurface(page: Page) {
  return page.evaluate(({ backgroundSelector, panelSelector }) => {
    /** Captures the semantic and direct class markers and selected CSS properties. */
    function read(node: HTMLElement | null) {
      if (!node) return null;
      return {
        semantic: node.classList.contains('semantic-background-slot'),
        replacement: node.classList.contains('replacement-background'),
        padding: node.style.paddingLeft,
        opacity: node.style.opacity,
        color: node.style.backgroundColor
      };
    }
    const panel = document.querySelector<HTMLElement>(panelSelector);
    return {
      background: read(document.querySelector<HTMLElement>(backgroundSelector)),
      body: read(panel?.querySelector<HTMLElement>('.ant-tooltip-container, .ant-popover-container') ?? null),
      root: { style: read(panel), fontSize: panel?.style.fontSize }
    };
  }, { backgroundSelector, panelSelector });
}

/** Shows that style and class overrides change only when the shared panel reacquires the owner. */
export async function observeUniqueBackground(page: Page, profile: BackgroundOwner | 'standalone') {
  const panel = page.locator(panelSelector);
  await hoverBackgroundTrigger(page, profile);
  await panel.waitFor();
  await nextFrame(page);

  const initial = await observeSurface(page);
  const updates: { live: typeof initial; acquired: typeof initial }[] = [];
  if (profile !== 'standalone') {
    for (const stage of [1, 2, 3, 4, 5, 6]) {
      await advanceOwner(page, stage);
      const live = await observeSurface(page);

      await page.mouse.move(0, 0);
      await panel.waitFor({ state: 'hidden' });
      await hoverBackgroundTrigger(page, profile);
      await panel.waitFor();
      await nextFrame(page);

      updates.push({ live, acquired: await observeSurface(page) });
    }
  }
  return { initial, updates };
}

/** Coordinates the two phase deadlines and samples sizing again after both phases finish. */
export async function observeBackgroundPriority(page: Page) {
  const trigger = getBackgroundTrigger(page, 'priority');
  const observations = [];
  for (const stage of [0, 1]) {
    if (stage) {
      await page.mouse.move(0, 0);
      await page.locator(panelSelector).waitFor({ state: 'hidden' });
      await advanceOwner(page, stage);
    }
    await trigger.hover();
    const count = (stage + 1) * 2;
    await page.waitForFunction(count => {
      const output = document.querySelector('#unique-background-motion')?.textContent;
      return output && JSON.parse(output).length === count;
    }, count);
    await nextFrame(page);
    const frame = await page.locator(backgroundSelector).evaluate(node => {
      const css = getComputedStyle(node);
      return { width: css.width, height: css.height, minWidth: css.minWidth, minHeight: css.minHeight };
    });
    const output = await page.locator('#unique-background-motion').textContent();
    const captured: BackgroundPhase[] = JSON.parse(output ?? '[]').slice(-2);
    observations.push({
      phases: captured.sort((a, b) => a.target.localeCompare(b.target)),
      settled: frame
    });
  }
  return observations;
}

/** Compares the rendered width and height endpoints of an actual background handoff. */
export async function observeBackgroundTransfer(page: Page) {
  const panel = page.locator(panelSelector);
  const background = page.locator(backgroundSelector);
  await getBackgroundTrigger(page, 'transfer').hover();
  await panel.waitFor();
  await page.waitForFunction(selector =>
    document.querySelector(selector)?.getAnimations().length === 0, backgroundSelector);

  await page.locator('#unique-background-next-owner').hover();
  await page.waitForFunction(selector =>
    document.querySelector(selector)?.textContent?.trim() === 'Second payload', panelSelector);
  await page.waitForFunction(selector => document.querySelector(selector)?.getAnimations()
    .some(animation => (animation.effect as KeyframeEffect).getKeyframes()
      .some(frame => frame.width === '141px')), backgroundSelector);

  const sizes = await background.evaluate(node => {
    const frames = node.getAnimations().flatMap(animation =>
      (animation.effect as KeyframeEffect).getKeyframes());
    return {
      width: frames.filter(frame => frame.width !== undefined).map(frame => frame.width),
      height: frames.filter(frame => frame.height !== undefined).map(frame => frame.height)
    };
  });
  return sizes;
}
