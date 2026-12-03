import type { Locator, Page } from '@playwright/test';

export const spinContentDelay = 160;

/** Reads authored description and content slots plus the indicator's text outside those slots. */
function readSpinSlots(root: Element) {
  const section = root.matches('.ant-spin-section') ? root : root.querySelector('.ant-spin-section');
  const text = section && [...section.childNodes]
    .filter(node => node.nodeType === Node.TEXT_NODE)
    .map(node => node.textContent)
    .join('')
    .trim();

  /** Keeps an empty rendered slot distinct from an absent slot. */
  function read(name: 'description' | 'container') {
    const slot = root.querySelector(`.ant-spin-${name}`);
    if (!slot) {
      return null;
    }

    return {
      text: slot.textContent,
      fragments: [...slot.querySelectorAll('[data-spin-fragment]')]
        .map(node => node.getAttribute('data-spin-fragment'))
    };
  }

  return { description: read('description'), content: read('container'), indicatorText: text };
}

/** Reads blocking, focus, and live-status state without treating inaccessible controls as absent. */
function readSpinState(root: Element) {
  const container = root.querySelector('.ant-spin-container');
  const field = container?.querySelector('input');
  const focus = document.activeElement === field ? 'draft'
    : document.activeElement === root ? 'wrapper' : 'outside';

  return {
    focus,
    rootBusy: root.getAttribute('aria-busy'),
    contentBusy: container?.getAttribute('aria-busy') ?? null,
    inert: container?.hasAttribute('inert') ?? false,
    status: root.querySelector('[role="status"]')?.getAttribute('aria-label') ?? null
  };
}

/** Exercises a delayed load while the owner replaces the structured slots in the same instance. */
export async function observeSpinContent(page: Page, hydrateDraft?: () => Promise<void>) {
  /** Resolves each case by its authored wrapper. */
  const instance = (name: string) => page.locator(`[data-spin-content="${name}"] .ant-spin`);
  const root = instance('draft');
  const field = root.locator('[data-spin-fragment="draft"]');
  const original = await field.elementHandle();
  await field.fill('edited draft');
  await field.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 7, 'backward'));
  await hydrateDraft?.();

  const standalone = await instance('standalone').evaluate(readSpinSlots);
  const empty = await instance('empty').evaluate(readSpinSlots);
  const zero = await instance('zero').evaluate(readSpinSlots);
  const start = new Date('2026-01-01T00:00:00Z');
  const pause = new Date('2026-01-01T00:00:01Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(pause);

  /** Reads state after the current action has settled at the frozen clock time. */
  async function frame() {
    const slots = await root.evaluate(readSpinSlots);
    const state = await root.evaluate(readSpinState);
    const draft = await field.evaluate((node: HTMLInputElement, previous) => ({
      value: node.value,
      selection: [node.selectionStart, node.selectionEnd, node.selectionDirection],
      retained: node === previous
    }), original);

    return { slots, state, draft };
  }

  /** Changes owner state while preserving the actual focus target. */
  const action = (name: string): Locator => page.getByRole('button', { name, exact: true });
  const idle = await frame();

  await action('Start composed Spin').dispatchEvent('click');
  await page.clock.runFor(65);
  const pending = await frame();

  await action('Update composed Spin').dispatchEvent('click');
  await page.clock.runFor(spinContentDelay - 66);
  const revised = await frame();
  await page.clock.runFor(1);
  const visible = await frame();

  await action('Stop composed Spin').dispatchEvent('click');
  await page.clock.runFor(1);
  const stopped = await frame();
  await original?.dispose();

  return { standalone, empty, zero, frames: { idle, pending, revised, visible, stopped } };
}
