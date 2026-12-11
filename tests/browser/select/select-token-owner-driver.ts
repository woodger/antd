import type { Page } from '@playwright/test';

export const selectTokenOwnerProfiles = [
  { id: 'steady-tags', mode: 'tags', split: true, reaction: 'keep' },
  { id: 'replace-tags', mode: 'tags', split: true, reaction: 'replace' },
  { id: 'replace-options', mode: 'multiple', split: true, reaction: 'replace' },
  { id: 'replace-query', mode: 'multiple', split: false, reaction: 'replace' },
  { id: 'remove-query', mode: 'tags', split: false, reaction: 'remove' },
  { id: 'remove-options', mode: 'multiple', split: true, reaction: 'remove' },
  { id: 'remove-tags', mode: 'tags', split: true, reaction: 'remove' },
  { id: 'intrinsic-tags', mode: 'tags', split: true, reaction: 'replace', intrinsic: true },
  { id: 'intrinsic-query', mode: 'multiple', split: false, reaction: 'replace', intrinsic: true },
  { id: 'clear-query', mode: 'multiple', split: false, reaction: 'keep', clear: 'draft' },
  { id: 'clear-selected', mode: 'tags', split: false, reaction: 'keep', clear: 'selection' },
  { id: 'clear-replace', mode: 'multiple', split: false, reaction: 'replace', clear: 'draft' },
  { id: 'clear-remove', mode: 'tags', split: false, reaction: 'remove', clear: 'draft' },
  { id: 'clear-resplit', mode: 'tags', split: false, reaction: 'keep', clear: 'restore' },
  { id: 'clear-limit', mode: 'multiple', split: false, reaction: 'keep', clear: 'limit' }
] as const;

export type SelectTokenOwnerProfile = (typeof selectTokenOwnerProfiles)[number];

/** Reads the initiating edit and a subsequent edit from the committed owner. */
export async function observeSelectTokenOwner(page: Page, profile: SelectTokenOwnerProfile) {
  const field = page.getByRole('combobox', { name: 'Token owner', exact: true });
  await field.focus();
  const clearing = 'clear' in profile;
  if (profile.split || clearing && profile.clear === 'draft') {
    await page.keyboard.insertText('draft');
    await field.and(page.locator('[aria-expanded="true"]')).waitFor();
  }

  if (clearing) {
    await page.getByRole('button', { name: 'Clear token owner', exact: true }).click();
  }
  else {
    await field.selectText();
    await page.keyboard.insertText(profile.split ? 'Beta,Gamma' : 'query');
  }
  const edit = await readState(page);
  if (profile.reaction === 'remove') {
    return { edit, next: null };
  }

  await field.selectText();
  await page.keyboard.insertText('follow-up');
  return { edit, next: await readState(page, edit.events.length) };
}

/** Lets open-state updates settle before reading browser state and the callback trace. */
async function readState(page: Page, previousEvents = 0) {
  return page.evaluate(async start => {
    for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
    const editor = document.querySelector<HTMLInputElement>('input[aria-label="Token owner"]');
    const trace = document.querySelector('#select-token-owner-events')?.textContent;
    const owner = document.querySelector('#select-token-owner-fixture');
    const events = JSON.parse(trace ?? '[]') as unknown[][];
    return {
      revision: Number(owner?.getAttribute('data-revision')),
      query: editor?.value ?? null,
      focused: Boolean(editor && editor === document.activeElement),
      expanded: editor?.getAttribute('aria-expanded') ?? null,
      events: events.slice(start)
    };
  }, previousEvents);
}
