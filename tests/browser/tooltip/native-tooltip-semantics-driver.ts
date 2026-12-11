import type { TooltipSemanticProps } from '@woodger/antd';
import type { Page } from '@playwright/test';

export const nativeTooltipProfiles = ['table-header', 'table-icon', 'menu'] as const;
export type NativeTooltipProfile = (typeof nativeTooltipProfiles)[number];

/** Records the declared options separately from the visibility and content of the surface. */
export function readNativeTooltipProps(
  props: TooltipSemanticProps,
  localContainer: TooltipSemanticProps['getPopupContainer']
) {
  return {
    title: props.title ?? null,
    overlay: props.overlay ?? null,
    open: props.open ?? null,
    placement: props.placement ?? null,
    target: 'target' in props ? props.target : null,
    trigger: props.trigger,
    mouseEnterDelay: props.mouseEnterDelay,
    mouseLeaveDelay: props.mouseLeaveDelay,
    topOffset: props.builtinPlacements.top?.offset,
    localContainer: props.getPopupContainer === localContainer,
    containerAlias: props.getTooltipContainer === localContainer
  };
}

/** Checks the callback data before mounting and the styles applied on the original native anchor. */
export async function observeNativeTooltipSemantics(page: Page, profile: NativeTooltipProfile) {
  const selector = profile === 'menu' ? '[role="menuitem"]'
    : profile === 'table-icon' ? '.ant-table-column-sorter' : '.ant-table-column-sorters';
  const anchor = page.locator('#native-tooltip-owner').locator(selector);
  await anchor.waitFor();
  const original = await anchor.elementHandle();
  const start = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: start });
  const paused = new Date(start.valueOf() + 1000);
  await page.clock.pauseAt(paused);

  /** Samples the latest value from each callback and its visible CSS result. */
  async function snapshot() {
    await page.clock.runFor(120);
    return page.evaluate(() => {
      const output = document.getElementById('native-tooltip-records');
      const popup = document.querySelector<HTMLElement>('.native-tooltip-probe');
      return {
        calls: JSON.parse(output?.textContent || '{}') as Record<string, unknown>,
        popup: popup && {
          text: popup.textContent?.trim(),
          classes: [...popup.classList].filter(token => token.startsWith('probe-')).sort(),
          outline: [popup.style.outlineWidth, popup.style.outlineStyle]
        }
      };
    });
  }

  const closed = await snapshot();
  await page.locator('#native-tooltip-change').dispatchEvent('click');
  const changedWhileClosed = await snapshot();

  let collapsed;
  if (profile === 'menu') {
    await page.locator('#native-tooltip-collapse').dispatchEvent('click');
    collapsed = await snapshot();
  }
  await page.locator('#native-tooltip-open').dispatchEvent('click');
  const open = await snapshot();
  await page.locator('#native-tooltip-change').dispatchEvent('click');
  const updated = await snapshot();
  const retained = await anchor.evaluate((node, first) => node === first, original);
  await original?.dispose();

  return { closed, changedWhileClosed, collapsed: collapsed ?? null, open, updated, retained };
}
