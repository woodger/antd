import type { TooltipSemanticProps } from '@woodger/antd';
import type { Page } from '@playwright/test';

export const tooltipTitles = ['Initial styled title', 'Updated styled title'] as const;

/** Captures the options that can change authored semantic classes and styles. */
export function readTypographyTooltipProps(
  props: TooltipSemanticProps,
  localContainer: TooltipSemanticProps['getPopupContainer']
) {
  const overlay = props.overlay;
  const producer = typeof overlay === 'function'
    || Boolean(overlay && typeof overlay === 'object' && 'render' in overlay);
  return {
    title: typeof props.title === 'string' ? props.title : null,
    overlay: producer ? 'producer' : overlay,
    open: props.open,
    disabled: props.disabled,
    trigger: props.trigger,
    mouseEnterDelay: props.mouseEnterDelay,
    mouseLeaveDelay: props.mouseLeaveDelay,
    destroyOnHidden: props.destroyOnHidden,
    topOffset: props.builtinPlacements.top?.offset,
    localContainer: props.getPopupContainer === localContainer
  };
}

/** Observes updates on both sides of the first popup mount and after an editor gains focus. */
export async function observeTypographyTooltipSemantics(page: Page) {
  const anchor = page.locator('#semantic-trigger');
  const change = page.locator('#semantic-change');
  const draft = page.locator('#semantic-draft');
  const start = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: start });
  const paused = new Date(start.valueOf() + 1000);
  await page.clock.pauseAt(paused);
  await anchor.waitFor();

  /** Reads callback data and the actual appearance after applying the current options. */
  async function snapshot() {
    await page.clock.runFor(120);
    return page.evaluate(() => {
      const output = document.getElementById('semantic-records');
      const popup = document.querySelector<HTMLElement>('.semantic-audit');
      const editor = popup?.querySelector<HTMLInputElement>('#semantic-draft');
      const focused = editor === document.activeElement;
      return {
        calls: JSON.parse(output?.textContent ?? '{}') as Record<string, unknown>,
        popup: popup && {
          classes: [...popup.classList].filter(name => name.startsWith('audit-')).sort(),
          outline: [popup.style.outlineWidth, popup.style.outlineStyle],
          draft: editor?.value,
          focused,
          selection: focused && editor ? [editor.selectionStart, editor.selectionEnd] : null
        }
      };
    });
  }

  const closed = await snapshot();
  await change.dispatchEvent('click');
  const changedWhileClosed = await snapshot();

  await anchor.hover();
  await page.locator('#semantic-open').dispatchEvent('click');
  const open = await snapshot();
  await draft.fill('Edited overlay draft');
  await draft.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 6));
  const original = await draft.elementHandle();

  await change.dispatchEvent('click');
  const changedWhileOpen = await snapshot();
  const retained = await draft.evaluate((node, before) => node === before, original);
  await original?.dispose();

  return { closed, changedWhileClosed, open, changedWhileOpen, retained };
}
