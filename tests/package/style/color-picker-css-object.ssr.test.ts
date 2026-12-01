import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import { ColorPicker } from '@woodger/antd';
import ColorPickerCssObjects from '../../browser/fixtures/ColorPickerCssObjects.svelte';

test('ColorPicker serializes CSS objects on the trigger before the palette opens', () => {
  const { body } = render(ColorPickerCssObjects);

  expect(body).toContain('outline-offset:0;--probe-root:yes;--probe-provider:yes;--probe-owner:local');
  expect(body).toContain('border-radius:0;opacity:0.8');
  expect(body).toContain('outline-offset:0;opacity:0.6;background:#6582b0');
  expect(body).toContain('font-weight:600;letter-spacing:0');
});

test('ColorPicker applies object styles for popup and container callbacks during SSR', () => {
  const { body } = render(ColorPicker, { props: {
    open: true,
    defaultValue: '#2468a1',
    styles: () => ({
      content: { background: null },
      popup: { root: { outlineOffset: 0, opacity: 0.8 } },
      popupOverlayInner: { paddingInlineStart: 0 }
    })
  } });

  expect(body).toMatch(/ant-color-picker-color-block-inner[^>]*style="display:block"/);
  expect(body).toContain('outline-offset:0;opacity:0.8');
  expect(body).toContain('style="padding-inline-start:0"');
});
