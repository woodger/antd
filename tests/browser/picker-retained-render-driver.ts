// Records retained panel data separately from live picker context in both renderers.
import type { Page } from '@playwright/test';

export interface PickerRetainedRenderCase {
  id: string;
  kind: 'date' | 'range' | 'time' | 'time-range' | 'datetime' | 'datetime-range';
  change: 'selection' | 'rules' | 'context' | 'semantics' | 'direction' | 'picker';
  replacement?: boolean;
}

export const pickerRetainedRenderCases: readonly PickerRetainedRenderCase[] = [
  { id: 'date-selection', kind: 'date', change: 'selection' },
  { id: 'range-selection', kind: 'range', change: 'selection' },
  { id: 'time-selection', kind: 'time', change: 'selection' },
  { id: 'time-range-selection', kind: 'time-range', change: 'selection' },
  { id: 'datetime-selection', kind: 'datetime', change: 'selection' },
  { id: 'datetime-range-selection', kind: 'datetime-range', change: 'selection' },
  { id: 'date-rules', kind: 'date', change: 'rules' },
  { id: 'time-rules', kind: 'time', change: 'rules' },
  { id: 'range-rules', kind: 'range', change: 'rules' },
  { id: 'time-range-rules', kind: 'time-range', change: 'rules' },
  { id: 'datetime-rules', kind: 'datetime', change: 'rules' },
  { id: 'datetime-range-rules', kind: 'datetime-range', change: 'rules' },
  { id: 'date-replacement', kind: 'date', change: 'selection', replacement: true },
  { id: 'range-replacement', kind: 'range', change: 'selection', replacement: true },
  { id: 'time-replacement', kind: 'time', change: 'selection', replacement: true },
  { id: 'time-range-replacement', kind: 'time-range', change: 'selection', replacement: true },
  { id: 'date-context', kind: 'date', change: 'context' },
  { id: 'range-context', kind: 'range', change: 'context' },
  { id: 'date-replacement-context', kind: 'date', change: 'context', replacement: true },
  { id: 'range-replacement-context', kind: 'range', change: 'context', replacement: true },
  { id: 'time-context', kind: 'time', change: 'semantics' },
  { id: 'time-range-context', kind: 'time-range', change: 'semantics' },
  { id: 'date-direction', kind: 'date', change: 'direction' },
  { id: 'range-direction', kind: 'range', change: 'direction' },
  { id: 'range-picker-mode', kind: 'range', change: 'picker' }
];

export const pickerRetainedValue = '2026-05-14T10:20:30';
export const pickerRetainedView = '2026-09-08T15:43:25';
export const pickerRetainedClock = '2026-05-20T09:30:45Z';
export const pickerRetainedViewport = { width: 1040, height: 840 };

declare global {
  interface Window {
    pickerRetainedNodes?: (Element | null)[];
  }
}

/** Marks semantic slots with the owning revision using matching class and CSS values. */
export function pickerRetainedPresentation(revision: number) {
  const slots = ['root', 'container', 'body', 'item', 'footer'];
  const classes = Object.fromEntries(slots.map(name => {
    const root = name === 'root' ? 'retained-picker-popup ' : '';
    return [name, root + name + '-' + revision];
  }));
  const styles = Object.fromEntries(slots.map(name => [name, {
    ['--retained-' + name]: String(revision)
  }]));
  return { classNames: { popup: classes }, styles: { popup: styles } };
}

/** Reads the picker and its owned surface after the current layout settles. */
async function readFrame(page: Page, step: string) {
  return page.evaluate(async step => {
    for (let index = 0; index < 5; index++) {
      const frame = new Promise(requestAnimationFrame);
      await frame;
    }
    const popup = document.querySelector('.retained-picker-popup');
    const container = popup?.querySelector('[class*="-panel-container"]');
    const footer = popup?.querySelector('[class*="-footer"]');
    const layout = popup?.querySelector('[class*="-panel-layout"]');
    const confirm = popup?.querySelector<HTMLButtonElement>('[data-retained-confirm]');
    const replacement = popup?.querySelector<HTMLElement>('[data-retained-replacement]');
    const current = popup?.querySelector<HTMLButtonElement>(
      '[data-picker-current], [class*="-now-btn"], [class*="-today-btn"]'
    );
    const calendar = popup?.querySelector('table');
    const heading = popup?.querySelector('[class*="-header-view"]');
    const range = popup?.querySelector('[class*="-range-wrapper"]');
    const panel = popup?.querySelector('[class$="-panel"], [class*="-panel "]');
    const nodes = [popup, container ?? null, footer ?? null, replacement ?? null];
    if (step === 'opened') {
      window.pickerRetainedNodes = nodes;
    }

    /** Reads a semantic slot through the classes and CSS applied to its actual DOM node. */
    function slot(node: Element | undefined | null, name: string) {
      if (!(node instanceof HTMLElement)) {
        return null;
      }

      return {
        revised: node.classList.contains(name + '-1'),
        style: node.style.getPropertyValue('--retained-' + name)
      };
    }

    /** Isolates public picker classes from framework-generated scope classes. */
    function classesEnding(node: Element | undefined | null, suffix: string) {
      return Array.from(node?.classList ?? []).filter(name => name.endsWith(suffix));
    }

    /** Counts unavailable time cells in one rendered column. */
    function countDisabledTimes(column: Element) {
      const cells = Array.from(column.querySelectorAll('li'));
      return cells.filter(cell => classesEnding(cell, '-cell-disabled').length).length;
    }

    const fields = Array.from(document.querySelectorAll('input'))
      .filter(input => !popup?.contains(input));
    const timeColumns = Array.from(popup?.querySelectorAll('ul') ?? [])
      .filter(column => classesEnding(column, '-time-panel-column').length);
    const disabledTimes = timeColumns.map(countDisabledTimes);

    return {
      step,
      fields: fields.map(input => input.value),
      outer: slot(popup, 'root'),
      hiddenClass: classesEnding(popup, '-dropdown-hidden'),
      container: slot(container, 'container'),
      footer: slot(footer, 'footer'),
      layout: classesEnding(layout, '-panel-layout'),
      wrapper: classesEnding(range, '-range-wrapper'),
      rightToLeftMargin: range && container instanceof HTMLElement
        ? container.style.marginLeft === 'auto' : null,
      panel: [...classesEnding(panel, '-panel'), ...classesEnding(panel, '-panel-rtl')],
      footerContent: popup?.querySelector('[data-retained-footer]')?.textContent?.trim() ?? null,
      confirmation: confirm
        ? { label: confirm.textContent?.trim(), disabled: confirm.disabled } : null,
      current: current ? {
        label: current.textContent?.trim(),
        disabled: Boolean(current.disabled || current.getAttribute('aria-disabled') === 'true')
      } : null,
      replacement: replacement ? {
        prefix: replacement.dataset.prefix,
        label: replacement.dataset.label,
        value: replacement.dataset.value,
        view: replacement.dataset.view
      } : null,
      ambient: replacement?.textContent?.trim() ?? null,
      sameNodes: nodes.map((node, index) => node === window.pickerRetainedNodes?.[index]),
      baseCell: classesEnding(calendar?.querySelector('td'), '-cell'),
      calendar: calendar ? {
        heading: heading?.textContent?.trim() ?? null,
        selected: calendar.querySelectorAll('[class*="-cell-selected"]').length,
        disabled: calendar.querySelectorAll('[class*="-cell-disabled"]').length,
        revised: calendar.querySelectorAll('.item-1').length
      } : null,
      disabledTimes
    };
  }, step);
}

/** Applies owner updates while the same visited popup is closed, then opens it again. */
export async function measureRetainedPickerRender(page: Page) {
  const popup = page.locator('.retained-picker-popup');
  const frames: Awaited<ReturnType<typeof readFrame>>[] = [];
  for (const [selector, step, state] of [
    ['#retained-open', 'opened', 'visible'],
    ['#retained-close', 'closed', 'hidden'],
    ['#retained-update', 'updated', 'hidden'],
    ['#retained-open', 'reopened', 'visible']
  ] as const) {
    await page.locator(selector).dispatchEvent('click');
    await popup.waitFor({ state });
    frames.push(await readFrame(page, step));
  }
  return frames;
}
