import type { Locator, Page } from '@playwright/test';

/** Reads the authored count nodes and the values submitted by the original editors. */
function readCounts(form: HTMLFormElement) {
  const data = new FormData(form);
  const slots = [...form.querySelectorAll('.composed-count, .rc-textarea-data-count')].map(slot => ({
    text: slot.textContent,
    children: [...slot.children].map(node => ({
      tag: node.tagName,
      value: node.getAttribute('data-count-value'),
      text: node.textContent
    })),
    live: slot.getAttribute('aria-live')
  }));

  return {
    slots,
    values: [data.get('input'), data.get('area'), data.get('mentions')],
    edits: form.querySelector('[data-count-edits]')?.textContent
  };
}

/** Edits the real control and checks that the counter update retains its focus and selection. */
async function edit(field: Locator, value: string) {
  const original = await field.elementHandle();

  try {
    await field.fill(value);
    await field.evaluate((node: HTMLInputElement | HTMLTextAreaElement) => {
      node.setSelectionRange(2, 4, 'backward');
    });

    return await field.evaluate((node: HTMLInputElement | HTMLTextAreaElement, previous) => ({
      retained: node === previous,
      focused: document.activeElement === node,
      selection: [node.selectionStart, node.selectionEnd, node.selectionDirection]
    }), original);
  }
  finally {
    await original?.dispose();
  }
}

/** Drives the same native edits against the published React bundle and the Svelte package. */
export async function observeCountContent(page: Page) {
  const form = page.locator('form[data-count-content]');
  const input = form.getByRole('textbox', { name: 'Input with composed count', exact: true });
  const area = form.getByRole('textbox', { name: 'TextArea with composed count', exact: true });
  const mentions = form.locator('textarea[name="mentions"]');
  const initial = await form.evaluate(readCounts);

  const inputEditor = await edit(input, '😀cat');
  const afterInput = await form.evaluate(readCounts);

  const areaEditor = await edit(area, '😀y\nzz');
  const afterArea = await form.evaluate(readCounts);

  const mentionsEditor = await edit(mentions, '😀one\ntwo');
  const afterMentions = await form.evaluate(readCounts);

  return { initial, afterInput, afterArea, afterMentions, inputEditor, areaEditor, mentionsEditor };
}
