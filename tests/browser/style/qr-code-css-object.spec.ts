import source from '../fixtures/ant-design-qr-code-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

test('QRCode matches React style dimensions without replacing the drawing or refresh control', async ({
  page
}) => {
  await page.goto('/select-components-hydration.html?fixture=qr-code-styles');
  await page.addScriptTag({ type: 'module', url: '/qr-code-css-object.client.ts' });
  await page.locator('#probe-svg .probe-cover button').press('Enter');
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of source.frames.entries()) {
    await setStylePhase(page, phase);

    const state = await page.evaluate(() => {
      const button = document.querySelector('#probe-svg .probe-cover button');
      const drawing = document.querySelector('#probe-svg .probe-root > svg');
      const canvas = document.querySelector<HTMLCanvasElement>('#probe-canvas canvas');
      if (!drawing || !canvas) {
        throw new Error('Missing QRCode drawing');
      }

      // Read a copy so browser pixel diagnostics do not affect the live drawing.
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      const context = copy.getContext('2d', { willReadFrequently: true });
      if (!context) {
        throw new Error('Missing QRCode pixel reader');
      }
      context.drawImage(canvas, 0, 0);
      const pixels = context.getImageData(0, 0, copy.width, copy.height);

      return {
        focused: button === document.activeElement,
        canvasDrawn: pixels.data.some(value => value > 0),
        hasPaths: drawing.querySelectorAll('path').length > 0,
        events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
      };
    });
    expect(state, 'QRCode state at phase ' + phase).toEqual(frame.state);
    expect(await readStyles(), 'QRCode CSS at phase ' + phase).toEqual(frame.slots);
  }
});
