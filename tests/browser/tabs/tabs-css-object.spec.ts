import { expect, test } from '../test';
import source from '../fixtures/ant-design-tabs-css-object-reference.json' with { type: 'json' };

/** Reads the authored declarations on the public Tabs semantic slots. */
function readTabsStyles(slots: typeof source.slots) {
  const declarations: Record<string, Record<string, string> | null> = {};

  for (const [key, { selector, properties }] of Object.entries(slots)) {
    const node = document.querySelector<HTMLElement>(selector);
    if (!node) {
      declarations[key] = null;
      continue;
    }

    const entries = properties.map(property => [property, node.style.getPropertyValue(property)]);
    declarations[key] = Object.fromEntries(entries.filter(([, value]) => value !== ''));
  }

  return declarations;
}

test.use({ viewport: source.reference.viewport, reducedMotion: 'reduce' });

for (const wrapped of [true, false]) {
  test(`Tabs keeps CSS object layers and focus with the ${wrapped ? 'wrapped' : 'default'} bar`,
    async ({ page }) => {
      await page.goto('/?fixture=tabs-css-object');
      if (!wrapped) await page.getByLabel('Use wrapped tab bar').uncheck();
      const root = page.locator(source.slots.root.selector);
      const header = page.locator(source.slots.header.selector);
      const panel = root.getByRole('tabpanel');
      const popup = page.locator(source.slots.popup.selector);
      const draft = page.getByRole('textbox', { name: 'Tabs style draft', exact: true });
      const phase = page.getByLabel('Tabs style phase');
      const retained = [root, header, panel, popup, draft];
      await expect(popup).toBeVisible();
      await draft.fill('Retained draft');
      await draft.evaluate(node => (node as HTMLInputElement).setSelectionRange(2, 7));
      const previousNodes = await Promise.all(retained.map(node => node.elementHandle()));

      for (const [index, frame] of source.frames.entries()) {
        if (index > 0) await phase.selectOption(String(index));

        await expect.poll(() => page.evaluate(readTabsStyles, source.slots))
          .toEqual(frame.declarations);
        await expect(draft).toBeFocused();
        await expect(draft).toHaveValue(frame.draft);
        const selection = await draft.evaluate(node => {
          const input = node as HTMLInputElement;
          return [input.selectionStart, input.selectionEnd];
        });
        expect(selection).toEqual(frame.selection);
        await expect(root.getByRole('tab', { selected: true })).toHaveText(frame.active);
        await expect(page.getByLabel('Tabs style changes')).toHaveText(JSON.stringify(frame.changes));
        for (const [index, node] of retained.entries()) {
          expect(await node.evaluate((element, old) => element === old, previousNodes[index]))
            .toBe(true);
        }
      }

      const listbox = popup.getByRole('listbox');
      await listbox.focus();
      await expect(listbox).toBeFocused();
      await phase.selectOption('0');
      await expect.poll(() => page.evaluate(readTabsStyles, source.slots))
        .toEqual(source.frames[0].declarations);
      await expect(listbox).toBeFocused();

      await Promise.all(previousNodes.map(node => node?.dispose()));
    });
}

test('a wrapped Tabs bar keeps the CSS text contract and can replace individual layers',
  async ({ page }) => {
    await page.goto('/?fixture=tabs-css-object');
    const text = page.getByTestId('tabs-style-bar');
    await expect(text).toHaveAttribute('data-header', 'margin-bottom:5px;padding-top:8px');
    await expect(text).toHaveAttribute(
      'data-indicator',
      'background-color:rgb(31, 32, 33);opacity:0.8;width:9px;transform:none'
    );
    await page.getByLabel('Tabs style phase').selectOption('1');
    await page.getByLabel('Override wrapped tab bar styles').check();

    const header = page.locator(source.slots.header.selector);
    const indicator = page.locator(source.slots.indicator.selector);
    await expect(header).toHaveCSS('margin-bottom', '9px');
    await expect(header).toHaveCSS('padding-top', '2px');
    await expect(indicator).toHaveCSS('width', '12px');
  });
