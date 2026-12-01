import cardCase from '../fixtures/ant-design-card-css-object-reference.json' with { type: 'json' };
import descriptionsCase from '../fixtures/ant-design-descriptions-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

for (const [kind, source] of Object.entries({ card: cardCase, descriptions: descriptionsCase })) {
  for (const [mode, frames] of Object.entries(source.frames)) {
    test(`matches ${kind} CSS object layers and DOM ownership for ${mode}`, async ({ page }) => {
      const query = [kind, ...mode.split('/')].join('&');
      await page.goto(`/select-components-hydration.html?${query}`);
      await page.addScriptTag({ type: 'module', url: '/card-descriptions-css-object.client.ts' });
      const root = page.locator('#root');
      const editor = root.locator('input#probe-editor');

      await editor.fill('Edited');
      await editor.evaluate(node => {
        if (!(node instanceof HTMLInputElement)) throw new Error('Missing draft input');
        node.setSelectionRange(1, 4);
      });
      const original = await editor.elementHandle();

      for (const [phase, frame] of frames.entries()) {
        if (phase > 0) {
          await root.locator('#probe-update').dispatchEvent('click');
        }
        await expect(root.locator('#probe-phase')).toHaveText(String(phase));
        const slots = await root.evaluate((element, parts) => Object.fromEntries(
          Object.entries(parts).map(([slot, { selector, properties }]) => {
            const node = element.querySelector<HTMLElement>(selector);
            if (!node) throw new Error(`Missing ${selector}`);
            const values = Object.fromEntries(properties.map(key => [
              key, node.style.getPropertyValue(key)
            ]));
            return [slot, { tag: node.localName, values }];
          })
        ), source.settings.parts);
        expect(slots).toEqual(frame.slots);
        const state = await editor.evaluate((node, before) => {
          if (!(node instanceof HTMLInputElement)) throw new Error('Missing draft input');
          return {
            same: node === before,
            focus: node === document.activeElement,
            value: node.value,
            selection: [node.selectionStart, node.selectionEnd]
          };
        }, original);
        expect(state).toEqual(frame.editor);
      }
    });
  }
}
