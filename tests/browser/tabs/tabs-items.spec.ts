import type { ElementHandle, Locator, Page } from '@playwright/test';
import reference from '../../reference/ant-design-tabs-items-reference.json' with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

type Original = {
  root: ElementHandle | null;
  add: ElementHandle | null;
  draft: ElementHandle | null;
};

/** Reads the active choice and form fields without depending on popup or panel wrappers. */
function readFrame(root: Locator, original: Original) {
  return root.evaluate((node, original) => {
    const add = node.querySelector('[data-ant-tabs-part="nav-add"]');
    const remove = node.querySelector('[data-ant-tabs-part="tab-remove"]');
    const draft = node.querySelector('input[name="draft"]');
    const list = node.querySelector('[role="tablist"]');
    const selected = node.querySelector('[role="tab"][aria-selected="true"]');
    const form = node.closest('form');
    if (!form) {
      throw new Error('Missing the Tabs items fixture form');
    }
    const active = document.activeElement;
    const focus = active === add ? 'add' : active === draft ? 'draft'
      : active === list ? 'tablist' : 'other';
    const events = document.getElementById('probe-events')?.textContent ?? '[]';
    const data = new FormData(form);

    return {
      tabCount: node.querySelectorAll('[role="tab"]').length,
      itemsClass: [...node.classList].find(name => name.startsWith('size-')),
      selected: selected?.textContent?.trim() ?? null,
      add: add?.getAttribute('aria-label') ?? null,
      remove: remove?.getAttribute('aria-label') ?? null,
      focused: focus,
      form: [...data],
      same: [node === original.root, add === original.add],
      firstDraft: draft ? draft === original.draft : null,
      events: JSON.parse(events) as string[][]
    };
  }, original);
}

/** Applies the same user interactions and changes to the owner as the source capture. */
async function act(page: Page, root: Locator, action: string) {
  const add = root.getByRole('button', { name: 'Add section', exact: true });
  switch (action) {
    case 'initial': return;
    case 'focus-add': return add.focus();
    case 'add': return add.press('Enter');
    case 'draft': return root.getByRole('textbox', { name: 'Section draft' }).fill('Retained draft');
    case 'remove': return root.getByRole('button', { name: 'Remove section' }).click();
    case 'undefined':
    case 'array': return page.locator('#probe-' + action).dispatchEvent('click');
    case 'readd': return add.click();
    default: throw new Error(`Unexpected Tabs items action ${action}`);
  }
}

for (const mode of reference.modes) {
  test(`Tabs supports ${mode} items through add, remove, and re-add`, async ({ page }) => {
    await page.goto('/tabs-items.html?mode=' + mode);
    const root = page.locator('#probe-items');
    const add = root.getByRole('button', { name: 'Add section', exact: true });
    const empty = root.locator('[data-ant-tabs-part="empty"]');
    await expect(add).toBeVisible();
    const original: Original = {
      root: await root.elementHandle(), add: await add.elementHandle(), draft: null
    };

    for (const { action, ...frame } of reference.frames) {
      await act(page, root, action);
      if (action === 'add') {
        original.draft = await root.getByRole('textbox', { name: 'Section draft' }).elementHandle();
      }
      // After the last tab is removed, Native restores focus to its empty tablist.
      const returnedToEmpty = ['remove', 'undefined', 'array'].includes(action);
      await expect.poll(() => readFrame(root, original), { message: action }).toEqual({
        ...frame, focused: returnedToEmpty ? 'tablist' : frame.focused
      });
      if (frame.tabCount) await expect(empty).toHaveCount(0);
      else await expect(empty).toHaveText('No options');
    }
  });
}
