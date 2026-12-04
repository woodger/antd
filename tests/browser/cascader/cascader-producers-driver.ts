// Observes the Cascader row and selection renderers through their public controls.
import type { Locator, Page } from '@playwright/test';

export const cascaderProducerModes = ['single', 'multiple', 'panel'] as const;
export type CascaderProducerMode = typeof cascaderProducerModes[number];
export const cascaderProducerPhases = ['rich', 'zero', 'false', 'null', 'array', 'text', 'blank', 'default'];
export const cascaderProducerFields = { value: 'code', label: 'name', children: 'branches' } as const;
export const cascaderProducerViewport = { width: 960, height: 640 };
export const cascaderProducerBay = '0__RC_CASCADER_SPLIT__bay';

export type ProducerPlace = {
  code: string | number;
  name: string;
  rank: number;
  branches?: readonly ProducerPlace[];
  title?: string;
  disabled?: boolean;
};

/** Provides authored option metadata and a branch whose child can be selected through search. */
export function cascaderProducerOptions(): ProducerPlace[] {
  return [
    { code: 0, name: 'North', rank: 10, branches: [
      { code: 'east', name: 'East', rank: 11 }, { code: 'bay', name: 'Bay', rank: 12 }
    ] },
    { code: 'solo', name: 'Solo', rank: 30, title: 'Authored solo title' },
    { code: 'lock', name: 'Locked', rank: 40, disabled: true }
  ];
}

/** Reads the row content and its original selection metadata across both DOM structures. */
function readRow(row: Locator) {
  return row.evaluate(node => {
    const label = node.querySelector('.ant-cascader-menu-item-content');
    const target = node.matches('[role=menuitemcheckbox]') ? node : node.querySelector('button');
    return {
      text: label?.textContent?.trim(), glyph: Boolean(label?.querySelector('[data-produced-row]')),
      highlights: Array.from(label?.querySelectorAll('.ant-cascader-menu-item-keyword') ?? [],
        mark => mark.textContent),
      title: target?.getAttribute('title'), checked: target?.getAttribute('aria-checked'),
      disabled: node.classList.contains('ant-cascader-menu-item-disabled')
    };
  });
}

/** Reads the visible selection and the values provided to the overflow summary. */
function readChoice(root: Locator, mode: CascaderProducerMode) {
  return root.evaluate((node, mode) => {
    if (mode === 'panel') {
      return null;
    }

    const content = node.querySelector('.ant-select-content');
    const tag = content?.querySelector('.ant-select-selection-item:not([aria-hidden=true])');
    const single = content?.querySelector('.selected-label') ?? content;
    const label = mode === 'multiple' ? tag?.querySelector('.ant-select-selection-item-content') : single;
    return {
      text: label?.textContent?.trim(),
      title: (mode === 'multiple' ? tag : single)?.getAttribute('title'),
      glyph: Boolean(label?.querySelector('[data-produced-selection]')),
      summary: content?.querySelector('[data-producer-summary]')?.textContent ?? null,
      hasValue: mode === 'single' ? Boolean(content?.classList.contains('ant-select-content-has-value')) : null
    };
  }, mode);
}

/** Switches renderers in place, then chooses a row whose rendered content is empty. */
export async function observeCascaderProducer(page: Page, mode: CascaderProducerMode) {
  const root = page.locator('.producer-control');
  const input = root.getByRole('combobox');
  const next = page.getByRole('button', { name: 'Advance Cascader renderer' });
  const surface = mode === 'panel' ? root : page.locator('.ant-cascader-dropdown:visible');
  const solo = surface.locator('[data-path-key=solo]');
  const locked = surface.locator('[data-path-key=lock]');
  const bay = surface.locator(`[data-path-key="${cascaderProducerBay}"]`);
  const events = page.locator('#cascader-producer-events');
  if (mode !== 'panel') {
    await input.click();
  }
  await solo.waitFor();

  const first = { row: await readRow(solo), locked: await readRow(locked), choice: await readChoice(root, mode) };
  if (mode === 'single') {
    await input.fill('Bay');
    await bay.waitFor();
    await input.press('ArrowDown');
  }
  const row = mode === 'single' ? bay : solo;
  const searched = mode === 'single' ? await readRow(row) : null;
  const originalRow = await row.elementHandle();
  const originalInput = mode === 'panel' ? undefined : await input.elementHandle();

  try {
    const frames = [];
    for (const phase of cascaderProducerPhases.slice(1, -1)) {
      await next.dispatchEvent('click');
      await page.locator(`[data-cascader-producer-phase=${phase}]`).waitFor();
      frames.push({ phase, row: await readRow(row), choice: await readChoice(root, mode) });
    }
    const sameRow = await row.evaluate((node, previous) => node === previous, originalRow);
    const editor = originalInput ? await input.evaluate((node: HTMLInputElement, previous) => ({
      same: node === previous, focused: node === document.activeElement, value: node.value
    }), originalInput) : null;

    if (mode === 'single') {
      await input.press('Enter');
    }
    else {
      await row.click();
    }
    await page.waitForFunction(() => document.getElementById('cascader-producer-events')?.textContent !== '[]');
    await next.dispatchEvent('click');
    await page.locator('[data-cascader-producer-phase=default]').waitFor();

    return { first, searched, frames, sameRow, editor, events: await events.textContent(),
      after: await readChoice(root, mode) };
  }
  finally {
    await originalRow.dispose();
    await originalInput?.dispose();
  }
}
