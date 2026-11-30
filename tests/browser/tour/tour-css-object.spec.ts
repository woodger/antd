import source from '../fixtures/ant-design-tour-css-object-reference.json' with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: source.reference.viewport });

test('Tour CSS objects follow the React mask, panel and button layers across live changes', async ({
  page
}) => {
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/tour-css-object.client.ts' });
  const popup = page.locator('.ant-tour');
  const editor = popup.locator('#editor');
  await expect(popup.locator('.ant-tour-title')).toHaveText('Step 1');
  await editor.fill('Edited');
  await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 4));
  const originalPopup = await popup.elementHandle();
  const originalEditor = await editor.elementHandle();

  for (const [index, frame] of source.frames.entries()) {
    if (index === 1 || index === 2) {
      await page.locator('#probe-update').dispatchEvent('click');
      await expect(page.locator('#probe-phase')).toHaveText(String(index));
    }
    else if (index === 3) {
      await popup.locator('.ant-tour-next-btn').dispatchEvent('click');
    }
    else if (index === 4) {
      await popup.locator('.ant-tour-prev-btn').dispatchEvent('click');
    }

    await expect(popup.locator('.ant-tour-title')).toHaveText(frame.title);
    const observed = await popup.evaluate((node, { settings, originalPopup, originalEditor }) => {
      const mask = document.querySelector<HTMLElement>('.ant-tour-mask');
      const editor = node.querySelector<HTMLInputElement>('#editor');
      const read = (element: ElementCSSInlineStyle | null, keys = settings.properties) => {
        if (!element) return null;
        return Object.fromEntries(keys.map(key => [key, element.style.getPropertyValue(key)]));
      };
      const readPopupSlot = (name: string) => read(node.querySelector<HTMLElement>(
        '.ant-tour-' + name
      ));

      return {
        title: node.querySelector('.ant-tour-title')?.textContent,
        mask: read(mask, settings.maskProperties),
        maskColor: mask?.querySelector('rect[mask]')?.getAttribute('fill'),
        popup: read(node),
        slots: Object.fromEntries(settings.slots.map(name => [name, readPopupSlot(name)])),
        next: readPopupSlot('next-btn'),
        previous: readPopupSlot('prev-btn'),
        portal: [mask?.closest('#portal')?.id, node.closest('#portal')?.id],
        samePopup: node === originalPopup,
        editor: {
          value: editor?.value,
          same: editor === originalEditor,
          focus: document.activeElement === editor,
          selection: [editor?.selectionStart, editor?.selectionEnd]
        },
        events: JSON.parse(document.getElementById('probe-events')?.textContent ?? '[]')
      };
    }, { settings: source.settings, originalPopup, originalEditor });
    expect(observed, 'Tour style frame ' + index).toEqual(frame);
  }
});

test('custom Tour panels still receive CSS text for native elements and button options', async ({
  page
}) => {
  await page.goto('/select-components-hydration.html?custom');
  await page.addScriptTag({ type: 'module', url: '/tour-css-object.client.ts' });

  const panel = page.locator('#custom-step');
  await expect(panel).toHaveAttribute('data-step', '0');
  await expect(panel).toHaveCSS('outline-offset', '9px');
  await expect(panel.locator('#custom-title')).toHaveCSS('outline-offset', '12px');
  await expect(panel.locator('#custom-mask')).toHaveCSS('outline-offset', '1px');
  await expect(panel.locator('#custom-previous')).toHaveCSS('outline-offset', '3px');
  await expect(panel.locator('#custom-next')).toHaveCSS('outline-offset', '2px');

  await panel.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(panel).toHaveCount(0);
});
