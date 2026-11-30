import { expect, test } from '../test';
import source from '../fixtures/ant-design-affix-css-object-reference.json' with { type: 'json' };

/** Measures styles on the wrapper and geometry on the fixed content and its placeholder. */
function readAffixStyles(root: HTMLElement, properties: readonly string[]) {
  const scroller = root.parentElement;
  const fixed = root.querySelector<HTMLElement>('.ant-affix');
  const placeholder = root.querySelector<HTMLElement>('[aria-hidden="true"]');
  if (!scroller || !fixed || !placeholder) return;

  const entries = properties.map(property => [property, root.style.getPropertyValue(property)]);
  const box = fixed.getBoundingClientRect();
  const placeholderBox = placeholder.getBoundingClientRect();
  return {
    declarations: Object.fromEntries(entries.filter(([, value]) => value !== '')),
    geometry: {
      position: getComputedStyle(fixed).position,
      top: box.top - scroller.getBoundingClientRect().top,
      size: [box.width, box.height],
      placeholder: [placeholderBox.width, placeholderBox.height]
    }
  };
}

test.use({ viewport: source.reference.viewport, reducedMotion: 'reduce' });

test('Affix clears CSS object properties while keeping its fixed content and focus',
  async ({ page }) => {
    await page.goto('/?fixture=affix-css-object');
    const root = page.locator('#affix-object-root');
    const fixed = root.locator('.ant-affix');
    const draft = root.getByRole('textbox', { name: 'Affix CSS draft' });
    const phase = page.getByLabel('Affix style phase');
    await page.locator('#affix-object-scroll').evaluate(node => { node.scrollTop = 85; });
    await expect(fixed).toHaveCSS('position', 'fixed');
    await draft.fill('Retained CSS draft');
    await draft.evaluate(node => (node as HTMLInputElement).setSelectionRange(1, 6));
    const retained = [root, fixed, draft];
    const previousNodes = await Promise.all(retained.map(node => node.elementHandle()));

    for (const [index, frame] of source.frames.entries()) {
      if (index > 0) await phase.selectOption(String(index));

      await expect.poll(() => root.evaluate(readAffixStyles, source.properties)).toEqual({
        declarations: frame.declarations,
        geometry: frame.geometry
      });
      await expect(draft).toHaveValue(frame.draft);
      await expect(draft).toBeFocused();
      const selection = await draft.evaluate(node => {
        const input = node as HTMLInputElement;
        return [input.selectionStart, input.selectionEnd];
      });
      expect(selection).toEqual(frame.selection);
      await expect(page.getByLabel('Affix CSS changes')).toHaveText(JSON.stringify(frame.changes));
      for (const [nodeIndex, node] of retained.entries()) {
        expect(await node.evaluate((element, old) => element === old, previousNodes[nodeIndex]))
          .toBe(true);
      }
    }

    await Promise.all(previousNodes.map(node => node?.dispose()));
  });
