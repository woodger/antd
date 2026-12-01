import source from '../fixtures/ant-design-content-css-object-reference.json' with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: source.reference.viewport });

for (const mode of ['alert', 'divider', 'divider-line', 'statistic', 'statistic-timer'] as const) {
  test(`${mode} CSS styles match the live React slots and preserve the draft`, async ({ page }) => {
    if (mode === 'statistic-timer') {
      await page.clock.setFixedTime(source.settings.timestamp);
    }
    await page.goto(`/select-components-hydration.html?${mode}`);
    await page.addScriptTag({ type: 'module', url: '/content-css-object.client.ts' });
    const root = page.locator('.probe-slot-root');
    const editor = page.locator('#probe-editor');
    await editor.fill('Edited');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 4));
    const originalRoot = await root.elementHandle();
    const originalEditor = await editor.elementHandle();
    const profile = mode === 'alert' ? source.settings.profiles.alert
      : mode === 'divider' || mode === 'divider-line' ? source.settings.profiles.divider
        : source.settings.profiles.statistic;
    const { slots } = profile;
    const { properties } = source.settings;

    for (const [phase, frame] of source.frames[mode].entries()) {
      if (phase > 0) {
        await page.locator('#probe-update').dispatchEvent('click');
      }
      await expect(page.locator('#probe-phase')).toHaveText(String(phase));
      if (frame.valueText !== null) {
        await expect(root.locator('.probe-slot-value')).toHaveText(frame.valueText);
      }

      const observed = await root.evaluate((node, args) => {
        const editor = document.querySelector<HTMLInputElement>('#probe-editor');
        const read = (name: string) =>
          [...document.querySelectorAll<HTMLElement>('.probe-slot-' + name)].map(part =>
            Object.fromEntries(args.properties.map(key => [key, part.style.getPropertyValue(key)]))
          );

        return {
          styles: Object.fromEntries(args.slots.map(name => [name, read(name)])),
          root: {
            tag: node.localName,
            same: node === args.originalRoot,
            railIsRoot: node.classList.contains('probe-slot-rail')
          },
          editor: {
            same: editor === args.originalEditor,
            focus: document.activeElement === editor,
            value: editor?.value,
            selection: [editor?.selectionStart, editor?.selectionEnd]
          },
          valueText: node.querySelector('.probe-slot-value')?.textContent ?? null
        };
      }, { properties, slots, originalRoot, originalEditor });
      expect(observed).toEqual(frame);
    }
  });
}
