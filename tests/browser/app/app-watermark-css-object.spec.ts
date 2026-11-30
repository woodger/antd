import appCase from '../fixtures/ant-design-app-css-object-reference.json' with { type: 'json' };
import watermarkCase from '../fixtures/ant-design-watermark-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

const cases = [
  { kind: 'app', settings: appCase.settings, frames: appCase.frames },
  { kind: 'watermark', settings: watermarkCase.settings, frames: watermarkCase.frames.live }
] as const;

for (const { kind, settings, frames } of cases) {
  test(`${kind} CSS object changes preserve the editor and live surface`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?${kind}`);
    await page.addScriptTag({ type: 'module', url: '/app-watermark-css-object.client.ts' });
    const root = page.locator('#root');
    const wrapper = root.locator('.probe-wrapper');
    const editor = wrapper.locator('#probe-editor');
    const surface = kind === 'app'
      ? page.locator('.ant-message-notice').filter({ hasText: 'Active notice' })
      : wrapper.locator(':scope > div[style*="background-image"]');

    await expect(root.locator('#probe-ref')).toHaveText(frames[0].tag);
    if (kind === 'app') {
      await wrapper.getByRole('button', { name: 'Open notice', exact: true }).click();
    }
    await expect(surface).toBeAttached();
    const originalSurface = await surface.elementHandle();
    await editor.fill('Edited');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 4));
    const originalEditor = await editor.elementHandle();

    for (const [phase, frame] of frames.entries()) {
      if (phase > 0) {
        await root.locator('#probe-update').dispatchEvent('click');
      }

      await expect(root.locator('#probe-phase')).toHaveText(String(phase));
      const observed = await wrapper.evaluate((node, names) => ({
        tag: node.localName,
        style: Object.fromEntries(names.map(name => [name, node.style.getPropertyValue(name)]))
      }), settings.properties);
      // Applying the full layer set keeps overflowX when clearing a local overflow shorthand.
      const style = kind === 'watermark' ? watermarkCase.frames.fresh[phase] : frame.style;
      expect(observed).toEqual({ tag: frame.tag, style });
      const presence = await surface.evaluate((node, { kind, original }) => {
        const same = node === original;
        if (kind === 'app') {
          const title = node.querySelector('.ant-message-notice-title');
          return { same, text: title?.textContent };
        }
        return {
          same,
          png: node.style.backgroundImage.includes('data:image/png'),
          pointerEvents: node.style.pointerEvents,
          zIndex: node.style.zIndex,
          removed: Number(document.getElementById('probe-removed')?.textContent)
        };
      }, { kind, original: originalSurface });
      expect(presence).toEqual(frame.presence);
      const state = await editor.evaluate((node: HTMLInputElement, before) => ({
        same: node === before,
        focus: node === document.activeElement,
        value: node.value,
        selection: [node.selectionStart, node.selectionEnd]
      }), originalEditor);
      expect(state).toEqual(frame.editor);
    }
  });
}
