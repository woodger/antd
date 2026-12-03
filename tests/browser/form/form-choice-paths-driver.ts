import type { Page } from '@playwright/test';

/** Exercises current NamePaths through real choices, keyed movement, reset, and submit. */
export async function observeFormChoicePaths(page: Page) {
  const first = page.locator('[data-choice-row="0"]');
  const second = page.locator('[data-choice-row="1"]');
  await first.waitFor();
  const steps = [{ step: 'initial', ...await snapshot(page) }];

  await first.getByRole('checkbox', { name: 'False flag', exact: true }).check();
  steps.push({ step: 'checked', ...await snapshot(page) });
  await second.getByRole('radio', { name: 'Zero mode', exact: true }).check();
  steps.push({ step: 'selected', ...await snapshot(page) });
  await page.locator('#choice-write').click();
  steps.push({ step: 'external-write', ...await snapshot(page) });
  await page.locator('#choice-move').click();
  steps.push({ step: 'moved', ...await snapshot(page) });
  await first.locator('label').filter({ hasText: 'False mode' }).click();
  await second.getByRole('checkbox', { name: 'False flag', exact: true }).uncheck();
  steps.push({ step: 'edited-after-move', ...await snapshot(page) });
  await page.locator('#choice-reset').click();
  steps.push({ step: 'reset', ...await snapshot(page) });
  await page.locator('#choice-submit').click();
  await page.waitForFunction(() => document.getElementById('choice-submitted')?.textContent);
  steps.push({ step: 'submitted', ...await snapshot(page) });

  return steps;
}

/** Reads the group identifier's ownership independently of its generated string. */
async function snapshot(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
  return page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-choice-row]'));
    const submitted = document.getElementById('choice-submitted')?.textContent;
    return {
      values: JSON.parse(document.getElementById('choice-model')?.textContent ?? '{}') as unknown,
      events: JSON.parse(document.getElementById('choice-events')?.textContent ?? '[]') as unknown,
      submitted: submitted ? JSON.parse(submitted) as unknown : null,
      rows: rows.map(row => ({
        key: row.dataset.choiceRow,
        index: row.dataset.choiceIndex,
        flags: readGroup(row, '.ant-checkbox-group'),
        tone: readGroup(row, '.ant-radio-group')
      }))
    };

    /** Records checked state and stable author IDs across both DOM representations. */
    function readGroup(row: HTMLElement, selector: string) {
      const group = row.querySelector(selector);
      if (!group?.id) throw new Error('Missing FormItem group identifier');
      const all = Array.from(document.querySelectorAll('[id]'));
      const inputs = Array.from(group.querySelectorAll('input'));
      return {
        idOwners: all.filter(node => node.id === group.id).length,
        checked: inputs.map(input => input.checked),
        authoredId: inputs[1]?.id,
        radioNames: inputs.filter(input => input.type === 'radio').map(input => input.name)
      };
    }
  });
}
