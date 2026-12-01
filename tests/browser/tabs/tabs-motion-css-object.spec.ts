import { expect, test } from '../test';
import source from '../fixtures/ant-design-tabs-motion-css-object-reference.json' with { type: 'json' };

/** Reads only the style properties measured across source motion phases. */
function readPanelStyle(node: HTMLElement, properties: readonly string[]) {
  const entries = properties.map(property => [property, node.style.getPropertyValue(property)]);

  return Object.fromEntries(entries.filter(([, value]) => value !== ''));
}

test.use({ viewport: source.reference.viewport, reducedMotion: 'no-preference' });

test('Tabs motion CSS objects override the current panel and restore its steady styles',
  async ({ page }) => {
    await page.goto('/?fixture=tabs-motion-css-object');
    const root = page.locator('#motion-css-object');
    const alpha = root.getByRole('tabpanel', { name: 'Alpha', exact: true });
    const beta = root.getByRole('tabpanel', { name: 'Beta', exact: true });
    const betaTab = root.getByRole('tab', { name: 'Beta', exact: true });
    await expect.poll(() => alpha.evaluate(readPanelStyle, source.properties)).toEqual(source.before);

    await betaTab.focus();
    await betaTab.press('Enter');
    await expect(beta).toHaveClass(/tabs-object-motion-enter-active/);
    const original = await beta.elementHandle();

    await expect(page.getByLabel('Tabs CSS motion start')).toHaveText(JSON.stringify(source.start));
    expect(await beta.evaluate(readPanelStyle, source.properties)).toEqual(source.active);

    await beta.evaluate(element => {
      const event = new TransitionEvent('transitionend', { bubbles: true, propertyName: 'opacity' });
      element.dispatchEvent(event);
    });

    await expect(beta).not.toHaveClass(/tabs-object-motion-enter-active/);
    expect(await beta.evaluate(readPanelStyle, source.properties)).toEqual(source.after.css);
    expect(await beta.evaluate((node, old) => node === old, original)).toBe(source.after.samePanel);
    await expect(root.getByRole('tab', { selected: true })).toHaveText(source.after.selected);
    await expect(betaTab).toBeFocused();
    await expect(page.getByLabel('Tabs CSS motion trace')).toHaveText(JSON.stringify(source.trace));
    await original?.dispose();
  });
