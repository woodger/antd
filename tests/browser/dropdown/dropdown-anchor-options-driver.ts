// Measures the same trigger, popup, and alignment callback in both public Dropdowns.
import type { DropdownProps } from '@woodger/antd';
import type { Page } from '@playwright/test';

export const dropdownAnchorProfiles = [
  'click-point', 'click-point-stretch', 'element-fit', 'element-width-undefined',
  'context-element', 'context-point', 'context-undefined', 'hover-point', 'flipped-element'
] as const;
export type DropdownAnchorProfile = (typeof dropdownAnchorProfiles)[number];

/** Keeps explicit undefined distinct from a missing option at the upstream component boundary. */
export function getDropdownAnchorOptions(profile: DropdownAnchorProfile) {
  const base = {
    arrow: false,
    transitionName: '',
    mouseEnterDelay: 0,
    mouseLeaveDelay: 0,
    autoAdjustOverflow: false,
    rootClassName: 'dropdown-anchor-probe'
  } satisfies Partial<DropdownProps>;
  const profiles = {
    'click-point': { trigger: ['click'], alignPoint: true },
    'click-point-stretch': { trigger: ['click'], alignPoint: true, minOverlayWidthMatchTrigger: true },
    'element-fit': { trigger: ['click'], minOverlayWidthMatchTrigger: false },
    'element-width-undefined': { trigger: ['click'], minOverlayWidthMatchTrigger: undefined },
    'context-element': { trigger: ['contextMenu'], alignPoint: false },
    'context-point': { trigger: ['contextMenu'] },
    'context-undefined': { trigger: ['contextMenu'], alignPoint: undefined },
    'hover-point': { trigger: ['hover'], alignPoint: true },
    'flipped-element': { trigger: ['click'], placement: 'topRight', autoAdjustOverflow: true }
  } as const;

  return { ...base, ...profiles[profile] };
}

/** Reads position relative to the trigger so the reference can use equivalent host markup. */
export async function observeDropdownAnchor(page: Page, profile: DropdownAnchorProfile) {
  const trigger = page.locator('#dropdown-anchor-button');
  const update = page.locator('#dropdown-anchor-grow');
  await trigger.waitFor();
  const original = await trigger.elementHandle();

  /** Measures the panel after positioning and records the last delivered callback payload. */
  async function snapshot(step: string) {
    await page.evaluate(async () => {
      // Stretch reacts to the browser's ResizeObserver and its layout frame.
      for (let frame = 0; frame < 6; frame++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
    });
    return trigger.evaluate((element, { step, original }) => {
      const panel = document.querySelector<HTMLElement>('.dropdown-anchor-probe');
      const anchor = element.getBoundingClientRect();
      const bounds = panel?.getBoundingClientRect();
      const visible = Boolean(panel?.getClientRects().length);
      const align = document.getElementById('dropdown-anchor-align');
      const eventLog = document.getElementById('dropdown-anchor-events');
      const events: unknown = JSON.parse(eventLog?.textContent ?? '[]');

      return {
        step,
        anchorWidth: anchor.width,
        retained: element === original,
        panel: panel && visible && bounds ? {
          left: Math.round(bounds.left - anchor.left),
          top: Math.round(bounds.top - anchor.top),
          width: Math.round(bounds.width),
          placement: [...panel.classList].find(name => name.startsWith('ant-dropdown-placement-'))
            ?? null
        } : null,
        alignment: visible ? align?.textContent ?? '' : '',
        events
      };
    }, { step, original });
  }

  try {
    const frames = [await snapshot('initial')];
    const position = { x: 105, y: 15 };
    if (profile === 'hover-point') {
      await trigger.hover({ position });
    }
    else {
      const button = profile.startsWith('context-') ? 'right' : 'left';
      await trigger.click({ position, button });
    }
    frames.push(await snapshot('open'));

    if (profile === 'click-point-stretch') {
      await update.dispatchEvent('click');
      frames.push(await snapshot('resize-trigger'));
    }
    if (profile.startsWith('context-')) {
      await trigger.click({ position: { x: 168, y: 30 }, button: 'right' });
      frames.push(await snapshot('move-context-point'));
    }

    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    frames.push(await snapshot('resize-viewport'));

    if (profile === 'hover-point') {
      await page.mouse.move(12, 400);
    }
    else {
      await page.locator('#dropdown-anchor-away').click();
    }
    frames.push(await snapshot('dismiss'));
    return frames;
  }
  finally {
    await original?.dispose();
  }
}
