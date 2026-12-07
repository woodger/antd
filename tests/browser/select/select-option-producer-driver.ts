// Replays the same option content, search, and keyboard interactions against both packages.
import type { Page } from '@playwright/test';

export const optionProducerProfiles = [
  { id: 'select', family: 'select', virtual: false },
  { id: 'auto-complete', family: 'auto-complete', virtual: false },
  { id: 'select-virtual', family: 'select', virtual: true },
  { id: 'auto-complete-virtual', family: 'auto-complete', virtual: true }
] as const;
export type OptionProducerProfile = typeof optionProducerProfiles[number];
export const optionProducerViewport = { width: 980, height: 700 };
export const optionProducerPhases = ['rich', 'zero', 'null', 'false', 'array', 'default', 'blank'];

export interface ProducerOption {
  key: string;
  caption: string;
  code?: string;
  detail?: string;
  title?: string;
  disabled?: boolean;
  entries?: ProducerOption[];
  'data-option-probe'?: string;
}

/** Supplies grouped options and extra rows that exercise the virtual list. */
export function optionProducerOptions(): ProducerOption[] {
  return [
    { key: 'warm', caption: 'Warm', entries: [
      { key: 'alpha', code: 'a', caption: 'Alpha', detail: 'first', title: 'Alpha title',
        'data-option-probe': 'a' },
      { key: 'amber', code: 'az', caption: 'Amber', detail: 'disabled', disabled: true,
        title: 'Amber title', 'data-option-probe': 'az' },
      { key: 'beta', code: 'b', caption: 'Beta', detail: 'middle', title: 'Beta title',
        'data-option-probe': 'b' }
    ] },
    { key: 'cool', caption: 'Cool', entries: Array.from({ length: 28 }, (_, index) => ({
      key: `tail-${index}`, code: `t${index}`, caption: `Tail ${index}`, detail: 'extra',
      'data-option-probe': `t${index}`
    })) }
  ];
}

export const optionProducerFields = { label: 'caption', value: 'code', options: 'entries' };

/** Reads the two implementations' row content without depending on native button markup. */
function readProducedRows(codes: string[]) {
  return codes.map(code => {
    const row = document.querySelector(`.ant-select-item-option[data-option-probe="${code}"]`);
    const content = row?.firstElementChild;
    return row && content ? {
      code,
      text: content.textContent?.trim(),
      part: content.querySelector('[data-produced-option]')?.outerHTML ?? null,
      title: row.getAttribute('title'),
      disabled: row.classList.contains('ant-select-item-option-disabled')
    } : { code };
  });
}

/** Updates the owner without replacing the editor, then selects a visually empty row. */
export async function observeOptionProducer(page: Page, profile: OptionProducerProfile) {
  const input = page.getByRole('combobox', { name: 'Computed option', exact: true });
  const next = page.getByRole('button', { name: 'Advance option renderer', exact: true });
  const row = page.locator('.ant-select-item-option[data-option-probe=b]');
  await input.click();
  await row.waitFor();
  const first = await page.evaluate(readProducedRows, ['a', 'az', 'b']);
  const tail = page.locator('.ant-select-item-option[data-option-probe=t27]');
  const tailMounted = await tail.count() > 0;
  await input.fill('Tail 27');
  await tail.waitFor();
  const foundTail = await page.evaluate(readProducedRows, ['t27']);

  await input.fill('Beta');
  await tail.waitFor({ state: 'detached' });
  await row.waitFor();
  await input.press('ArrowDown');
  await input.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 3));
  const originalEditor = await input.elementHandle();
  const originalRow = await row.elementHandle();

  try {
    const activeId = await input.getAttribute('aria-activedescendant');
    const searched = await page.evaluate(readProducedRows, ['b']);
    const frames = [];
    for (const phase of optionProducerPhases.slice(1)) {
      await next.dispatchEvent('click');
      await page.locator(`[data-option-producer-phase="${phase}"]`)
        .waitFor({ state: 'attached' });
      frames.push({ phase, row: (await page.evaluate(readProducedRows, ['b']))[0] });
    }
    const editor = await input.evaluate((node: HTMLInputElement, original) => ({
      same: node === original,
      focused: node === document.activeElement,
      value: node.value,
      selection: [node.selectionStart, node.selectionEnd]
    }), originalEditor);
    const sameRow = await row.evaluate((node, original) => node === original, originalRow);
    const activeRetained = await input.getAttribute('aria-activedescendant') === activeId;

    await input.press('Enter');
    await page.waitForFunction(() => document.getElementById('option-producer-events')
      ?.textContent !== '[]');
    await page.waitForFunction(() => document.querySelector('[aria-label="Computed option"]')
      ?.getAttribute('aria-expanded') === 'false');
    const events = await page.locator('#option-producer-events').textContent();
    const selection = await page.evaluate(family => {
      const editor = document.querySelector<HTMLInputElement>('input[aria-label="Computed option"]');
      const select = editor?.closest('.ant-select');
      return family === 'select' ? select?.querySelector('.ant-select-content-has-value')
        ?.textContent?.trim() : editor?.value;
    }, profile.family);

    return { first, tailMounted, foundTail, searched, frames, editor, sameRow, activeRetained,
      events, selection };
  }
  finally {
    await originalEditor.dispose();
    await originalRow.dispose();
  }
}
