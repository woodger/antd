// Compares the initiating link's scroll target, history method and callback sequence.
import type { Page } from '@playwright/test';

export const anchorNavigationProfiles = ['click', 'change', 'cancel', 'remove'] as const;
export type AnchorNavigationProfile = (typeof anchorNavigationProfiles)[number];
export const anchorNavigationSections = [
  { id: 'anchor-nav-original', top: 240, offset: 12 },
  { id: 'anchor-nav-updated', top: 480, offset: 35 }
] as const;

/** The same keyed link changes fragment, history mode, and offset after the initiating callback. */
export function anchorNavigationItems(update: string | null, revision: number) {
  const section = anchorNavigationSections[revision ? 1 : 0];
  return [{
    key: 'section', title: 'Follow section', href: '#' + section.id,
    replace: revision ? update !== 'change' : update === 'change', targetOffset: section.offset
  }];
}

/** Records the original click and the next activation of the updated link in the same document. */
export async function observeAnchorNavigationOwner(page: Page, mode: AnchorNavigationProfile) {
  const link = page.getByRole('link', { name: 'Follow section', exact: true });
  const original = await link.elementHandle();
  const startLength = await page.evaluate(() => history.length);

  /** Samples after the ordinary 450ms scroll animation has completed. */
  async function snapshot() {
    await page.clock.runFor(600);
    return page.evaluate(({ initial, node }) => {
      const link = document.querySelector<HTMLAnchorElement>('a[title="Follow section"]');
      const scroller = document.getElementById('anchor-navigation-scroll');
      const log = document.getElementById('anchor-navigation-events');
      return {
        fragment: location.hash,
        entries: history.length - initial,
        scroll: scroller?.scrollTop,
        href: link?.getAttribute('href') ?? null,
        sameLink: link === node,
        focused: Boolean(link && document.activeElement === link),
        events: JSON.parse(log?.textContent ?? 'null') as (string | number)[][]
      };
    }, { initial: startLength, node: original });
  }

  try {
    await page.clock.install();
    await link.click();
    const first = await snapshot();
    if (mode === 'remove') {
      return { first, second: null };
    }

    await page.keyboard.press('Enter');
    return { first, second: await snapshot() };
  }
  finally {
    await original.dispose();
  }
}
