// Shares the owner transitions and observable state between the two Tabs implementations.
import type { Page } from '@playwright/test';

export const releaseTabLabels = { alpha: 'Alpha', beta: 'Beta', gamma: 'Gamma' } as const;
export type ReleaseTabKey = keyof typeof releaseTabLabels;
export const releaseTabOrder: readonly ReleaseTabKey[] = ['alpha', 'beta', 'gamma'];

export interface TabsReleaseControl {
  id: string;
  label: string;
  ownerKey?: ReleaseTabKey | null;
  order?: readonly ReleaseTabKey[];
}

export const tabsReleaseControls: readonly TabsReleaseControl[] = [
  { id: 'own-beta', label: 'Control Beta', ownerKey: 'beta' },
  { id: 'own-gamma', label: 'Control Gamma', ownerKey: 'gamma' },
  { id: 'release', label: 'Release active key', ownerKey: null },
  { id: 'reorder', label: 'Reorder tabs', order: ['beta', 'gamma', 'alpha'] },
  {
    id: 'release-reorder', label: 'Release and reorder tabs',
    ownerKey: null, order: ['gamma', 'alpha', 'beta']
  },
  {
    id: 'release-remove', label: 'Release and remove Gamma',
    ownerKey: null, order: ['alpha', 'beta']
  }
];

interface TabsReleaseProfile {
  id: string;
  ownerKey?: ReleaseTabKey;
  defaultKey?: ReleaseTabKey;
  actions: readonly string[];
}

export const tabsReleaseProfiles: readonly TabsReleaseProfile[] = [
  { id: 'initial', ownerKey: 'gamma', actions: ['release', 'Gamma', 'Beta'] },
  {
    id: 'initial-default', ownerKey: 'gamma', defaultKey: 'beta',
    actions: ['Alpha', 'release', 'Gamma', 'Beta']
  },
  {
    id: 'updated', ownerKey: 'gamma', defaultKey: 'alpha',
    actions: ['own-beta', 'Gamma', 'release', 'Gamma']
  },
  {
    id: 'claim', defaultKey: 'alpha',
    actions: ['Beta', 'own-gamma', 'release', 'Alpha']
  },
  {
    id: 'settled-reorder', ownerKey: 'gamma',
    actions: ['own-beta', 'reorder', 'release']
  },
  {
    id: 'release-with-reorder', ownerKey: 'gamma',
    actions: ['own-beta', 'release-reorder', 'Beta']
  },
  {
    id: 'release-with-removal', ownerKey: 'alpha',
    actions: ['own-gamma', 'release-remove', 'Alpha']
  }
];

/** Applies an owner update or activates a real tab. */
export async function runTabsReleaseAction(page: Page, action: string) {
  const control = tabsReleaseControls.find(({ id }) => id === action);
  if (control) {
    await page.getByRole('button', { name: control.label, exact: true }).click();
    return;
  }
  await page.getByRole('tab', { name: action, exact: true }).click();
}

/** Samples after the committed selection and any effects that settle it. */
export async function readTabsRelease(page: Page) {
  return page.evaluate(async () => {
    await new Promise<void>(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
    const tab = document.querySelector('#release-tabs [role="tab"][aria-selected="true"]');
    const panel = document.querySelector('#release-tabs [role="tabpanel"][aria-hidden="false"]');
    const events = document.querySelector('#tabs-release-events');
    const input = document.querySelector('#tabs-release-owner');

    return {
      tab: tab?.textContent?.trim() ?? null,
      panel: panel?.textContent?.trim() ?? null,
      ownerKey: JSON.parse(input?.textContent || 'null') as unknown,
      events: JSON.parse(events?.textContent || '[]') as unknown
    };
  });
}
