import source from '../fixtures/ant-design-listy-css-object-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

for (const { profile, frames } of source.cases) {
  test('Listy preserves the ' + profile + ' rows and draft as semantic CSS changes', async ({
    page
  }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile);
    await page.addScriptTag({ type: 'module', url: '/listy-css-object.client.ts' });
    const editor = page.getByRole('textbox', { name: 'Listy draft' });
    const fixed = page.locator('.probe-header.ant-listy-group-header-fixed');
    await expect(fixed).toHaveCount(profile === 'virtual' ? 1 : 0);
    await editor.fill('Draft text');
    await editor.evaluate(node => {
      if (node instanceof HTMLInputElement) node.setSelectionRange(2, 5, 'backward');
    });
    const readStyles = await observeStyles(page, source.settings.parts);

    for (const [phase, frame] of frames.entries()) {
      await setStylePhase(page, phase);
      expect(await readStyles(), 'Listy styles at phase ' + phase).toEqual(frame.slots);

      const state = await editor.evaluate(node => {
        if (!(node instanceof HTMLInputElement)) {
          throw new Error('Listy fixture is missing its row editor');
        }

        return {
          focused: node === document.activeElement,
          value: node.value,
          selection: [node.selectionStart, node.selectionEnd, node.selectionDirection],
          index: node.getAttribute('data-probe-index')
        };
      });
      expect(state, 'Listy editor at phase ' + phase).toEqual(frame.state);
    }
  });
}
