import type { Locator } from '@playwright/test';
import source from '../fixtures/ant-design-mentions-option-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

/** Reads the editable value and its event history after a choice. */
function readSelection(editor: Locator) {
  return editor.evaluate(node => {
    if (!(node instanceof HTMLTextAreaElement)) {
      throw new Error('Mention editor is missing its textarea');
    }

    return {
      focused: node === document.activeElement,
      value: node.value,
      selection: [node.selectionStart, node.selectionEnd],
      events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
    };
  });
}

test('Mentions clears option CSS and keeps the active mention until keyboard selection', async ({
  page
}) => {
  const { frames, afterSelection } = source.cases[0];
  await page.goto('/select-components-hydration.html?fixture=mentions-option-styles');
  await page.addScriptTag({ type: 'module', url: '/mentions-option-css-object.client.ts' });
  const editor = page.getByRole('combobox', { name: 'Mention editor' });
  await editor.pressSequentially('@al');
  await expect(page.locator('.probe-option')).toHaveCount(3);
  await editor.press('ArrowDown');
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of frames.entries()) {
    await setStylePhase(page, phase);
    const { value: query, ...selection } = await readSelection(editor);
    const menu = await page.locator('.probe-option').evaluateAll(options => ({
      rows: options.map(option => option.textContent.trim()),
      active: options.find(option => option.getAttribute('aria-selected') === 'true')
        ?.textContent.trim()
    }));

    expect({ ...selection, ...menu, query }, 'Mention state at phase ' + phase)
      .toEqual(frame.state);
    expect(await readStyles(), 'Option CSS at phase ' + phase).toEqual(frame.slots);
  }

  await editor.press('Enter');
  await expect.poll(() => readSelection(editor)).toEqual(afterSelection);
});
