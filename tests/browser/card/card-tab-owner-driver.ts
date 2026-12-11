// Replays owner changes and reads selection through the public Card tab DOM.
import type { Page } from '@playwright/test';
import source from '../../reference/ant-design-card-top-tab-owner-reference.json' with { type: 'json' };

export interface CardTabOwnerScenario {
  id: string;
  top?: string;
  nested?: string;
  defaultKey?: string;
  empty?: boolean;
  remove?: boolean;
  accept?: boolean;
  binding?: boolean;
  update?: string;
}

const controls = new Map(Object.entries(source.controls));

/** Changes owner props without moving focus or activates a real tab. */
export async function activateCardTabOwner(page: Page, action: string) {
  const control = controls.get(action);
  if (control) {
    await page.locator(control).dispatchEvent('click');
    return;
  }
  await page.getByRole('tab', { name: action, exact: true }).click();
}

/** Reads selection, Card content and the key supplied to its semantic callback. */
export function readCardTabOwner(page: Page) {
  return page.evaluate(() => {
    const card = document.querySelector('#card-owner-root');
    const selected = card?.querySelector('[role="tab"][aria-selected="true"]');
    const ownerClass = card && [...card.classList].find(name => name.startsWith('owner-top-'));
    const report = document.querySelector('#card-tab-events');

    return {
      selected: selected?.textContent.trim() ?? null,
      top: ownerClass?.slice('owner-top-'.length) ?? null,
      body: Boolean(document.querySelector('#card-owner-body')),
      events: JSON.parse(report?.textContent ?? '[]')
    };
  });
}
