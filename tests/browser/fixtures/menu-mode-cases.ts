import type { Page } from '@playwright/test';
import type { MenuItemType } from '@woodger/antd';

type Step = 'refresh' | 'toggle-collapse' | 'open-other' | 'horizontal' | 'vertical'
  | 'inline' | 'narrow' | 'wide' | 'replace-keys' | 'release';

interface Profile {
  id: string;
  steps: readonly Step[];
  responsive?: boolean;
  inlineCollapsed?: false;
  startCollapsed?: boolean;
  controlled?: 'accept' | 'reject';
}

export const menuModeProfiles: readonly Profile[] = [
  { id: 'local', steps: ['refresh', 'toggle-collapse', 'open-other', 'toggle-collapse',
    'horizontal', 'open-other', 'vertical', 'inline'] },
  { id: 'responsive', responsive: true, steps: ['narrow', 'refresh', 'wide'] },
  { id: 'responsive-override', responsive: true, inlineCollapsed: false,
    steps: ['narrow', 'wide'] },
  { id: 'accept', controlled: 'accept', steps: ['toggle-collapse', 'refresh', 'toggle-collapse'] },
  { id: 'reject', controlled: 'reject', steps: ['toggle-collapse', 'refresh', 'replace-keys',
    'toggle-collapse', 'toggle-collapse', 'release', 'toggle-collapse'] },
  { id: 'initial-popup', startCollapsed: true, steps: ['toggle-collapse', 'toggle-collapse'] }
];

export const menuModeViewport = { width: 960, height: 640 };
export const menuModeInitial = ['first'];
export const menuModeItems = [
  { key: 'first', label: 'First', children: [{ key: 'first-leaf', label: 'First leaf' }] },
  { key: 'other', label: 'Other', children: [{ key: 'other-leaf', label: 'Other leaf' }] }
] satisfies MenuItemType[];

declare global {
  interface Window {
    menuModePopupMounts: Set<string>;
  }
}

/** Reads the rendered mode, including when the owner receives a close request. */
export function readMenuMode() {
  const classes = document.getElementById('mode-menu')?.classList;
  return ['inline', 'horizontal', 'vertical'].find(mode => classes?.contains(`ant-menu-${mode}`));
}

/** Records brief popup mounts even when the surface is removed before the next frame. */
export function trackMenuModePopups() {
  const mounted = new Set<string>();
  window.menuModePopupMounts = mounted;
  const selector = '[data-mode-popup]';

  /** Records the branch carried by an attached popup wrapper. */
  function record(element: Element) {
    const key = element.getAttribute('data-mode-popup');
    if (key !== null) mounted.add(key);
  }

  const observer = new MutationObserver(records => {
    for (const { addedNodes } of records) {
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue;
        record(node);
        node.querySelectorAll(selector).forEach(record);
      }
    }
  });
  observer.observe(document, { childList: true, subtree: true });
}

/** Applies a viewport change, opens a real submenu, or updates the owner's props. */
export async function performMenuModeStep(page: Page, step: Step) {
  if (step === 'narrow' || step === 'wide') {
    const width = step === 'narrow' ? 480 : menuModeViewport.width;
    await page.setViewportSize({ ...menuModeViewport, width });
  }
  else if (step === 'open-other') {
    await page.locator('#mode-menu > li > [aria-expanded]').nth(1).click();
  }
  else {
    await page.locator(`#mode-${step}`).dispatchEvent('click');
  }
}

/** Gives portal visibility and responsive listeners time to commit. */
export function settleMenuMode(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame++) {
      const nextFrame = new Promise(requestAnimationFrame);
      await nextFrame;
    }
  });
}

/** Samples the public callbacks and what was rendered for all keys in the current mode. */
export async function readMenuModeFrame(page: Page) {
  const mode = await page.evaluate(readMenuMode);
  const frame = await page.locator('#mode-menu').evaluate(root => {
    const sider = root.closest('.ant-layout-sider');
    const expanded = Array.from(root.querySelectorAll(':scope > li > [aria-expanded]'),
      title => title.getAttribute('aria-expanded') === 'true');
    const visibleLeaves = [...document.querySelectorAll('[role="menuitem"]')]
      .filter(row => row.textContent.endsWith(' leaf') && row.getClientRects().length > 0)
      .map(row => row.textContent.trim()).sort();
    const log = document.getElementById('mode-events');
    return {
      collapsed: root.classList.contains('ant-menu-inline-collapsed'),
      siderCollapsed: sider?.classList.contains('ant-layout-sider-collapsed') ?? null,
      expanded,
      visibleLeaves,
      popupMounts: [...window.menuModePopupMounts].sort(),
      events: JSON.parse(log?.textContent ?? '[]') as [number, string | null, string[]][]
    };
  });
  return { mode, ...frame };
}
