// Observes scrollbar visibility and scroll ownership with the same actions in React and Svelte.
import type { Page } from '@playwright/test';

export const scrollbarModes = ['show', 'hide', 'optional'] as const;
export const scrollbarFamilies = ['select', 'auto-complete'] as const;
export type ScrollbarMode = typeof scrollbarModes[number];

interface ScrollbarFrame {
  step: string;
  visible: boolean;
  sameTrack: boolean;
  classVisible: boolean;
  sameEditor: boolean;
  focused: boolean;
  open: boolean;
  top: number;
}

export const scrollbarOptions = Array.from({ length: 60 }, (_, index) => ({
  value: `item-${index}`, label: `Item ${index}`
}));

/** Maps a fixture command to the public showScrollBar setting. */
export function scrollbarMode(mode: ScrollbarMode | 'default') {
  if (mode === 'default') {
    return undefined;
  }
  return mode === 'optional' ? mode : mode === 'show';
}

/** Switches an open list between forced, temporary, and default visibility. */
export async function observeScrollbarVisibility(page: Page, initial: ScrollbarMode) {
  const field = page.getByRole('combobox', { name: 'Scroll visibility', exact: true });
  const track = page.locator('.ant-select-dropdown-list-scrollbar-vertical');
  const holder = page.locator('.ant-select-dropdown-list-holder');
  const frames: ScrollbarFrame[] = [];
  const initialTrack = await track.elementHandle();
  const initialEditor = await field.elementHandle();
  await field.focus();

  /** The external command changes settings without moving the pointer or closing the list. */
  async function command(name: string) {
    const button = page.locator(`[data-scrollbar-command="${name}"]`);
    await button.evaluate((node: HTMLButtonElement) => node.click());
    await page.clock.runFor(96);
  }

  /** Reads actual CSS visibility and verifies retained elements and the open field. */
  async function record(step: string) {
    const scrollbar = await track.evaluate((node, previous) => ({
      visible: getComputedStyle(node).visibility === 'visible',
      sameTrack: node === previous,
      classVisible: node.classList.contains('ant-select-dropdown-list-scrollbar-visible')
    }), initialTrack);
    const editor = await field.evaluate((node, previous) => ({
      sameEditor: node === previous,
      focused: document.activeElement === node,
      open: node.getAttribute('aria-expanded') === 'true'
    }), initialEditor);
    const top = await holder.evaluate(node => node.scrollTop);
    frames.push({ step, ...scrollbar, ...editor, top });
  }

  await record('initial');
  await command(initial === 'show' ? 'hide' : 'show');
  await record('force-opposite');
  await page.clock.runFor(3200);
  await record('forced-idle');

  await command('hide');
  await command('scroll-hidden');
  await record('scroll-hidden');

  await command('optional');
  await record('optional');
  await page.clock.runFor(3200);
  await record('optional-idle');
  await command('scroll-optional');
  await record('scroll-optional');

  await command('show');
  await record('pin');
  await page.clock.runFor(3200);
  await record('pin-idle');

  await command('default');
  await record('default');
  await page.clock.runFor(3200);
  await record('default-idle');

  return frames;
}
