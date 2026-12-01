import progress from '../fixtures/ant-design-progress-css-object-reference.json'
  with { type: 'json' };
import slider from '../fixtures/ant-design-slider-css-object-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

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
