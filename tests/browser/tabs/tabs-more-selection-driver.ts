// Drives keyboard selection from More against the current overflow options in either library.
import type { Page } from '@playwright/test';

type Mutation = 'widen' | 'fit' | 'shrink' | 'remove' | 'restore' | 'disable' | 'rename' | 'reorder';
type Step = Mutation | 'focus-more' | 'confirm' | 'next' | 'commit';

interface Profile {
  steps: readonly Step[];
  touch?: boolean;
  custom?: boolean;
  confirmation?: 'Enter' | 'Space';
}

const recover = ['confirm', 'next', 'commit'] as const;
export const tabsMoreSelectionProfiles = {
  widen: { steps: ['widen', ...recover] },
  'touch-widen': { touch: true, steps: ['widen', ...recover] },
  remove: { steps: ['remove', ...recover] },
  reinsert: { confirmation: 'Space', steps: ['remove', 'restore', ...recover] },
  disable: { steps: ['disable', ...recover] },
  reenable: { confirmation: 'Space', steps: ['disable', 'restore', ...recover] },
  rename: { steps: ['rename', 'confirm'] },
  reorder: { steps: ['reorder', 'confirm'] },
  'custom-widen': { custom: true, steps: ['widen', ...recover] },
  'all-fit': { steps: ['fit', 'shrink', 'focus-more', ...recover] }
} satisfies Record<string, Profile>;

export type TabsMoreSelectionProfile = keyof typeof tabsMoreSelectionProfiles;

/** Lets resize, popup alignment, and focus work settle before reading the event journal and ARIA. */
async function measure(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 8; frame++) {
      await new Promise(requestAnimationFrame);
    }

    const stage = document.querySelector('#more-selection-stage');
    const more = stage?.querySelector('.ant-tabs-nav-more');
    const tab = stage?.querySelector('[role="tab"][aria-selected="true"]');
    const popup = Array.from(document.querySelectorAll('.ant-tabs-dropdown'))
      .find(node => node.checkVisibility({ visibilityProperty: true }));
    const list = popup?.querySelector('[role="listbox"]');
    const options = Array.from(list?.querySelectorAll('[role="option"]') ?? []);
    const descendant = list?.getAttribute('aria-activedescendant');
    const highlighted = descendant ? document.getElementById(descendant) : null;
    const custom = popup?.querySelector('#more-selection-custom')?.textContent;
    const active = document.activeElement;
    const focusedTab = active?.getAttribute('role') === 'tab' ? active.textContent?.trim() : '';
    const journal = document.querySelector('#more-selection-events')?.textContent ?? '[]';

    return {
      visible: Boolean(popup),
      focus: active === more ? 'more' : focusedTab ?? '',
      active: tab?.textContent?.trim() ?? '',
      options: options.map(option => ({
        label: option.textContent?.trim() ?? '',
        disabled: option.getAttribute('aria-disabled') === 'true',
        selected: option.getAttribute('aria-selected') === 'true'
      })),
      custom: custom?.split(',') ?? [],
      highlight: highlighted?.textContent?.trim() ?? null,
      dangling: Boolean(descendant && (!highlighted || !list?.contains(highlighted))),
      events: JSON.parse(journal) as string[][]
    };
  });
}

/** Opens More, highlights its first option, and applies the fixture updates without moving focus. */
export async function observeTabsMoreSelection(page: Page, profileName: TabsMoreSelectionProfile) {
  const profile: Profile = tabsMoreSelectionProfiles[profileName];
  const more = page.locator('#more-selection-stage .ant-tabs-nav-more');
  await more.waitFor();
  await more.focus();
  if (profile.touch) {
    await more.tap();
  }
  else {
    await page.keyboard.press('ArrowDown');
  }
  await page.locator('.ant-tabs-dropdown:visible').waitFor();
  await page.keyboard.press('ArrowDown');

  const frames: Record<string, Awaited<ReturnType<typeof measure>>> = {
    initial: await measure(page)
  };
  const update = page.locator('#more-selection-update');
  for (const step of profile.steps) {
    if (step === 'confirm') {
      await page.keyboard.press(profile.confirmation ?? 'Enter');
    }
    else if (step === 'next' || step === 'commit') {
      await page.keyboard.press(step === 'next' ? 'ArrowDown' : 'Enter');
    }
    else if (step === 'focus-more') {
      await more.focus();
    }
    else {
      await update.evaluate((button: HTMLButtonElement, value) => {
        button.value = value;
        button.click();
      }, step);
    }
    frames[step] = await measure(page);
  }

  return frames;
}
