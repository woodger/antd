import type { Page } from '@playwright/test';
import { colorPickerClock, type ColorPickerHoverCase } from './fixtures/color-picker-popover-cases.ts';

/** Reads the CSS slots and the alignment of the palette relative to its actual trigger. */
export function readColorPickerPopover() {
  const trigger = document.querySelector('[data-color-provider-trigger]');
  const popup = document.querySelector('.cp-popup-local.ant-popover');
  const container = popup?.querySelector('.ant-popover-container');
  const content = container?.querySelector('.ant-popover-content');
  const arrow = popup?.querySelector('.ant-popover-arrow');
  const inner = popup?.querySelector('.ant-color-picker-inner');
  const triggerBox = trigger?.getBoundingClientRect();
  const popupBox = popup?.getBoundingClientRect();

  /** Projects only the classes and computed properties set by the fixture. */
  function slot(node: Element | undefined | null, properties: string[]) {
    if (!node) {
      return null;
    }

    const css = getComputedStyle(node);
    const classes = [...node.classList].filter(name => /^(cp|pp|tt)-/.test(name)).sort();
    const style = Object.fromEntries(properties.map(property => [property, css.getPropertyValue(property)]));
    return { classes, style };
  }

  return {
    trigger: slot(trigger, ['letter-spacing']),
    popup: slot(popup, ['color', 'outline-width', 'outline-style', 'outline-color', 'letter-spacing',
      'word-spacing', 'z-index', 'background-color']),
    container: slot(container, ['padding-top', 'background-color']),
    arrow: slot(arrow, ['opacity']),
    content: slot(content, ['color', 'padding-top']),
    innerColor: inner && getComputedStyle(inner).color || null,
    title: Boolean(popup?.querySelector('.pp-title')),
    position: triggerBox && popupBox ? [popupBox.left - triggerBox.left, popupBox.top - triggerBox.bottom] : null
  };
}

/** Records public requests and whether the actual palette has been painted. */
export function readColorPickerHover() {
  const popup = document.querySelector('.cp-popup-local.ant-popover');
  const output = document.querySelector('[data-color-provider-requests]');
  return {
    visible: Boolean(popup?.getClientRects().length),
    requests: JSON.parse(output?.textContent || '[]') as { open: boolean; time: number; }[]
  };
}

/** Fixes both clocks at the same instant before loading the public component. */
export async function pauseColorPickerClock(page: Page) {
  const start = new Date(colorPickerClock);
  const paused = new Date(colorPickerClock + 1000);
  await page.clock.install({ time: start });
  await page.clock.pauseAt(paused);
}

/** Drives genuine pointer events and reads before and after each configured delay. */
export async function captureColorPickerHover(page: Page, sample: ColorPickerHoverCase) {
  const trigger = page.locator('[data-color-provider-trigger]');
  const frames: { step: string; state: ReturnType<typeof readColorPickerHover>; }[] = [];

  /** Moves to the current center without waiting on the paused animation clock. */
  async function move(selector: string) {
    const box = await page.locator(selector).boundingBox();
    if (!box) {
      throw Error(`Missing pointer target ${selector}`);
    }
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  }

  /** Stores the DOM and callback trace for the current step. */
  async function read(step: string) {
    frames.push({ step, state: await page.evaluate(readColorPickerHover) });
  }

  await move('[data-color-provider-trigger]');
  await read('entered');
  if (sample.enter > 0) {
    await page.clock.runFor(sample.enter - 1);
    await read('before-enter-delay');
    await page.clock.runFor(1);
    await read('enter-delay');
  }
  if (!sample.trigger) await trigger.evaluate((element: HTMLElement) => element.click());

  await page.clock.runFor(96);
  await read('opened');

  if (sample.crossPanel) {
    await move('[data-color-provider-update]');
    await page.clock.runFor(sample.leave / 2);
    await move('.cp-popup-local .ant-color-picker-select');
    await page.clock.runFor(sample.leave + sample.enter);
    await read('crossed');
  }

  await move('[data-color-provider-update]');
  await read('left');
  if (sample.leave > 0) {
    await page.clock.runFor(sample.leave - 1);
    await read('before-leave-delay');
    await page.clock.runFor(1);
    await read('leave-delay');
  }
  if (!sample.trigger) await trigger.evaluate((element: HTMLElement) => element.click());

  await page.clock.runFor(96);
  await read('closed');
  return frames;
}
