// Records alignment from real DOM rectangles relative to the matched placement's points.
import type { Page } from '@playwright/test';
import type { TooltipAlignConfig, TooltipProps } from '@woodger/antd';

export const directPlacementProfiles = [
  'tooltip', 'tooltip-shared', 'popover', 'popover-shared', 'popconfirm', 'popconfirm-shared',
  'slider', 'slider-shared', 'typography', 'typography-shared',
  'placement-only', 'alignment-classes', 'alignment-classes-shared', 'edge', 'handoff'
] as const;
export type DirectPlacementProfile = typeof directPlacementProfiles[number];
type PlacementOptions = Pick<TooltipProps, 'popupPlacement' | 'popupAlign' | 'builtinPlacements'>;

const panelSelector = '.direct-placement-panel';
const placementPoints: Readonly<Record<string, readonly [string, string]>> = {
  top: ['bc', 'tc'], bottom: ['tc', 'bc'], left: ['cr', 'cl'], right: ['cl', 'cr'],
  topLeft: ['bl', 'tl'], topRight: ['br', 'tr'], bottomLeft: ['tl', 'bl'], bottomRight: ['tr', 'br'],
  guide: ['tl', 'br']
};

/** Identifies the delegate and whether it shares a Trigger surface. */
export function describeDirectPlacement(profile: DirectPlacementProfile) {
  const family = profile === 'edge' ? 'popover'
    : profile === 'placement-only' || profile.startsWith('alignment-classes') || profile === 'handoff'
      ? 'tooltip' : profile.split('-')[0];
  return { family, shared: profile.endsWith('-shared') || profile === 'handoff' };
}

/** Changes each raw option independently, including omission, clearing, and a named preset. */
export function directPlacementOptions(profile: DirectPlacementProfile, stage: number): PlacementOptions {
  if (profile === 'edge') {
    return {
      popupPlacement: 'bottomRight',
      popupAlign: { htmlRegion: 'visible', overflow: { adjustY: true } }
    };
  }
  if (profile === 'placement-only') {
    return stage ? { popupPlacement: undefined } : { popupPlacement: 'right' };
  }

  switch (stage) {
    case 1: return { popupPlacement: 'right' };
    case 2: return { popupAlign: { offset: [13, -18], dynamicInset: false } };
    case 3: return {
      popupPlacement: 'bottomLeft',
      popupAlign: { offset: [11, 17], targetOffset: [2, 3], dynamicInset: false }
    };
    case 4: return { popupAlign: undefined };
    case 5: return { popupPlacement: undefined, popupAlign: undefined };
    case 6: return {
      popupPlacement: 'guide',
      popupAlign: undefined,
      builtinPlacements: { guide: { points: ['tl', 'br'], offset: [10, 15], targetOffset: [2, 1] } }
    };
    case 7: return { popupPlacement: 'missing', popupAlign: undefined };
    default: return {};
  }
}

/** Exposes the actual alignment accepted by the author callback through its returned CSS class. */
export function placementAlignmentClass(align: TooltipAlignConfig) {
  return `direct-points-${align.points?.join('_') || 'none'}_offset-${align.offset?.join('_') || 'none'}`
    + `_target-${align.targetOffset?.join('_') || 'none'}`;
}

/** Pins the popup and anchor dimensions so geometry follows the alignment rather than text metrics. */
export function directPlacementSurface(profile: DirectPlacementProfile, stage: number, open: boolean) {
  return {
    title: 'Placement payload',
    open,
    rootClassName: 'direct-placement-panel',
    popupStyle: { width: 144, height: 46 },
    placement: 'top',
    align: profile === 'placement-only' || profile === 'edge'
      ? undefined : { offset: [3, -12], targetOffset: [4, 2] },
    getPopupClassNameFromAlign: profile.startsWith('alignment-classes') ? placementAlignmentClass : undefined,
    autoAdjustOverflow: profile === 'edge',
    unique: describeDirectPlacement(profile).shared,
    mouseEnterDelay: 0,
    mouseLeaveDelay: 0,
    ...directPlacementOptions(profile, stage)
  } satisfies Omit<TooltipProps, 'children'>;
}

/** Allows visibility and the positioning frame to commit before inspecting the panel. */
async function afterAlignment(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

/** Waits for the owner controls while leaving pointer and focus where they are. */
async function ownerAction(page: Page, action: 'next' | 'open') {
  await page.locator(`#direct-placement-${action}`).evaluate((button: HTMLButtonElement) => button.click());
  await afterAlignment(page);
}

/** Reads the popup displacement relative to the anchor edge or center selected by the class. */
export async function readDirectPlacement(
  page: Page,
  profile: DirectPlacementProfile,
  target = '#direct-placement-anchor'
) {
  const selector = describeDirectPlacement(profile).family === 'slider' ? '.ant-slider-handle' : target;
  const panel = page.locator(panelSelector);
  await panel.waitFor();
  await afterAlignment(page);

  return panel.evaluate((node, { placements, selector }) => {
    const target = document.querySelector(selector);
    if (!target) {
      throw new Error('Missing the placement anchor');
    }
    const classes = [...node.classList];
    const placement = classes.find(name => /^ant-(tooltip|popover)-placement-/.test(name))
      ?.replace(/^ant-(tooltip|popover)-placement-/, '') ?? null;
    const callback = classes.find(name => name.startsWith('direct-points-')) ?? null;
    const [popupPoint, anchorPoint] = (placement && placements[placement]) || ['cc', 'cc'];

    /** Returns the physical point corresponding to the placement's two-letter code. */
    function locate(rect: DOMRect, code: string) {
      return {
        x: code[1] === 'l' ? rect.left : code[1] === 'r' ? rect.right : rect.left + rect.width / 2,
        y: code[0] === 't' ? rect.top : code[0] === 'b' ? rect.bottom : rect.top + rect.height / 2
      };
    }

    const from = locate(target.getBoundingClientRect(), anchorPoint);
    const to = locate(node.getBoundingClientRect(), popupPoint);
    return {
      placement,
      callback,
      offset: [Math.round(to.x - from.x) || 0, Math.round(to.y - from.y) || 0]
    };
  }, { placements: placementPoints, selector });
}

/** Checks live standalone geometry and the shared panel's acquisition boundary. */
export async function observeDirectPlacement(page: Page, profile: DirectPlacementProfile) {
  const { family, shared } = describeDirectPlacement(profile);
  if (family === 'typography') {
    // The React ellipsis tooltip measures truncation on its first hover.
    await page.locator('#direct-placement-anchor').hover();
  }
  await ownerAction(page, 'open');
  const initial = await readDirectPlacement(page, profile);
  const live = [];
  const reopened = [];
  const stages = profile === 'edge' ? 0 : profile === 'placement-only' ? 1 : 8;

  for (let stage = 1; stage <= stages; stage += 1) {
    await ownerAction(page, 'next');
    live.push(await readDirectPlacement(page, profile));
    if (shared) {
      await ownerAction(page, 'open');
      await page.locator(panelSelector).waitFor({ state: 'hidden' });
      await ownerAction(page, 'open');
      reopened.push(await readDirectPlacement(page, profile));
    }
  }
  return { initial, live, reopened };
}

/** Follows the same surface from one trigger to another with different direct alignment. */
export async function observeDirectHandoff(page: Page) {
  await ownerAction(page, 'open');
  const first = await readDirectPlacement(page, 'handoff');
  const panel = page.locator(panelSelector);
  const original = await panel.elementHandle();
  try {
    await ownerAction(page, 'next');
    await panel.getByText('Second payload', { exact: true }).waitFor();
    const second = await readDirectPlacement(page, 'handoff', '#direct-placement-second');
    const retained = await panel.evaluate((node, before) => node === before, original);
    return { first, second, retained };
  }
  finally {
    await original.dispose();
  }
}
