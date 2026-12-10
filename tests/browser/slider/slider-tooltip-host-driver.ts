// Replays Slider actions against both implementations without changing the getter identity.
import type { ElementHandle, Locator, Page } from '@playwright/test';

type HostAction = 'keyboard' | 'external' | 'mark' | 'drag' | 'escape' | 'click' | 'hover';

export interface SliderTooltipHostProfile {
  id: string;
  mode?: 'pinned' | 'active';
  action?: HostAction;
  owner?: 'change' | 'complete' | 'visibility' | 'hover';
  removeHost?: true;
  provider?: true;
  controlled?: true;
  dynamic?: true;
  keyboard?: false;
  atLimit?: true;
}

export const sliderTooltipHostProfiles: readonly SliderTooltipHostProfile[] = [
  { id: 'single-constant-title' },
  { id: 'single-changing-title', dynamic: true },
  { id: 'single-rejected-key', controlled: true },
  { id: 'single-disabled-keyboard', keyboard: false },
  { id: 'single-key-at-limit', atLimit: true },
  { id: 'pinned-range-constant-title', mode: 'pinned', provider: true },
  { id: 'active-range-constant-title', mode: 'active' },
  { id: 'single-external-value', action: 'external', controlled: true },
  { id: 'pinned-external-second-value', mode: 'pinned', action: 'external', controlled: true },
  { id: 'single-mark', action: 'mark' },
  { id: 'single-drag', action: 'drag' },
  { id: 'change-owner-replacement', controlled: true, owner: 'change', removeHost: true },
  { id: 'complete-owner-mount', owner: 'complete' },
  { id: 'escape-owner-replacement', action: 'escape', owner: 'visibility', removeHost: true },
  { id: 'escape-passive-marker', action: 'escape' },
  { id: 'click-owner-mount', action: 'click', owner: 'visibility' },
  { id: 'pinned-hover-owner', mode: 'pinned', action: 'hover', owner: 'hover' }
];

/** Waits for the owner and the popup positioner after each action. */
function settle(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 9; frame++) await new Promise(requestAnimationFrame);
  });
}

/** Invokes one public control without sending a separate pointer gesture. */
function click(locator: Locator) {
  return locator.evaluate(element => {
    if (!(element instanceof HTMLElement)) throw new Error('Missing Slider control');
    element.click();
  });
}

interface SliderTooltipElements {
  thumb: ElementHandle;
  panels: ElementHandle[];
}

/** Focuses the thumb and records visible tooltip nodes with independently edited fields. */
export async function prepareSliderTooltipHost(page: Page, profile: SliderTooltipHostProfile) {
  const first = page.getByRole('slider').first();
  await first.focus();
  const visible = page.locator('.ant-slider-tooltip:visible');
  await visible.nth(profile.mode === 'pinned' ? 1 : 0).waitFor();
  await settle(page);

  const panels = await visible.elementHandles();
  for (const panel of panels) {
    await panel.evaluate(element => {
      if (!(element instanceof Element)) throw new Error('Missing Slider tooltip panel');
      const input = element.querySelector<HTMLInputElement>('.slider-host-draft');
      if (input) input.value = 'Edited tooltip draft';
    });
  }
  return { thumb: await first.elementHandle(), panels };
}

/** Changes the lookup result without requesting a render, or arms a user callback. */
export async function armSliderTooltipHost(page: Page, profile: SliderTooltipHostProfile) {
  await page.evaluate(owner => {
    if (owner) {
      document.getElementById('slider-tooltip-host-fixture')?.setAttribute('data-host-armed', '');
      return;
    }

    const original = document.getElementById('slider-host-one');
    const next = document.getElementById('slider-host-two');
    if (!original || !next) throw new Error('Missing Slider tooltip hosts');
    original.removeAttribute('data-slider-host-target');
    next.setAttribute('data-slider-host-target', '');
  }, profile.owner);
  await settle(page);
}

/** Drives the same keyboard, pointer, or owner interaction on the public Slider. */
export async function useSliderTooltipHost(page: Page, profile: SliderTooltipHostProfile) {
  const action = profile.action ?? 'keyboard';
  if (action === 'keyboard' || action === 'escape') {
    await page.keyboard.press(action === 'escape' ? 'Escape' : 'ArrowRight');
  }
  else if (action === 'click' || action === 'external' || action === 'mark') {
    const target = action === 'click' ? page.getByRole('slider').first()
      : action === 'external' ? page.locator('#set-slider-value')
        : page.getByText('Sixty', { exact: true });
    await click(target);
  }
  else {
    const handle = page.locator('#slider-tooltip-host-fixture .ant-slider-handle').first();
    const bounds = await handle.boundingBox();
    if (!bounds) throw new Error('Missing Slider handle');

    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    await page.mouse.move(x, y);
    if (action === 'drag') {
      await page.mouse.down();
      await page.mouse.move(x + 76, y);
      await page.mouse.up();
    }
  }
  await settle(page);
}

/** Reads host placement, requests, the focused thumb, and panel lifetime from the DOM. */
export function readSliderTooltipHost(page: Page, elements: SliderTooltipElements) {
  return page.evaluate(previous => {
    const sliders = [...document.querySelectorAll('[role="slider"], input[type="range"]')];
    const panels = [...document.querySelectorAll('.ant-slider-tooltip')]
      .filter(panel => panel.getClientRects().length && getComputedStyle(panel).visibility === 'visible')
      .sort((left, right) => left.getBoundingClientRect().x - right.getBoundingClientRect().x);
    const events = document.querySelector('#slider-host-events');
    const focused = document.activeElement;

    return {
      panels: panels.map(panel => ({
        host: panel.closest('[data-slider-host]')?.id ?? null,
        title: panel.textContent?.trim() ?? '',
        same: previous.panels.includes(panel),
        draft: panel.querySelector<HTMLInputElement>('.slider-host-draft')?.value ?? null
      })),
      values: sliders.map(thumb => thumb instanceof HTMLInputElement
        ? thumb.value : thumb.getAttribute('aria-valuenow')),
      originalThumb: sliders[0] === previous.thumb,
      focused: focused ? sliders.indexOf(focused) : -1,
      originalHost: Boolean(document.getElementById('slider-host-one')),
      events: JSON.parse(events?.textContent ?? '[]') as unknown[][]
    };
  }, elements);
}

/** Releases the original nodes once their identity has been checked. */
export async function disposeSliderTooltipElements(elements: SliderTooltipElements) {
  await elements.thumb.dispose();
  for (const panel of elements.panels) await panel.dispose();
}
