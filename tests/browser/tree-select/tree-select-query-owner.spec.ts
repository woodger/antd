import type { Page } from '@playwright/test';
import observation from '../../reference/ant-design-tree-select-query-owner-observation.json'
  with { type: 'json' };
import { drainSelectSurface } from '../select-surface-driver';
import { expect, test } from '../test';

test.use({ viewport: { width: 960, height: 640 } });

/** Prepare the draft and replay the same editor gesture as the React reference. */
async function edit(page: Page, mode: string, editor: string, reaction: string) {
  const query = new URLSearchParams({ scenario: 'query-owner', mode, editor, reaction });
  await page.goto(`/tree-select-selection-owner.html?${query}`);
  const field = page.getByRole('combobox', { name: 'Tree query', exact: true });
  if (reaction === 'erase-close-on-search') {
    await expect(field).toHaveAttribute('aria-expanded', 'true');
  }
  if (editor === 'input') {
    expect(await field.evaluate(node => node.hasAttribute('data-authored-query'))).toBe(true);
  }
  await drainSelectSurface(page);
  await field.focus();
  await expect(field).toBeFocused();

  const clear = reaction.startsWith('clear-');
  const split = reaction.startsWith('type-token-');
  const erase = reaction.startsWith('erase-');
  if (clear || split || erase) {
    await field.fill('draft');
    await drainSelectSurface(page);
    await expect(field).toHaveValue('draft');
  }

  if (clear) {
    const button = page.getByRole('button', { name: 'Clear values', exact: true });
    if (reaction.includes('-keyboard-')) {
      await button.press('Enter');
    }
    else {
      await button.click();
    }
  }
  else if (erase) {
    await field.fill('');
  }
  else if (split) {
    await field.fill('draft;new');
  }
  else if (reaction.startsWith('type-key')) {
    await page.keyboard.type('key');
  }
  else {
    await page.keyboard.insertText('query');
  }

  await drainSelectSurface(page);
  return field;
}

/** Read the final editor and the owner's value after the delayed close phase. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const field = document.querySelector<HTMLInputElement>('#tree-query-owner');
    const ledger = document.getElementById('query-events');
    const owner = document.getElementById('query-owner');
    if (!ledger?.textContent || !owner?.textContent) {
      throw new Error('Missing the TreeSelect query snapshot');
    }

    const { revision, value } = JSON.parse(owner.textContent) as {
      revision: number;
      value: unknown;
    };
    return {
      events: JSON.parse(ledger.textContent) as unknown[][],
      revision,
      value,
      query: field?.value ?? null,
      expanded: field?.getAttribute('aria-expanded') ?? null,
      focused: field === document.activeElement
    };
  });
}

for (const { mode, editor, reaction, errors: _, ...reference } of observation.react) {
  test(`matches TreeSelect search and clear for ${mode} / ${editor} / ${reaction}`, async ({ page }) => {
    const field = await edit(page, mode, editor, reaction);

    // Native blur and cancellation of pending token closes have independent observations.
    const native = observation.native.find(item =>
      item.mode === mode && item.editor === editor && item.reaction === reaction);
    await expect.poll(() => snapshot(page)).toEqual({ ...reference, events: native?.events ?? reference.events });
    if (reference.query === null) {
      await expect(field).toHaveCount(0);
      await expect(page.locator('[popover]')).toHaveCount(0);
    }
  });
}

test('TreeSelect preserves the displayed selection when beforeinput is prevented', async ({ page }) => {
  const field = await edit(page, 'single', 'default', 'type-cancel-beforeinput');

  await expect(field).toHaveValue('Alpha');
  await expect.poll(() => snapshot(page)).toEqual({
    events: [], revision: 0, value: 'a', query: 'Alpha', expanded: 'false', focused: true
  });
});

test('TreeSelect preserves the displayed selection when an ancestor cancels insertion', async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('beforeinput', event => {
      if (event.target instanceof HTMLInputElement && event.target.id === 'tree-query-owner') {
        event.preventDefault();
      }
    });
  });

  const field = await edit(page, 'single', 'default', 'type-ordinary');

  await expect(field).toHaveValue('Alpha');
  await expect.poll(() => snapshot(page)).toEqual({
    events: [], revision: 0, value: 'a', query: 'Alpha', expanded: 'false', focused: true
  });
});
