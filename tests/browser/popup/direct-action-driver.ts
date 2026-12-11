// Compares authored trigger actions while recording actual visibility and requests separately.
import type { Page } from '@playwright/test';
import type { TooltipProps } from '@woodger/antd';

type ActionOptions = Pick<TooltipProps,
  'trigger' | 'action' | 'showAction' | 'hideAction' | 'open' | 'unique' | 'mouseEnterDelay'>;

const profiles = {
  'tooltip-inherits': { trigger: 'click' },
  'tooltip-hover': { trigger: 'click', action: 'hover' },
  'tooltip-undefined': { trigger: 'click', action: undefined },
  'tooltip-empty': { trigger: 'click', action: [] },
  'tooltip-focus': { trigger: 'click', action: 'focus' },
  'tooltip-context': { trigger: 'hover', action: 'contextMenu' },
  'tooltip-array': { trigger: 'hover', action: ['click', 'focus'] },
  'tooltip-split': { trigger: 'focus', action: 'click', showAction: ['hover'], hideAction: ['click'] },
  'tooltip-live': { trigger: 'focus', action: 'click' },
  'tooltip-delayed': { trigger: 'focus', action: 'hover', mouseEnterDelay: 0.5 },
  'tooltip-shared': { trigger: 'hover', action: 'click', unique: true },
  'popover-click': { trigger: 'hover', action: 'click' },
  'popconfirm-focus': { trigger: 'click', action: 'focus' },
  'popconfirm-undefined': { trigger: 'click', action: undefined },
  'slider-controlled': { trigger: 'hover', action: 'click', open: false },
  'slider-open': { trigger: 'hover', action: 'click', open: true },
  'typography-click': { trigger: 'hover', action: 'click' },
  'avatar-click': { trigger: 'hover', action: 'click' },
  'rate-click': { trigger: 'hover', action: 'click' },
  'float-click': { trigger: 'hover', action: 'click' },
  'form-click': { trigger: 'hover', action: 'click' },
  'menu-click': { trigger: 'hover', action: 'click' },
  'table-click': { trigger: 'hover', action: 'click' }
} as const satisfies Record<string, ActionOptions>;

export type DirectActionProfile = keyof typeof profiles;
export const directActionProfiles = Object.keys(profiles) as DirectActionProfile[];

/** Keeps omission and explicit undefined separate when changing the owner's action. */
export function directActionOptions(profile: DirectActionProfile, revision = 0): ActionOptions {
  if (profile === 'tooltip-delayed' && revision > 0) {
    return { trigger: 'focus' };
  }
  if (profile !== 'tooltip-live' || revision === 0) {
    return profiles[profile];
  }

  return revision === 1 ? { trigger: 'focus', action: 'hover' } : { trigger: 'focus' };
}

/** Selects each real trigger without using its framework-specific wrapper. */
function getTrigger(page: Page, profile: DirectActionProfile) {
  const family = profile.split('-')[0];
  switch (family) {
    case 'slider': return page.locator('.ant-slider [role="slider"], .ant-slider input[type="range"]').first();
    case 'avatar': return page.locator('.ant-avatar-group-more, .ant-avatar-group > .ant-avatar').last();
    case 'rate': return page.locator('.ant-rate [role="radio"]').first();
    case 'float': return page.locator('button.ant-float-btn');
    case 'form': return page.locator('.ant-form-item-tooltip');
    case 'menu': return page.locator('.ant-menu [role="menuitem"]').first();
    case 'table': return page.locator('.ant-table-column-sorters');
    default: return page.locator('#direct-action-trigger');
  }
}

/** Samples every action after owner updates, including when no request was sent. */
export async function observeDirectAction(page: Page, profile: DirectActionProfile) {
  const trigger = getTrigger(page, profile);
  const panel = page.locator('.direct-action-panel');
  const outside = page.locator('#direct-action-outside');
  const change = page.locator('#direct-action-change');
  const log = page.locator('#direct-action-log');
  const frames: { step: string; visible: boolean; requests: boolean[]; }[] = [];
  let previousCount = 0;

  await trigger.waitFor();

  /** Waits for the browser and owner to reflect one input event before reading it. */
  async function step(name: string, action?: () => Promise<void>) {
    await action?.();
    const allRequests = await log.evaluate(async node => {
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      return JSON.parse(node.textContent ?? '[]') as boolean[];
    });
    frames.push({ step: name, visible: await panel.isVisible(), requests: allRequests.slice(previousCount) });
    previousCount = allRequests.length;
  }

  await step('initial');
  if (profile === 'tooltip-live') {
    await step('open with click', () => trigger.dispatchEvent('click'));
    await step('change to hover', () => change.dispatchEvent('click'));
    await step('enter', () => trigger.hover());
    await step('leave', () => outside.hover());
    await step('ignore click', () => trigger.dispatchEvent('click'));
    await step('open with hover', () => trigger.hover());
    await step('close with leave', () => outside.hover());
    await step('remove action', () => change.dispatchEvent('click'));
    await step('open with focus', () => trigger.focus());
    await step('close with blur', () => outside.focus());
    return frames;
  }
  if (profile === 'tooltip-delayed') {
    await step('schedule hover', () => trigger.hover());
    await step('remove action', () => change.dispatchEvent('click'));
    await step('settle pending hover', () => panel.waitFor());
    await step('focus', () => trigger.focus());
    await step('close with blur', () => outside.focus());
    return frames;
  }

  await step('enter', () => trigger.hover());
  await step('leave', () => outside.hover());
  await step('focus', () => trigger.focus());
  await step('blur', () => outside.focus());
  await step('click', () => trigger.dispatchEvent('click'));
  await step('outside click', () => outside.click());
  await step('context menu', () => trigger.dispatchEvent('contextmenu'));
  await step('outside after context menu', () => outside.click());
  return frames;
}
