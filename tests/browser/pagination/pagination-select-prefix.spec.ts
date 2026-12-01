import { expect, test } from '../test';
import reference from '../fixtures/ant-design-pagination-select-prefix-reference.json' with { type: 'json' };

test.use({ viewport: reference.reference.viewport });

for (const { sample, result } of reference.cases) {
  test(`Pagination size changer uses the Select prefix for ${sample.name}`, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'pagination-select-prefix', profile: sample.name });
    await page.goto(`/?${query}`);
    const fixture = page.locator('#pagination-select-prefix-fixture');
    const input = fixture.getByRole('combobox', { name: 'Choose prefixed size', exact: true });
    const wrapper = 'selectPrefixCls' in sample ? sample.selectPrefixCls : undefined;
    const local = 'local' in sample ? sample.local : undefined;
    const editorClass = new RegExp(`(?:^|\\s)${result.inputPrefix}-input(?:\\s|$)`);

    await expect(input).toHaveClass(editorClass);
    await input.click();

    await expect(page.locator(`.${result.popupClass}`)).toBeVisible();
    const rules = await fixture.evaluate((node, { wrapper, local }) => {
      const styles = [...document.styleSheets].flatMap(sheet =>
        [...sheet.cssRules].map(rule => rule.cssText)
      ).join('\n');
      const wrapperElement = node.querySelector('[selectprefixcls]');

      return {
        wrapperAttribute: wrapperElement?.getAttribute('selectprefixcls') ?? null,
        wrapperRule: wrapper ? styles.includes('.' + wrapper) : false,
        localRule: local ? styles.includes('.' + local) : null
      };
    }, { wrapper, local });
    expect(rules).toEqual({
      wrapperAttribute: result.wrapperAttribute,
      wrapperRule: result.wrapperRule,
      localRule: result.localRule
    });
    await expect(input).toBeFocused();
  });
}
