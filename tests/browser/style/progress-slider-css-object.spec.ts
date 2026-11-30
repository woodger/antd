import type { Page } from '@playwright/test';
import progress from '../fixtures/ant-design-progress-css-object-reference.json'
  with { type: 'json' };
import slider from '../fixtures/ant-design-slider-css-object-reference.json' with { type: 'json' };
import { expect, test } from '../test';

/** Snapshots the identity of every measured element in a mounted package fixture. */
async function observeStyles(page: Page, parts: Record<string, string[]>) {
  const declarations = Object.entries(parts);
  const original = await Promise.all(declarations.map(([selector]) =>
    page.locator(selector).elementHandles()
  ));

  /** Reads native inline styles by selector, in the same DOM order as the React capture. */
  return () => page.evaluate(({ declarations, original }) =>
    Object.fromEntries(declarations.map(([selector, keys], slot) => {
      const nodes = document.querySelectorAll<HTMLElement | SVGElement>(selector);
      const values = Array.from(nodes, (node, index) => ({
        own: Object.fromEntries(keys.map(key => [key, node.style.getPropertyValue(key)])),
        same: node === original[slot][index]
      }));

      return [selector, values];
    })), { declarations, original }
  );
}

/** Changes the phase without moving pointer focus or the editor's selection. */
async function setStylePhase(page: Page, phase: number) {
  if (phase > 0) {
    await page.locator('#probe-update').dispatchEvent('click');
  }

  await expect(page.locator('#probe-phase')).toHaveText(String(phase));
}

test.describe('Progress CSS objects', () => {
  test.use({ viewport: progress.reference.viewport });

  test('matches line and SVG style clears while keeping the miniature label open', async ({ page }) => {
    await page.goto('/select-components-hydration.html?fixture=progress');
    await page.addScriptTag({ type: 'module', url: '/progress-slider-css-object.client.ts' });
    const editor = page.getByRole('textbox', { name: 'Draft' });
    await editor.fill('Edited');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 4));
    const originalEditor = await editor.elementHandle();
    await page.locator('#probe-mini .probe-body').hover();
    await expect(page.locator('.probe-indicator-mini')).toBeVisible();
    const readStyles = await observeStyles(page, progress.settings.parts);

    for (const [phase, frame] of progress.frames.entries()) {
      await setStylePhase(page, phase);

      const state = await page.evaluate(before => {
        const editor = document.querySelector<HTMLInputElement>('#probe-editor');
        const labels = document.querySelectorAll('[class*="probe-indicator-"]');
        return {
          editor: {
            same: editor === before,
            focus: editor === document.activeElement,
            value: editor?.value,
            selection: [editor?.selectionStart, editor?.selectionEnd]
          },
          labels: Array.from(labels, node => node.textContent)
        };
      }, originalEditor);
      expect(state, 'Progress state at phase ' + phase).toEqual(frame.state);
      expect(await readStyles(), 'Progress CSS at phase ' + phase).toEqual(frame.slots);
    }
  });
});

test.describe('Slider CSS objects', () => {
  test.use({ viewport: slider.reference.viewport });

  test('matches styles of marks, dots, tracks and handles after keyboard input', async ({ page }) => {
    await page.goto('/select-components-hydration.html?fixture=slider');
    await page.addScriptTag({ type: 'module', url: '/progress-slider-css-object.client.ts' });
    await page.getByRole('slider', { name: 'Single', exact: true }).press('ArrowRight');
    await page.getByRole('slider', { name: 'Middle', exact: true }).press('ArrowRight');
    await expect(page.locator('.ant-slider-tooltip')).toHaveCount(4);
    const readStyles = await observeStyles(page, slider.settings.parts);

    for (const [phase, frame] of slider.frames.entries()) {
      await setStylePhase(page, phase);

      const state = await page.evaluate(names => ({
        values: Object.fromEntries(names.map(name => {
          const handles = document.querySelectorAll<HTMLInputElement>('#probe-' + name + ' input');
          return [name, Array.from(handles, node => Number(node.getAttribute('aria-valuenow')))];
        })),
        focused: document.activeElement?.getAttribute('aria-label'),
        events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null'),
        tooltips: Array.from(document.querySelectorAll('.ant-slider-tooltip'),
          node => node.textContent?.trim()).sort()
      }), slider.settings.profiles.map(profile => profile.name));
      expect(state, 'Slider state at phase ' + phase).toEqual(frame.state);
      expect(await readStyles(), 'Slider CSS at phase ' + phase).toEqual(frame.slots);
    }
  });
});
