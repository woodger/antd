// Exercises submenu disclosure with real touch, mouse and native click events.
import type { Page } from '@playwright/test';

type Target = 'Branch' | 'Nested' | 'Nested leaf' | 'Leaf' | 'Outside' | 'Commands';
type MenuTouchStep = readonly [gesture: 'tap' | 'mouse', target: Target, advance?: number]
  | readonly [gesture: 'settle'];

export interface MenuTouchProfile {
  id: string;
  mode?: 'vertical' | 'horizontal' | 'inline';
  trigger?: 'hover' | 'click';
  openKeys?: readonly string[];
  multiple?: true;
  disabled?: true;
  zeroDelay?: true;
  dropdown?: true;
  portal?: true;
  removeOnOpen?: true;
  steps: readonly MenuTouchStep[];
}

const tapTwice = [['tap', 'Branch'], ['tap', 'Branch']] as const;

export const menuTouchProfiles = [
  { id: 'vertical-hover', steps: tapTwice },
  { id: 'horizontal-hover', mode: 'horizontal', steps: tapTwice },
  {
    id: 'nested-hover', portal: true,
    steps: [['tap', 'Branch'], ['tap', 'Nested'], ['tap', 'Nested leaf'], ['tap', 'Outside']]
  },
  { id: 'owner-declines-open', openKeys: [], steps: tapTwice },
  {
    id: 'owner-declines-close', openKeys: ['branch'], multiple: true,
    steps: [['tap', 'Branch'], ['tap', 'Leaf'], ['tap', 'Outside'], ['tap', 'Branch']]
  },
  {
    id: 'pending-hover',
    steps: [['mouse', 'Branch', 32], ['tap', 'Branch', 32], ['settle']]
  },
  { id: 'zero-delay-hover', zeroDelay: true, steps: [['tap', 'Branch']] },
  {
    id: 'mouse-after-touch',
    steps: [...tapTwice, ['mouse', 'Outside'], ['mouse', 'Branch']]
  },
  {
    id: 'dropdown-hover', dropdown: true,
    steps: [['tap', 'Commands'], ['tap', 'Branch'], ['tap', 'Leaf']]
  },
  { id: 'owner-removes-menu', removeOnOpen: true, steps: [['tap', 'Branch'], ['settle']] },
  { id: 'disabled-control', disabled: true, steps: tapTwice },
  { id: 'click-control', trigger: 'click', steps: tapTwice },
  { id: 'inline-control', mode: 'inline', steps: tapTwice }
] as const satisfies readonly MenuTouchProfile[];

/** Stabilizes hover delays and the retained submenu frames. */
export async function pauseMenuTouchClock(page: Page) {
  const start = new Date('2026-01-01T00:00:00Z');
  const paused = new Date('2026-01-01T00:00:01Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(paused);
}

/** Captures visible commands, open titles and callback order after each gesture. */
export async function observeMenuTouch(page: Page, profile: MenuTouchProfile) {
  /** Uses the title text because the delegated Dropdown arrow also has an accessible label. */
  function control(name: Target) {
    if (name === 'Outside' || name === 'Commands') {
      return page.getByRole('button', { name, exact: true });
    }

    const labelPattern = new RegExp(`^${name}$`);
    return page.getByRole('menuitem').filter({ hasText: labelPattern });
  }

  /** Reads styled visibility across the menu and its portals. */
  function record() {
    return page.evaluate(() => {
      const rows = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
        .filter(node => node.textContent?.trim() && node.getClientRects().length
          && getComputedStyle(node).visibility === 'visible' && !node.closest('[inert]'));
      const open = rows.filter(row => row.getAttribute('aria-expanded') === 'true');
      const events = document.querySelector('#menu-touch-events')?.textContent ?? '[]';
      return {
        mounted: Boolean(document.querySelector('#menu-touch-owner')),
        visible: rows.map(row => row.innerText.trim()).sort(),
        open: open.map(row => row.innerText.trim()).sort(),
        events: JSON.parse(events) as (string | boolean | readonly string[])[][]
      };
    });
  }

  await control(profile.dropdown ? 'Commands' : 'Branch').waitFor();
  await page.clock.runFor(180);
  const frames = [await record()];

  for (const [gesture, target, advance] of profile.steps) {
    if (gesture !== 'settle') {
      const element = control(target);
      if (!await element.isVisible()) {
        const state = await record();
        throw new Error(`Missing visible Menu touch target ${target} in ${JSON.stringify(state)}`);
      }
      const box = await element.boundingBox();
      if (!box) throw new Error(`Menu touch target has no bounds: ${target}`);

      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      if (gesture === 'tap') await page.touchscreen.tap(x, y);
      else await page.mouse.move(x, y);
    }

    await page.clock.runFor(advance ?? 180);
    frames.push(await record());
  }
  return frames;
}
