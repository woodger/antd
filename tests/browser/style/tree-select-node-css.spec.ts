import source from '../fixtures/ant-design-tree-select-node-css-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

test('TreeSelect clears node inline styles through popup slots and keeps the active search', async ({
  page
}) => {
  await page.goto('/select-components-hydration.html?fixture=tree-select-node-styles');
  await page.addScriptTag({ type: 'module', url: '/tree-select-node-css.client.ts' });
  const input = page.getByRole('combobox', { name: 'data selector' });
  await input.focus();
  await input.fill('Be');
  await input.evaluate(node => {
    if (node instanceof HTMLInputElement) {
      node.setSelectionRange(0, 1);
    }
  });
  const beta = page.locator('.probe-popup-data').getByText('Beta', { exact: true });
  await expect(beta).toBeVisible();
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of source.frames.entries()) {
    await setStylePhase(page, phase);
    const state = await input.evaluate((node, profiles) => {
      if (!(node instanceof HTMLInputElement)) {
        throw new Error('TreeSelect search has no input');
      }

      const rows = profiles.map(profile => Array.from(document.querySelectorAll(
        '.probe-popup-' + profile + ' .probe-label'
      ), title => title.textContent.trim()));

      return {
        focused: node === document.activeElement,
        draft: node.value,
        selection: [node.selectionStart, node.selectionEnd],
        rows,
        events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
      };
    }, source.settings.profiles);

    expect(state, 'TreeSelect state at phase ' + phase).toEqual(frame.state);
    expect(await readStyles(), 'TreeSelect CSS at phase ' + phase).toEqual(frame.slots);
  }

  await beta.click();
  await expect(page.locator('#probe-events')).toHaveText(JSON.stringify(source.afterSelection));
});
