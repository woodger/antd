// Replays owner actions and reads native selection without relying on either component model.
import type { Page } from '@playwright/test';
import source from '../../reference/ant-design-segmented-owner-reference.json' with { type: 'json' };

const controls = new Map(Object.entries(source.controls));

export interface SegmentedOwnerScenario {
  id: string;
  owner?: string;
  initial?: string | number;
  defaultValue?: string | number;
  weeklyDisabled?: boolean;
  empty?: boolean;
  reject?: boolean;
  revisionIn?: string;
  remove?: boolean;
  substitute?: string | number;
}

/** Keeps focus when applying external changes and uses actual pointer and key events on radios. */
export async function activateSegmentedOwner(page: Page, action: string) {
  const control = controls.get(action);
  if (control) {
    await page.locator(control).dispatchEvent('click');
    return;
  }

  const root = page.locator('#owner-segmented');
  const [key, name] = action.split(' ');
  if (name) await root.getByRole('radio', { name, exact: true }).press(key);
  else await root.getByText(action, { exact: true }).click();
}

/** Reads selected classes, native radio state, focus, form data, and the original prop. */
export function readSegmentedOwner(page: Page) {
  return page.evaluate(() => {
    const root = document.getElementById('owner-segmented');
    const labels = root?.querySelectorAll('label');
    const selected: string[] = [];
    const checked: string[] = [];
    let focus: string | null = null;

    for (const label of labels ?? []) {
      const title = label.textContent.trim();
      const radio = label.querySelector('input');
      if (label.classList.contains('ant-segmented-item-selected-text')) selected.push(title);
      if (radio?.checked) checked.push(title);
      if (radio === document.activeElement) focus = title;
    }

    const prefix = 'owner-value-';
    const ownerClass = root && [...root.classList].find(name => name.startsWith(prefix));
    const value = ownerClass ? decodeURIComponent(ownerClass.slice(prefix.length)) : null;
    const form = document.querySelector<HTMLFormElement>('#segmented-owner-form');
    const data = new FormData(form ?? undefined);
    const report = document.getElementById('segmented-owner-events');

    return { mounted: Boolean(root), value, selected, checked, focus, form: data.getAll('period'),
      events: JSON.parse(report?.textContent ?? '[]') };
  });
}
