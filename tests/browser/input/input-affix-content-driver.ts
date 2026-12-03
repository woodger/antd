import type { Locator, Page } from '@playwright/test';

export type AffixGroup = 'editors' | 'pickers';

/** Reads the text leading into each authored fragment without counting framework anchors. */
function readFragments(scope: Element) {
  return [...scope.querySelectorAll('[data-affix-fragment]')].map(fragment => {
    let text = fragment.textContent ?? '';
    let sibling = fragment.previousSibling;
    while (sibling && sibling.nodeType !== Node.ELEMENT_NODE) {
      if (sibling.nodeType === Node.TEXT_NODE) {
        text = (sibling.textContent ?? '') + text;
      }
      sibling = sibling.previousSibling;
    }
    return text.trimStart();
  });
}

/** Keeps author content in document order within each public control. */
async function affixes(root: Locator) {
  const cases = root.locator('[data-affix-case]');
  const result = [];
  for (const control of await cases.all()) {
    const name = await control.getAttribute('data-affix-case');
    const fragments = await control.evaluate(readFragments);
    result.push({ name, fragments });
  }
  return result;
}

/** Changes the adornments while a native edit and backward selection are in progress. */
async function revise(root: Locator, field: Locator, draft: string) {
  const original = await field.elementHandle();

  try {
    await field.fill(draft);
    await field.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 6, 'backward'));
    await root.locator('[data-revise-affixes]').dispatchEvent('click');

    const fragments = await affixes(root);
    const editor = await field.evaluate((node: HTMLInputElement, previous) => ({
      value: node.value,
      retained: node === previous,
      focused: document.activeElement === node,
      selection: [node.selectionStart, node.selectionEnd, node.selectionDirection]
    }), original);
    return { fragments, editor };
  }
  finally {
    await original?.dispose();
  }
}

/** Reads the native values after the original clear, visibility, and selection actions. */
function values(root: Locator) {
  return root.locator('input, textarea').evaluateAll(elements => elements.map(node => {
    if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
      return { value: node.value, type: node.type };
    }
    throw new Error('Missing the native field');
  }));
}

/** Runs edits against each family with the same authored affixes in React and Svelte. */
export async function observeAffixes(page: Page, group: AffixGroup) {
  const root = page.locator(`[data-affix-fixture="${group}"]`);
  await root.waitFor();
  const initial = await affixes(root);

  /** Resolves the control from the fixture wrapper, independent of either component's root. */
  const instance = (name: string) => root.locator(`[data-affix-case="${name}"]`);
  const events = () => root.locator('[data-affix-events]').textContent();

  if (group === 'editors') {
    const input = instance('input');
    const password = instance('password').locator('.ant-input-password-icon');
    const updated = await revise(root, input.locator('input'), 'Edited draft');

    await input.locator('.ant-input-clear-icon').click();
    await instance('textarea').locator('.ant-input-clear-icon').click();
    await instance('mentions').locator('.ant-mentions-clear-icon').click();
    await password.click();
    await instance('search').getByRole('button').click();
    await instance('search-button').getByRole('button', { name: 'Submit 1: 0 mark' }).click();

    return {
      initial, updated, values: await values(root), events: await events(),
      password: await password.evaluate(readFragments)
    };
  }

  const range = instance('range');
  const updated = await revise(root, range.locator('input').first(), '2026-10-');

  await instance('date').locator('input').click();
  const panel = page.locator('.ant-picker-dropdown:visible');
  const header = panel.locator('.ant-picker-header').first();
  const navigation = await header.evaluate(readFragments);
  await header.locator('.ant-picker-header-next-btn').click();
  await panel.locator('td[title="2026-11-16"] .ant-picker-cell-inner').click();

  for (const name of ['range', 'time', 'time-range']) {
    const control = instance(name);
    await control.locator('.ant-picker').hover();
    await control.locator('.ant-picker-clear').click();
  }
  const removal = instance('multiple').locator('.ant-picker-selection-item-remove');
  await removal.first().click();

  return {
    initial, updated, navigation, tagsLeft: await removal.count(),
    values: await values(root), events: await events()
  };
}
