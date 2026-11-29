import { colorPickerPopoverReference as reference } from '../../reference/color-picker-popover-reference';
import {
  captureColorPickerHover, pauseColorPickerClock, readColorPickerPopover
} from '../color-picker-popover-metrics';
import {
  colorPickerHoverCases, colorPickerPopoverCases, type ColorPickerPopoverCase
} from '../fixtures/color-picker-popover-cases';
import { expect, test } from '../test';

test.use({ viewport: reference.viewport });

/** Preserves the native CSS-string and resolved slot callback contracts. */
function nativePalette(
  source: ReturnType<typeof readColorPickerPopover>, sample: ColorPickerPopoverCase
) {
  const { popup, container } = source;
  const style = sample.localStyle && popup
    ? { ...popup.style, 'background-color': 'rgb(211, 212, 213)' } : popup?.style;
  const containerStyle = sample.localStyle === 'callback' && container
    ? { 'padding-top': '5px', 'background-color': 'rgb(221, 222, 223)' } : container?.style;

  return {
    ...source,
    popup: popup && { ...popup, style },
    container: container && { ...container, style: containerStyle }
  };
}

for (const sample of colorPickerPopoverCases) {
  test(`ColorPicker matches the Popover configuration for ${sample.name}`, async ({ page }) => {
    const expected = reference.appearance.find(item => item.name === sample.name);
    if (!expected) {
      throw Error(`Missing ColorPicker appearance for ${sample.name}`);
    }

    await page.goto(`/?fixture=color-picker-popover&provider=${sample.name}`);
    const popup = page.locator('.cp-popup-local');
    await expect(popup).toBeVisible();
    await expect.poll(() => page.evaluate(readColorPickerPopover))
      .toEqual(nativePalette(expected.initial, sample));
    if (!expected.updated) {
      return;
    }

    const editor = popup.locator('.ant-color-picker-hex-input input');
    await editor.fill('ff');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 2));
    const popupNode = await popup.elementHandle();
    const editorNode = await editor.elementHandle();

    await page.locator('[data-color-provider-update]').evaluate((node: HTMLButtonElement) => node.click());

    await expect.poll(() => page.evaluate(readColorPickerPopover))
      .toEqual(nativePalette(expected.updated, sample));
    expect(await popup.evaluate((node, old) => node === old, popupNode)).toBe(expected.samePopup);
    expect(await editor.evaluate((node, old) => node === old, editorNode)).toBe(expected.sameEditor);
    expect(await editor.evaluate((node: HTMLInputElement) => ({
      value: node.value,
      selection: [node.selectionStart, node.selectionEnd],
      focused: document.activeElement === node
    }))).toEqual(expected.editor);
  });
}

for (const sample of colorPickerHoverCases) {
  test(`ColorPicker matches the open and close requests for ${sample.name}`, async ({ page }) => {
    const expected = reference.hover.find(item => item.name === sample.name);
    if (!expected) {
      throw Error(`Missing ColorPicker hover frames for ${sample.name}`);
    }

    await pauseColorPickerClock(page);
    await page.goto(`/?fixture=color-picker-popover&provider=${sample.name}`);
    await expect(page.locator('[data-color-provider-trigger]')).toBeVisible();
    const frames = await captureColorPickerHover(page, sample);

    expect(frames).toEqual(expected.frames);
  });
}
