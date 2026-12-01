import source from '../fixtures/ant-design-feedback-css-object-reference.json' with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: source.reference.viewport });

for (const mode of ['empty', 'result', 'spin', 'spin-nested'] as const) {
  test(`${mode} CSS objects keep live styles, native nodes and drafts in sync`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?${mode}`);
    await page.addScriptTag({ type: 'module', url: '/feedback-css-object.client.ts' });
    const root = page.locator('.probe-slot-root');
    const editor = page.locator('#probe-editor');
    await editor.fill('Edited');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 4));
    const originalRoot = await root.elementHandle();
    const originalEditor = await editor.elementHandle();
    const originalChild = mode === 'spin-nested'
      ? await root.locator('#probe-inside').elementHandle() : null;
    const kind = mode === 'spin-nested' ? 'spin' : mode;
    const { properties } = source.settings;
    const { slots } = source.settings.profiles[kind];

    for (const [phase, frame] of source.frames[mode].entries()) {
      if (phase > 0) {
        await page.locator('#probe-update').dispatchEvent('click');
      }

      await expect(page.locator('#probe-phase')).toHaveText(String(phase));
      const observed = await root.evaluate((node, args) => {
        const editor = document.querySelector<HTMLInputElement>('#probe-editor');
        const child = node.querySelector<HTMLInputElement>('#probe-inside');
        const read = (name: string) => {
          const selector = '.probe-slot-' + name;
          const part = node.matches(selector) ? node : node.querySelector<HTMLElement>(selector);
          return part && Object.fromEntries(
            args.properties.map(key => [key, part.style.getPropertyValue(key)])
          );
        };

        return {
          styles: Object.fromEntries(args.slots.map(name => [name, read(name)])),
          root: {
            tag: node.localName,
            same: node === args.originalRoot,
            sectionIsRoot: node.classList.contains('probe-slot-section')
          },
          editor: {
            same: editor === args.originalEditor,
            focus: document.activeElement === editor,
            value: editor?.value,
            selection: [editor?.selectionStart, editor?.selectionEnd]
          },
          child: child && {
            same: child === args.originalChild,
            value: child.value
          }
        };
      }, { properties, slots, originalRoot, originalEditor, originalChild });
      expect(observed).toEqual(frame);

      if (mode === 'spin-nested') {
        const custom = root.locator('[data-probe-custom]');
        await expect(custom).toHaveCSS('outline-offset', '0px');
        await expect(custom).toHaveCSS('opacity', '0.75');
        await expect(root.locator('#probe-inside').locator('..')).toHaveAttribute('inert', '');
      }
    }
  });
}
