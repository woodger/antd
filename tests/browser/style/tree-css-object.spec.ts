import source from '../fixtures/ant-design-tree-css-object-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

test('Tree and DirectoryTree preserve styled nodes, keyboard selection, and focus', async ({
  page
}) => {
  await page.goto('/select-components-hydration.html?fixture=tree-styles');
  await page.addScriptTag({ type: 'module', url: '/tree-css-object.client.ts' });
  for (const profile of source.settings.profiles) {
    const list = page.locator('.probe-' + profile).getByRole('tree');
    await list.focus();
    await list.press('Home');
    await list.press('ArrowDown');
    await list.press('Enter');
  }

  const directory = page.locator('.probe-directory').getByRole('tree');
  const initialActive = await directory.getAttribute('aria-activedescendant');
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of source.frames.entries()) {
    await setStylePhase(page, phase);
    const state = await directory.evaluate((node, { initialActive, profiles }) => {
      const active = node.getAttribute('aria-activedescendant');
      const selected = profiles.map(profile => Array.from(document.querySelectorAll(
        '.probe-' + profile + ' .ant-tree-node-selected .probe-tree-title'
      ), title => title.textContent.trim()));
      const events = JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null');

      return {
        focused: node === document.activeElement,
        activeStable: Boolean(active) && active === initialActive,
        selected,
        events
      };
    }, { initialActive, profiles: source.settings.profiles });

    expect(state, 'Tree state at phase ' + phase).toEqual(frame.state);
    expect(await readStyles(), 'Tree CSS at phase ' + phase).toEqual(frame.slots);
  }
});
