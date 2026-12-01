import source from '../fixtures/ant-design-image-css-object-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeStyles, setStylePhase } from './css-object-probe';

test.use({ viewport: source.reference.viewport });

test('Image matches CSS objects on thumbnails, progress and the open preview group', async ({
  page
}) => {
  await page.goto('/select-components-hydration.html?fixture=image-styles');
  await page.addScriptTag({ type: 'module', url: '/image-css-object.client.ts' });
  await page.locator('#probe-group img').click();
  await page.locator('.probe-popup-root .ant-image-preview-switch-next').click();
  await expect(page.locator('.probe-count')).toHaveText('2/2');
  const close = page.locator('.probe-popup-close');
  await close.focus();
  await expect(close).toBeFocused();
  const readStyles = await observeStyles(page, source.settings.parts);

  for (const [phase, frame] of source.frames.entries()) {
    await setStylePhase(page, phase);

    const state = await page.evaluate(() => ({
      focused: document.querySelector('.probe-popup-close') === document.activeElement,
      count: document.querySelector('.probe-count')?.textContent,
      percent: document.querySelector('.ant-image-progress-wrapper')?.getAttribute('aria-valuenow'),
      events: JSON.parse(document.querySelector('#probe-events')?.textContent ?? 'null')
    }));
    expect(state, 'Image state at phase ' + phase).toEqual(frame.state);
    expect(await readStyles(), 'Image CSS at phase ' + phase).toEqual(frame.slots);
  }
});
