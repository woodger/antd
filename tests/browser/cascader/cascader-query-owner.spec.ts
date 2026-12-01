import type { Page } from '@playwright/test';
import observation from '../../reference/ant-design-cascader-query-owner-observation.json'
  with { type: 'json' };
import { drainSelectSurface } from '../select-surface-driver';
import { expect, test } from '../test';

test.use({ viewport: { width: 960, height: 640 } });

/** Replay the editor gesture with the same prepared draft as in the React capture. */
async function edit(page: Page, mode: string, editor: string, reaction: string) {
  const query = new URLSearchParams({ scenario: 'query-owner', mode, editor, reaction });
  await page.goto(`/cascader-control-events.html?${query}`);
  const field = page.getByRole('combobox', { name: 'Cascader query', exact: true });
  if (reaction === 'clear-at-limit' || reaction === 'erase-close-on-search') {
    await expect(field).toHaveAttribute('aria-expanded', 'true');
  }
  await drainSelectSurface(page);
  await field.focus();
  await expect(field).toBeFocused();

  const clear = reaction.startsWith('clear-');
  const split = reaction.startsWith('type-token-');
  const erase = reaction.startsWith('erase-');
  if (erase || split || clear && reaction !== 'clear-at-limit') {
    await page.keyboard.insertText('draft');
    await drainSelectSurface(page);
    await expect(field).toHaveValue('draft');
  }

  if (clear) {
    await page.getByRole('button', { name: 'Clear paths', exact: true }).click();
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

/** Read the settled DOM, callback ledger, and owning value. */
function snapshot(page: Page) {
  return page.evaluate(() => {
    const control = document.querySelector<HTMLInputElement | HTMLTextAreaElement>('#cascader-query');
    const ledger = document.getElementById('query-events');
    const owner = document.getElementById('query-owner');
    if (!ledger?.textContent || !owner?.textContent) {
      throw new Error('Missing the Cascader query snapshot');
    }
    const { revision, value } = JSON.parse(owner.textContent) as {
      revision: number;
      value: string[] | string[][] | null;
    };
    return {
      events: JSON.parse(ledger.textContent) as unknown[][],
      revision,
      value,
      query: control?.value ?? null,
      expanded: control?.getAttribute('aria-expanded') ?? null,
      focused: control === document.activeElement
    };
  });
}

for (const { mode, editor, reaction, errors: _, ...reference } of observation.react) {
  test(`matches Cascader query callbacks for ${mode} / ${editor} / ${reaction}`, async ({ page }) => {
    const field = await edit(page, mode, editor, reaction);

    // The native measurements retain teardown blur, cancelled popup requests, and clear at maxCount.
    const native = observation.native.find(item =>
      item.mode === mode && item.editor === editor && item.reaction === reaction);
    await expect.poll(() => snapshot(page)).toEqual({
      ...reference, events: native?.events ?? reference.events, query: native ? native.query : reference.query
    });
    if (reference.query === null) {
      await expect(field).toHaveCount(0);
      await expect(page.locator('.ant-cascader-dropdown')).toHaveCount(0);
    }
  });
}
