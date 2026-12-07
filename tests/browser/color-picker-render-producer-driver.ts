import type { Page } from '@playwright/test';

export const colorProducerPanels = ['original', 'parts', 'empty'] as const;
export type ColorProducerPanel = typeof colorProducerPanels[number];
export const colorProducerDefault = '#1677ff';
export const colorProducerPresets = [{ label: 'Palette colors', colors: ['#ff5500', '#00ff00'] }];
export const colorProducerViewport = { width: 1280, height: 820 };

/** Records the text and author-supplied panel order independently of the trigger element type. */
function colorProducerFrame(page: Page) {
  return page.evaluate(() => {
    const label = document.querySelector('.ant-color-picker-trigger-text');
    const inner = document.querySelector('.ant-color-picker-inner');
    const presets = [...(inner?.querySelectorAll('.ant-color-picker-presets-color') ?? [])];
    const controls = inner?.querySelectorAll('.ant-color-picker-select, .ant-color-picker-presets');
    const panelText = Array.from(inner?.childNodes ?? [])
      .filter(node => node.nodeType === Node.TEXT_NODE)
      .map(node => node.textContent).join('').trim();

    return {
      label: label?.textContent ?? null,
      richLabel: Boolean(label?.querySelector('[data-produced-color-label]')),
      panel: inner ? {
        authored: inner.querySelector('[data-produced-color-panel]')?.textContent ?? null,
        text: panelText,
        original: Boolean(inner.querySelector('.ant-color-picker-inner-content')),
        controls: Array.from(controls ?? [], element =>
          element.classList.contains('ant-color-picker-presets') ? 'presets' : 'picker'),
        selected: presets.findIndex(element => element.classList.contains('ant-color-picker-presets-color-checked'))
      } : null,
      events: JSON.parse(document.querySelector('[data-color-producer-events]')?.textContent ?? '[]') as string[]
    };
  });
}

/** Opens the popup and uses the original preset actions inside the produced content. */
export async function observeColorRenderProducer(page: Page, panel: ColorProducerPanel) {
  const frames = [await colorProducerFrame(page)];
  await page.locator('.ant-color-picker-trigger').click();
  const palette = page.locator('.ant-color-picker-inner');
  await palette.waitFor({ state: 'attached' });
  frames.push(await colorProducerFrame(page));

  if (panel !== 'empty') {
    const colors = palette.locator('.ant-color-picker-presets-color');
    for (const index of colorProducerPresets[0].colors.keys()) {
      const entry = colors.nth(index);
      await entry.click();
      await entry.and(page.locator('.ant-color-picker-presets-color-checked')).waitFor({ state: 'attached' });
      frames.push(await colorProducerFrame(page));
    }
  }
  return frames;
}
