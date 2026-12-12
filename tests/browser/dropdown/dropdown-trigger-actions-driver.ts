// Replays delegated Dropdown trigger actions under the same clock in both runtimes.
import type { DropdownProps } from '@woodger/antd';
import type { Page } from '@playwright/test';

export const dropdownActionCases = {
  'focus-open': [
    'hover', 'focus', 'blur', 'outside-click', 'focus', 'click'
  ],
  'focus-delays': [
    'focus', 'wait:30', 'wait:60', 'focus-popup', 'wait:10', 'settle-blur'
  ],
  'hover-open-only': [
    'hover', 'click', 'leave', 'outside-click', 'escape'
  ],
  'click-hover-close': [
    'hover', 'click', 'click', 'leave', 'hover'
  ],
  'hide-only-override': [
    'hover', 'click', 'click', 'outside-click', 'escape'
  ],
  'open-actions-disabled': [
    'hover', 'click', 'focus', 'context-key'
  ],
  'context-toggle': [
    'click', 'context', 'context', 'context', 'click'
  ],
  'context-hover': [
    'hover', 'resize', 'leave', 'context-key'
  ],
  'pending-option-change': [
    'focus', 'update', 'wait:30', 'wait:50'
  ],
  'pending-unmount': [
    'focus', 'remove', 'wait:100'
  ],
  'controlled-hover': [
    'hover', 'leave', 'hover', 'leave'
  ],
  'touch-toggle': [
    'tap', 'wait:60', 'tap', 'wait:60'
  ],
  'touch-show-only': [
    'tap', 'wait:60', 'tap', 'wait:60', 'outside-click', 'escape'
  ]
} as const;

export type DropdownActionCase = keyof typeof dropdownActionCases;
export const dropdownActionNames = Object.keys(dropdownActionCases) as DropdownActionCase[];

/** Builds the effective options accepted by the published React Dropdown at runtime. */
export function getDropdownActionOptions(profile: DropdownActionCase, updated: boolean) {
  const profiles = {
    'focus-open': { trigger: ['hover'], showAction: ['focus'], hideAction: ['click'] },
    'focus-delays': { trigger: [], showAction: ['focus'], hideAction: ['focus'],
      focusDelay: 0.08, blurDelay: 0.06 },
    'hover-open-only': { trigger: ['click'], showAction: ['hover'], hideAction: [] },
    'click-hover-close': { trigger: ['hover'], showAction: ['click'], hideAction: ['hover'] },
    'hide-only-override': { trigger: ['click'], hideAction: [] },
    'open-actions-disabled': { trigger: ['hover', 'click', 'contextMenu'], showAction: [] },
    'context-toggle': { trigger: ['click'], showAction: ['contextMenu'], hideAction: ['contextMenu'] },
    'context-hover': { trigger: ['contextMenu'], showAction: ['hover'], hideAction: ['hover'] },
    'pending-option-change': updated ? { trigger: [] } : {
      trigger: [], showAction: ['focus'], hideAction: [], focusDelay: 0.1
    },
    'pending-unmount': { trigger: [], showAction: ['focus'], hideAction: [], focusDelay: 0.1 },
    'controlled-hover': { trigger: [], showAction: ['hover'], hideAction: [], open: false },
    'touch-toggle': { trigger: ['click'], showAction: ['hover'], hideAction: ['hover'],
      mouseEnterDelay: 0.04, mouseLeaveDelay: 0.04 },
    'touch-show-only': { trigger: ['click'], showAction: ['hover'], hideAction: [],
      mouseEnterDelay: 0.04 }
  } satisfies Record<DropdownActionCase, Partial<DropdownProps>>;

  return {
    rootClassName: 'dropdown-actions-probe',
    transitionName: '',
    mouseEnterDelay: 0,
    mouseLeaveDelay: 0,
    ...profiles[profile]
  };
}

/** Records visibility and callback order after each user action or timer boundary. */
export async function observeDropdownActions(page: Page, profile: DropdownActionCase) {
  const trigger = page.locator('#dropdown-action-trigger');
  const outside = page.locator('#dropdown-action-outside');
  await trigger.waitFor();
  const start = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: start });
  const paused = new Date(start.valueOf() + 1000);
  await page.clock.pauseAt(paused);

  /** Uses actual pointer and focus events, with direct control over the delayed timer steps. */
  async function perform(step: string) {
    switch (step) {
      case 'hover':
        await trigger.hover();
        return;
      case 'leave':
        await page.mouse.move(610, 355);
        return;
      case 'focus':
        await trigger.focus();
        return;
      case 'blur':
        await outside.focus();
        return;
      case 'focus-popup':
        await page.locator('#dropdown-action-input').focus();
        return;
      case 'click':
        await trigger.click();
        return;
      case 'outside-click':
        await outside.click();
        return;
      case 'context':
        await trigger.click({ button: 'right' });
        return;
      case 'context-key':
        await trigger.dispatchEvent('contextmenu', { button: 2 });
        return;
      case 'escape':
        await page.keyboard.press('Escape');
        return;
      case 'tap':
        await trigger.tap();
        return;
      case 'update':
        await page.locator('#dropdown-action-update').dispatchEvent('click');
        return;
      case 'remove':
        await page.locator('#dropdown-action-remove').dispatchEvent('click');
        return;
      case 'resize':
        await page.evaluate(() => window.dispatchEvent(new Event('resize')));
        return;
      case 'settle-blur': {
        await page.clock.runFor(90);
        // The browser releases focus when it applies display:none to the closed popup.
        await page.waitForFunction(() => !document.getElementById('dropdown-action-input')
          ?.matches(':focus'), undefined, { polling: 20 });
        return;
      }
    }

    if (step.startsWith('wait:')) {
      await page.clock.runFor(Number(step.slice(5)));
      return;
    }
    throw new Error(`Unknown Dropdown action ${step}`);
  }

  /** Reads the actual popup rather than the state of the trigger wrapper. */
  function snapshot(step: string) {
    return page.evaluate(action => {
      const panel = document.querySelector('.dropdown-actions-probe');
      const log = document.getElementById('dropdown-action-events');
      const events: unknown = JSON.parse(log?.textContent ?? '[]');
      return {
        step: action,
        visible: Boolean(panel?.getClientRects().length),
        focus: document.activeElement?.id || null,
        events
      };
    }, step);
  }

  const frames = [await snapshot('initial')];
  for (const step of dropdownActionCases[profile]) {
    await perform(step);
    await page.clock.runFor(20);
    frames.push(await snapshot(step));
  }
  return frames;
}
