import avatar from '../fixtures/ant-design-avatar-css-object-reference.json' with { type: 'json' };
import badge from '../fixtures/ant-design-badge-css-object-reference.json' with { type: 'json' };
import control from '../fixtures/ant-design-control-css-object-reference.json' with { type: 'json' };
import skeleton from '../fixtures/ant-design-skeleton-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

const cases = [
  { kind: 'avatar', source: avatar, selectors: {
    '.probe-image': '.probe-avatar img',
    '.probe-overflow': '.probe-group .ant-avatar-group-more .ant-avatar'
  } },
  { kind: 'badge', source: badge, selectors: {
    '.probe-status-text': '.probe-status .ant-badge-status-text',
    '.probe-corner': '.probe-ribbon-indicator .ant-ribbon-corner'
  } },
  { kind: 'skeleton', source: skeleton, selectors: {} },
  { kind: 'control', source: control, selectors: {} }
];

for (const { kind, source, selectors } of cases) {
  test.describe(kind, () => {
    test.use({ viewport: source.reference.viewport });

    test('CSS objects match the live React styles and preserve the draft', async ({ page }) => {
      await page.goto(`/select-components-hydration.html?fixture=${kind}`);
      await page.addScriptTag({ type: 'module', url: '/inline-css-object.client.ts' });
      const scopedSelectors: Record<string, string | undefined> = selectors;
      const { settings } = source;
      const partSelectors: Record<string, string | undefined> =
        'selectors' in settings ? settings.selectors : {};
      const parts = Object.entries(settings.parts).map(([name, keys]) => {
        const marker = '.probe-' + name;
        return { name, keys, selector: partSelectors[name] ?? scopedSelectors[marker] ?? marker };
      });
      const computed: Record<string, string[]> = 'computed' in settings ? settings.computed : {};
      const snapshots = 'snapshots' in settings ? settings.snapshots.map(([name, selector, key]) =>
        [name, scopedSelectors[selector] ?? selector, key]
      ) : [];
      if (kind === 'control') {
        const inputs = ['checkbox', 'checkbox-option', 'radio', 'radio-button', 'radio-option'];
        for (const name of inputs) {
          const input = page.locator('.probe-' + name + ' input');
          await input.evaluate((node: HTMLInputElement) => node.click());
        }
        await page.locator('.probe-switch').press('ArrowRight');
        await expect(page.locator('#probe-events')).toContainText('switch:true');
      }

      const editor = page.locator('#probe-editor');
      await editor.fill('Edited');
      await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 4));
      const originalEditor = await editor.elementHandle();
      if ('focusSelector' in settings) {
        await page.locator(settings.focusSelector).focus();
      }
      const handles = await Promise.all(parts.map(part => page.locator(part.selector).elementHandle()));

      for (const [phase, frame] of source.frames.entries()) {
        if (phase > 0) {
          await page.locator('#probe-update').dispatchEvent('click');
        }
        await expect(page.locator('#probe-phase')).toHaveText(String(phase));

        const observed = await page.evaluate(({ parts, handles, originalEditor, computed, snapshots }) => {
          const read = (style: CSSStyleDeclaration, keys: string[]) =>
            Object.fromEntries(keys.map(key => [key, style.getPropertyValue(key)]));

          const values = parts.map(({ name, keys, selector }, index) => {
            const node = document.querySelector<HTMLElement>(selector);
            if (!node) {
              throw new Error('Missing ' + selector);
            }

            const computedKeys = computed[name];
            return [name, {
              style: read(node.style, keys),
              same: node === handles[index],
              ...(computedKeys && { computed: read(getComputedStyle(node), computedKeys) })
            }];
          });
          const editor = document.querySelector<HTMLInputElement>('#probe-editor');
          const snapshot = Object.fromEntries(snapshots.map(([name, selector, key]) => {
            const node = document.querySelector(selector);
            if (key === 'checked' && node instanceof HTMLInputElement) return [name, node.checked];
            if (key === 'focused') return [name, node === document.activeElement];
            if (key === 'formData' && node instanceof HTMLFormElement) {
              const data = new FormData(node);
              return [name, [...data.entries()]];
            }
            return [name, key === 'text' ? node?.textContent : node?.getAttribute(key)];
          }));

          return {
            parts: Object.fromEntries(values),
            editor: {
              same: editor === originalEditor,
              focus: document.activeElement === editor,
              value: editor?.value,
              selection: [editor?.selectionStart, editor?.selectionEnd]
            },
            snapshot
          };
        }, { parts, handles, originalEditor, computed, snapshots });
        expect(observed, kind + ' style phase ' + phase).toEqual(frame);
      }

      if (kind === 'avatar') {
        await expect(page.locator('#probe-portal .probe-popup .probe-hidden')).toBeVisible();
      }
    });
  });
}

test('Skeleton keeps its styled host when the placeholder becomes loaded content', async ({ page }) => {
  await page.goto('/select-components-hydration.html?fixture=skeleton');
  await page.addScriptTag({ type: 'module', url: '/inline-css-object.client.ts' });
  const host = page.locator('.probe-main-host');
  const original = await host.elementHandle();
  await expect(host.locator('.probe-main-root')).toBeVisible();

  await page.locator('#probe-ready').click();

  await expect(host.locator('#probe-loaded')).toBeVisible();
  expect(await host.evaluate((node, before) => node === before, original)).toBe(true);
  await expect(host).toHaveCSS('outline-offset', '11px');
  await expect(host.locator('.probe-main-root')).toHaveCount(0);
});
