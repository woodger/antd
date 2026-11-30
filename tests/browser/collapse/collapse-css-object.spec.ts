import reference from '../fixtures/ant-design-collapse-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

test('matches source Collapse slot layers and preserves the editor and keyboard toggle', async ({ page }) => {
  await page.goto('/select-components-hydration.html?collapse-css-object');
  await page.addScriptTag({ type: 'module', url: '/collapse-css-object.client.ts' });
  const root = page.locator('#root');
  const editor = root.locator('#probe-editor');

  await editor.fill('Edited');
  await editor.evaluate(node => {
    if (!(node instanceof HTMLInputElement)) throw new Error('Missing draft input');
    node.setSelectionRange(1, 4);
  });
  const original = await editor.elementHandle();

  for (const [phase, frame] of reference.frames.entries()) {
    if (phase > 0) {
      await root.locator('#probe-update').dispatchEvent('click');
    }

    await expect(root.locator('#probe-phase')).toHaveText(String(phase));
    const observed = await root.evaluate((element, parts) => {
      const slots = Object.fromEntries(Object.entries(parts).map(
        ([slot, { selector, properties }]) => {
          const node = element.querySelector<HTMLElement>(selector);
          if (!node) throw new Error(`Missing ${selector}`);
          const values = Object.fromEntries(properties.map(key => [
            key, node.style.getPropertyValue(key)
          ]));
          return [slot, values];
        }
      ));
      const body = element.querySelector<HTMLElement>('#probe-arrow-body');
      const item = element.querySelector<HTMLElement>('#probe-arrow-item');
      return {
        slots,
        arrow: {
          value: body?.style.getPropertyValue('outline-offset'),
          keep: body?.style.getPropertyValue('--probe-keep'),
          item: item?.style.getPropertyValue('--probe-item')
        }
      };
    }, reference.settings.parts);
    expect(observed.slots).toEqual(frame.slots);
    expect(observed.arrow).toEqual({
      value: frame.slots.body['outline-offset'],
      keep: frame.arrow.keep,
      item: frame.slots.item['--probe-item']
    });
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

  const header = root.getByRole('button', { name: 'Panel', exact: true });
  await header.focus();
  await header.press('Enter');
  await expect(header).toHaveAttribute('aria-expanded', 'false');
  await expect(editor).toBeHidden();
  await header.press('Enter');
  await expect(header).toHaveAttribute('aria-expanded', 'true');
  await expect(editor).toHaveValue('Edited');
});
