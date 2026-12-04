// Replays the public popup lifecycle without depending on an implementation's menu markup.
import type { Locator, Page } from '@playwright/test';

export const pathPopupFamilies = ['cascader', 'tree-select'] as const;
export type PathPopupFamily = typeof pathPopupFamilies[number];
export const pathPopupPhases = ['wrap', 'zero', 'false', 'null', 'blank', 'empty-array',
  'origin', 'replace', 'default'] as const;
export const pathPopupViewport = { width: 960, height: 660 };

/** Advances the owner while leaving focus in its current control. */
async function advance(page: Page, phase: typeof pathPopupPhases[number]) {
  await page.getByRole('button', { name: 'Advance popup renderer', exact: true }).dispatchEvent('click');
  await page.locator(`[data-path-popup-phase="${phase}"]`).waitFor({ state: 'attached' });
}

/** Reads the renderer ledger without depending on the number of client framework updates. */
async function observedPhase(page: Page, phase: string) {
  await page.getByRole('button', { name: 'Read popup renderer calls', exact: true }).dispatchEvent('click');
  const output = await page.locator('#path-popup-producer-calls').textContent();
  const calls = JSON.parse(output ?? '[]') as string[];
  return calls.includes(phase);
}

/** Records live accessibility targets and retained focus on an empty menu keyboard action. */
async function emptyMenuAction(page: Page, editor: Locator) {
  await editor.press('ArrowDown');
  const targets = await editor.evaluate(node => {
    const hasTarget = (name: string) => {
      const id = node.getAttribute(name);
      return Boolean(id && node.ownerDocument.getElementById(id));
    };
    return { controls: hasTarget('aria-controls'), active: hasTarget('aria-activedescendant') };
  });
  await editor.press('Enter');
  const state = await editor.evaluate(node => ({
    expanded: node.getAttribute('aria-expanded') === 'true',
    focused: node === node.ownerDocument.activeElement
  }));

  const changes = await page.locator('#path-popup-producer-selection').textContent();
  return { targets, ...state, changes };
}

/** Measures closed producer calls, retained DOM, card content, and selection after restoring the menu. */
export async function observePathPopupProducer(page: Page) {
  const editor = page.getByRole('combobox', { name: 'Path popup producer' });
  const trigger = page.locator('.path-producer-control:not(.path-producer-popup)');
  const outside = page.getByRole('button', { name: 'Outside popup', exact: true });
  const popup = page.locator('.path-producer-popup');
  const draft = page.getByRole('textbox', { name: 'Popup draft' });
  const option = popup.getByText('Alpha', { exact: true });
  const closed = { call: await observedPhase(page, 'wrap'), mounted: Boolean(await popup.count()) };

  await trigger.click();
  await option.waitFor();
  await draft.fill('Kept draft');
  const markup = await popup.evaluate(node => ({
    header: node.querySelector('[data-produced-header]')?.textContent,
    zero: node.textContent?.trim().endsWith('0')
  }));
  const originalDraft = await draft.elementHandle();

  try {
    await outside.click();
    await popup.waitFor({ state: 'hidden' });
    await trigger.click();
    await draft.waitFor();
    const retained = await draft.evaluate((node: HTMLInputElement, before) => ({
      same: node === before, value: node.value
    }), originalDraft);

    await outside.click();
    await popup.waitFor({ state: 'hidden' });
    await advance(page, 'zero');
    const whileClosed = {
      call: await observedPhase(page, 'zero'),
      keptDraft: await originalDraft.evaluate(node => node.isConnected)
    };

    await trigger.click();
    await popup.waitFor();
    const zero = (await popup.textContent())?.trim();
    const keyboard = await emptyMenuAction(page, editor);

    const emptyStates = [];
    for (const phase of ['false', 'null', 'blank', 'empty-array'] as const) {
      await advance(page, phase);
      emptyStates.push({ phase, text: (await popup.textContent())?.trim(), menu: Boolean(await option.count()) });
    }

    await advance(page, 'origin');
    await option.waitFor();
    const origin = { text: await option.textContent(), customDraft: Boolean(await draft.count()) };

    await advance(page, 'replace');
    const replacement = (await popup.textContent())?.trim();
    await outside.click();
    await popup.waitFor({ state: 'hidden' });
    await advance(page, 'default');
    const cachedReplacement = (await popup.textContent())?.trim();

    await trigger.click();
    await option.click();
    await page.waitForFunction(() => document.querySelector('#path-popup-producer-selection')?.textContent !== '[]');
    const selection = await page.locator('#path-popup-producer-selection').textContent();
    return { closed, markup, retained, whileClosed, zero, keyboard, emptyStates, origin, replacement,
      cachedReplacement, selection };
  }
  finally {
    await originalDraft.dispose();
  }
}
