import { test, expect } from '../test';
import reference from '../../reference/ant-design-cascader-semantic-reference.json'
  with { type: 'json' };

for (const [profile, { frames }] of Object.entries(reference.profiles)) {
  test('Cascader reports authored semantic props across updates in ' + profile + ' mode', async ({
    page
  }) => {
    await page.goto('/?fixture=cascader-semantic&profile=' + profile);
    const control = page.locator('#cascader-semantic-fixture .semantic-control');
    const editor = control.getByRole('combobox');
    await expect(editor).toBeAttached();
    const original = await editor.elementHandle();
    if (profile === 'single') await editor.focus();

    for (const { phase, props } of frames) {
      if (phase > 0) {
        await page.getByLabel('Cascader semantic phase').evaluate((select: HTMLSelectElement) => {
          select.value = '1';
          select.dispatchEvent(new Event('change', { bubbles: true }));
        });
      }

      const expected = {
        ...props,
        presentation: { ...props.presentation, size: props.presentation.size ?? 'medium' }
      };
      await expect.poll(() => control.evaluate(node => {
        const local = node.style.getPropertyValue('--semantic-local');
        const provider = node.style.getPropertyValue('--semantic-provider');
        return {
          local: JSON.parse(decodeURIComponent(local)),
          provider: JSON.parse(decodeURIComponent(provider)),
          region: node.style.getPropertyValue('--semantic-region'),
          classes: [...node.classList].filter(name => name.startsWith('sem-'))
        };
      })).toEqual({
        local: expected, provider: expected, region: props.region ?? 'none',
        classes: ['sem-provider', 'sem-' + (props.field ?? 'default')]
      });
      expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
      if (profile === 'single') await expect(editor).toBeFocused();
    }

    await original?.dispose();
  });
}
